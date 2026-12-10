import mongoose from 'mongoose';
import { ChatAttachment } from '../models/ChatAttachment.js';
import { ChatConversation } from '../models/ChatConversation.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { ChatParticipant } from '../models/ChatParticipant.js';
import { ensureNumericId } from '../models/plugins/numericId.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { eligibleUserFilter, findConversationFor, userInfo } from './chat.js';
import { deleteChatFiles } from './chatStorage.js';
import { escapePattern, phpInt } from './chatText.js';
import { CHAT_EVENTS, emitToUsers } from './realtime.js';

/**
 * Direct / group conversation management (port of the conversation part of ChatService.php).
 * People are addressed by their INTEGER ids, like everywhere else in the chat API.
 * "DomainException" in Laravel is a 422 here.
 */
const MAX_NAME = 100;
const domain = (message) => new ApiError(422, message);

function cleanName(raw) {
  const name = String(raw ?? '').replace(/\s+/gu, ' ').trim();
  if (name === '' || Array.from(name).length > MAX_NAME) throw domain(`Group name must be between 1 and ${MAX_NAME} characters.`);
  return name;
}

const cleanIds = (ids) => [...new Set((Array.isArray(ids) ? ids : []).map(phpInt).filter((id) => id > 0))];

const isMe = (me) => (participant) => String(participant.user) === String(me._id);

/** Tells every listed user (Mongo _ids) that this conversation's list entry / members changed. */
const announce = (conversationId, userIds) => emitToUsers(userIds, CHAT_EVENTS.conversation, { conversationId });

function assertGroup(conversation) {
  if (conversation.type !== 'group') throw domain('This action only applies to group chats.');
}

/** Group admins, or anyone holding chat.manage-groups. */
function assertCanManage(me, { conversation, participants }) {
  assertGroup(conversation);
  const mine = participants.find(isMe(me));
  if (mine?.role !== 'admin' && !me.can('chat.manage-groups')) throw ApiError.forbidden();
}

/* ------------------------------------- reading ------------------------------------- */

/** People who can be chatted with, optionally without the members of one conversation. Max 30. */
export async function listPeople(me, { q = '', excludeConversation = 0 } = {}) {
  const exclude = [me._id];
  if (excludeConversation > 0) {
    const found = await findConversationFor(me, excludeConversation);
    exclude.push(...found.participants.map((p) => p.user));
  }

  const term = q.trim();
  const docs = await User.find({
    _id: { $nin: exclude },
    ...(await eligibleUserFilter()),
    ...(term ? { name: new RegExp(escapePattern(term), 'i') } : {}),
  })
    .sort({ name: 1 })
    .limit(30)
    .select('name numericId');

  return Promise.all(docs.map(async (doc) => ({ id: await ensureNumericId(doc), name: String(doc.name) })));
}

export async function listMembers(me, { conversation, participants }) {
  const users = await userInfo(participants.map((p) => p.user));
  const mine = participants.find(isMe(me));

  return {
    members: participants.map((p) => {
      const info = users.get(String(p.user));
      return { id: info?.numericId ?? null, name: info?.name ?? 'Deleted user', role: p.role, is_me: isMe(me)(p) };
    }),
    can_manage: conversation.type === 'group' && (mine?.role === 'admin' || Boolean(me.can('chat.manage-groups'))),
  };
}

/* ------------------------------------ conversations ------------------------------------ */

/** Opens (or creates) the one direct chat between two people. @returns the lean conversation */
export async function startDirect(me, rawOtherId) {
  const otherId = phpInt(rawOtherId);
  const myId = await ensureNumericId(me);
  if (otherId === myId) throw domain("You can't start a chat with yourself.");

  const other = otherId > 0 ? await User.findOne({ numericId: otherId, ...(await eligibleUserFilter()) }).select('_id') : null;
  if (!other) throw domain('That user is not available for chat.');

  const key = `${Math.min(myId, otherId)}-${Math.max(myId, otherId)}`;
  const existing = await ChatConversation.findOne({ directKey: key }).lean();
  if (existing) return existing;

  try {
    const created = await mongoose.connection.transaction(async (session) => {
      const [conversation] = await ChatConversation.create([{ type: 'direct', directKey: key, createdBy: me._id }], { session });
      await ChatParticipant.create(
        [
          { conversation: conversation._id, user: me._id, role: 'member' },
          { conversation: conversation._id, user: other._id, role: 'member' },
        ],
        { session, ordered: true }
      );
      return conversation.toObject();
    });

    announce(created.numericId, [me._id, other._id]);
    return created;
  } catch (err) {
    // Both people clicked "start chat" at the same moment; the other request won.
    const winner = await ChatConversation.findOne({ directKey: key }).lean();
    if (winner) return winner;
    throw err;
  }
}

export async function createGroup(creator, rawName, rawMemberIds) {
  const name = cleanName(rawName);
  const ids = cleanIds(rawMemberIds);

  const members = ids.length
    ? await User.find({ numericId: { $in: ids }, _id: { $ne: creator._id }, ...(await eligibleUserFilter()) }).select('_id').lean()
    : [];
  if (!members.length) throw domain('Pick at least one other member.');

  const created = await mongoose.connection.transaction(async (session) => {
    const [conversation] = await ChatConversation.create([{ type: 'group', name, createdBy: creator._id }], { session });
    await ChatParticipant.create(
      [
        { conversation: conversation._id, user: creator._id, role: 'admin' },
        ...members.map((member) => ({ conversation: conversation._id, user: member._id, role: 'member' })),
      ],
      { session, ordered: true }
    );
    return conversation.toObject();
  });

  announce(created.numericId, [creator._id, ...members.map((member) => member._id)]);
  return created;
}

export async function renameGroup(me, found, rawName) {
  assertCanManage(me, found);

  const name = cleanName(rawName);
  await ChatConversation.updateOne({ _id: found.conversation._id }, { $set: { name } });
  announce(found.conversation.numericId, found.participants.map((p) => p.user));
  return name;
}

/** @returns {Promise<number>} how many people were really added (already-members and ineligible users are skipped) */
export async function addMembers(me, found, rawUserIds) {
  assertCanManage(me, found);

  const ids = cleanIds(rawUserIds);
  const existing = new Set(found.participants.map((p) => String(p.user)));
  const users = ids.length ? await User.find({ numericId: { $in: ids }, ...(await eligibleUserFilter()) }).select('_id').lean() : [];
  const fresh = users.filter((user) => !existing.has(String(user._id)));

  if (fresh.length) {
    await ChatParticipant.insertMany(fresh.map((user) => ({ conversation: found.conversation._id, user: user._id, role: 'member' })));
    announce(found.conversation.numericId, [...found.participants.map((p) => p.user), ...fresh.map((user) => user._id)]);
  }
  return fresh.length;
}

/** Removes one participant, hands the admin role on if needed, and deletes the group when nobody is left. */
async function dropParticipant({ conversation, participants }, userId) {
  await ChatParticipant.deleteOne({ conversation: conversation._id, user: userId });

  const remaining = participants.filter((p) => String(p.user) !== String(userId));

  if (!remaining.length) {
    await deleteConversation(conversation);
  } else if (!remaining.some((p) => p.role === 'admin')) {
    // Never leave a group without an admin: the longest-standing member (participants are sorted by _id).
    await ChatParticipant.updateOne({ _id: remaining[0]._id }, { $set: { role: 'admin' } });
  }

  // Includes the removed person, so their list drops the conversation straight away.
  announce(conversation.numericId, participants.map((p) => p.user));
}

async function deleteConversation(conversation) {
  const messageIds = (await ChatMessage.find({ conversation: conversation._id }).select('_id').lean()).map((m) => m._id);
  const attachments = messageIds.length ? await ChatAttachment.find({ message: { $in: messageIds } }).select('path').lean() : [];

  await mongoose.connection.transaction(async (session) => {
    await ChatAttachment.deleteMany({ message: { $in: messageIds } }, { session });
    await ChatMessage.deleteMany({ conversation: conversation._id }, { session });
    await ChatConversation.deleteOne({ _id: conversation._id }, { session });
  });

  await deleteChatFiles(attachments.map((a) => a.path));
}

export async function leaveGroup(me, found) {
  assertGroup(found.conversation);
  await dropParticipant(found, me._id);
}

export async function removeMember(me, found, rawUserId) {
  const targetId = phpInt(rawUserId);
  if (targetId === (await ensureNumericId(me))) return leaveGroup(me, found);

  assertCanManage(me, found);

  const target = targetId > 0 ? await User.findOne({ numericId: targetId }).select('_id').lean() : null;
  if (!target || !found.participants.some((p) => String(p.user) === String(target._id))) throw domain('That person is not in this group.');

  return dropParticipant(found, target._id);
}

/** @returns {Promise<boolean>} the new muted state */
export async function toggleMute(me, { conversation, participants }) {
  const next = !participants.find(isMe(me))?.isMuted;
  await ChatParticipant.updateOne({ conversation: conversation._id, user: me._id }, { $set: { isMuted: next } });
  announce(conversation.numericId, [me._id]); // the person's other tabs
  return next;
}