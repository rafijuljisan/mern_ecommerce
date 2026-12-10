import mongoose from 'mongoose';
import { ChatAttachment } from '../models/ChatAttachment.js';
import { ChatConversation } from '../models/ChatConversation.js';
import { ChatMessage } from '../models/ChatMessage.js';
import { ChatParticipant } from '../models/ChatParticipant.js';
import { Order } from '../models/Order.js';
import { ensureNumericId } from '../models/plugins/numericId.js';
import { Role } from '../models/Role.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { limitText, ucfirst } from '../utils/text.js';
import { deleteChatFiles, saveChatFile } from './chatStorage.js';
import { charCount, clean, escapePattern, MAX_BODY, MAX_MENTIONS, mentionRegex, phpInt, plainText } from './chatText.js';
import { chatMessageNotification, deliver } from './notifications.js';
import { CHAT_EVENTS, emitToUsers } from './realtime.js';

/**
 * All team-chat business rules (port of ChatService.php for the mobile API). Messages, conversations and
 * participants are handled as lean documents; people and orders are exposed with their INTEGER ids.
 * "DomainException" in Laravel is a 422 here.
 */
export const PERM_VIEW = 'chat.view';

const domain = (message) => new ApiError(422, message);
export const chatNotFound = (model, id) => new ApiError(404, `No query results for model [App\\Models\\Chat\\${model}] ${id}`);

/* ------------------------------------- people ------------------------------------- */

/** Super admins + anyone holding chat.view directly or through a role. */
export async function eligibleUserFilter() {
  const roles = await Role.find({ permissions: PERM_VIEW }).select('_id').lean();
  return {
    $or: [{ isAdmin: true }, { permissions: PERM_VIEW }, ...(roles.length ? [{ role: { $in: roles.map((role) => role._id) } }] : [])],
  };
}

/** Map(user _id string -> { name, numericId }); users that have no integer id yet get one. */
export async function userInfo(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (!unique.length) return new Map();

  const map = new Map();
  for (const doc of await User.find({ _id: { $in: unique } }).select('name numericId')) {
    // eslint-disable-next-line no-await-in-loop
    map.set(String(doc._id), { name: doc.name, numericId: await ensureNumericId(doc) });
  }
  return map;
}

/* ------------------------------------- reading ------------------------------------- */

/** The conversation, but only when the signed-in user belongs to it (404 otherwise). */
export async function findConversationFor(me, id) {
  if (!Number.isSafeInteger(id)) throw new ApiError(404, 'Conversation not found.');

  const conversation = await ChatConversation.findOne({ numericId: id }).lean();
  const participants = conversation ? await ChatParticipant.find({ conversation: conversation._id }).sort({ _id: 1 }).lean() : [];
  if (!participants.some((p) => String(p.user) === String(me._id))) throw new ApiError(404, 'Conversation not found.');

  return { conversation, participants };
}

/** Map(conversation _id string -> unread count) in one query: messages after the read mark, not deleted, not mine. */
async function unreadCounts(meId, myParticipations) {
  if (!myParticipations.length) return new Map();

  const rows = await ChatMessage.aggregate([
    {
      $match: {
        deletedAt: null,
        user: { $ne: meId },
        $or: myParticipations.map((p) => ({ conversation: p.conversation, numericId: { $gt: p.lastReadMessageId ?? 0 } })),
      },
    },
    { $group: { _id: '$conversation', n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.n]));
}

export async function unreadTotal(me) {
  const counts = await unreadCounts(me._id, await ChatParticipant.find({ user: me._id }).lean());
  return [...counts.values()].reduce((sum, n) => sum + n, 0);
}

/** The user's conversations, newest activity first, with unread counts and the latest (non-deleted) message. */
export async function conversationsFor(me) {
  const mine = await ChatParticipant.find({ user: me._id }).lean();
  if (!mine.length) return { items: [], users: new Map() };

  const ids = mine.map((p) => p.conversation);
  const [conversations, everyone, unread] = await Promise.all([
    ChatConversation.find({ _id: { $in: ids } }).lean(),
    ChatParticipant.find({ conversation: { $in: ids } }).sort({ _id: 1 }).lean(),
    unreadCounts(me._id, mine),
  ]);
  const latest = await Promise.all(
    conversations.map((c) => ChatMessage.findOne({ conversation: c._id, deletedAt: null }).sort({ numericId: -1 }).lean())
  );
  const users = await userInfo([...everyone.map((p) => p.user), ...latest.map((m) => m?.user)]);

  const byConversation = new Map();
  for (const p of everyone) (byConversation.get(String(p.conversation)) ?? byConversation.set(String(p.conversation), []).get(String(p.conversation))).push(p);
  const myRows = new Map(mine.map((p) => [String(p.conversation), p]));

  const activity = (c) => new Date(c.lastMessageAt ?? c.createdAt ?? 0).getTime();
  const items = conversations
    .map((conversation, i) => ({
      conversation,
      participants: byConversation.get(String(conversation._id)) ?? [],
      latest: latest[i],
      unread: unread.get(String(conversation._id)) ?? 0,
      isMuted: Boolean(myRows.get(String(conversation._id))?.isMuted),
    }))
    .sort((a, b) => activity(b.conversation) - activity(a.conversation) || (b.conversation.numericId ?? 0) - (a.conversation.numericId ?? 0));

  return { items, users };
}

/** Tells every member of a conversation (by its Mongo _id) that something changed in it. Never throws. */
async function broadcast(conversationId, event, extra = {}) {
  try {
    const [conversation, members] = await Promise.all([
      ChatConversation.findById(conversationId).select('numericId').lean(),
      ChatParticipant.find({ conversation: conversationId }).select('user').lean(),
    ]);
    if (conversation) emitToUsers(members.map((member) => member.user), event, { conversationId: conversation.numericId, ...extra });
  } catch (err) {
    console.warn('Chat broadcast failed', event, err.message);
  }
}

/** Counts the latest message (deleted ones included) as read for this user. */
export async function markRead(conversation, me) {
  const latest = await ChatMessage.findOne({ conversation: conversation._id }).sort({ numericId: -1 }).select('numericId').lean();
  if (!latest) return;

  const result = await ChatParticipant.updateOne(
    {
      conversation: conversation._id,
      user: me._id,
      $or: [{ lastReadMessageId: null }, { lastReadMessageId: { $lt: latest.numericId } }],
    },
    { $set: { lastReadMessageId: latest.numericId } }
  );

  // Only a real change is announced, so "seen" updates live and refetches cannot loop.
  if (result.modifiedCount > 0) await broadcast(conversation._id, CHAT_EVENTS.read);
}

/** One page of messages, oldest -> newest (deleted ones included as placeholders). */
export async function messagesPage(conversation, me, { limit, beforeId }) {
  const rows = await ChatMessage.find({ conversation: conversation._id, ...(beforeId > 0 ? { numericId: { $lt: beforeId } } : {}) })
    .sort({ numericId: -1 })
    .limit(limit + 1)
    .lean();

  // Opening / polling the latest page counts as reading it (same as the web page).
  if (beforeId === 0) await markRead(conversation, me);

  return { messages: rows.slice(0, limit).reverse(), hasMore: rows.length > limit };
}

/* ------------------------------------- writing ------------------------------------- */

async function assertParticipant(conversationId, user) {
  if (!(await ChatParticipant.exists({ conversation: conversationId, user: user._id }))) {
    throw domain('You are not a member of this conversation.');
  }
}

/**
 * Validates every client-supplied mention and rewrites "@Name" / "#ORDER" in the body into stored tokens.
 * @returns {Promise<{ stored: string, rows: Array<{ type: string, user: any, order: any }> }>}
 */
async function encodeMentions(sender, rawBody, mentions) {
  // Neutralise hand-typed token syntax so a client can never forge a mention.
  let body = rawBody.replace(mentionRegex(), '$1$2');

  const canMentionOrders = Boolean(sender.can('orders.view'));
  const eligible = await eligibleUserFilter();
  const accepted = new Map();

  for (const mention of mentions.slice(0, MAX_MENTIONS)) {
    const type = mention?.type;
    const id = phpInt(mention?.id);
    const key = `${type}:${id}`;
    if (!['user', 'order'].includes(type) || id <= 0 || accepted.has(key)) continue;

    let prefix;
    let label;
    let row;

    if (type === 'user') {
      // eslint-disable-next-line no-await-in-loop
      const user = await User.findOne({ numericId: id, ...eligible }).select('name');
      if (!user) continue;
      prefix = '@';
      label = String(user.name);
      row = { type: 'user', user: user._id, order: null };
    } else {
      if (!canMentionOrders) continue;
      // eslint-disable-next-line no-await-in-loop
      const order = await Order.findOne({ numericId: id }).select('orderNumber numericId');
      if (!order) continue;
      prefix = '#';
      label = String(order.orderNumber || order.numericId);
      row = { type: 'order', user: null, order: order._id };
    }

    if (label === '' || charCount(label) > 100 || /[[\]\r\n]/u.test(label)) continue;
    if (!body.includes(prefix + label)) continue;

    accepted.set(key, { prefix, label, type, id, row });
  }

  // Longest labels first, so "@Alice Smith" is tokenised before "@Alice".
  const ordered = [...accepted.values()].sort((a, b) => charCount(b.label) - charCount(a.label));
  for (const item of ordered) {
    const pattern = new RegExp(`${escapePattern(item.prefix + item.label)}(?![\\p{L}\\p{N}_])`, 'gu');
    body = body.replace(pattern, () => `${item.prefix}[${item.label}](${item.type}:${item.id})`);
  }

  return { stored: body, rows: ordered.map((item) => item.row) };
}

/** Push for DMs / mentions / un-muted group messages. Bell entry for mentions only. Never throws. */
async function notifyRecipients({ message, conversation, participants, sender, rows }) {
  try {
    const senderId = String(sender._id);
    const mentionedIds = [...new Set(rows.filter((r) => r.type === 'user').map((r) => String(r.user)))].filter((id) => id !== senderId);

    let excerpt = limitText(plainText(message.body).trim(), 140, '…');
    if (excerpt === '') excerpt = 'Sent an attachment';

    const groupLabel = conversation.type === 'group' ? String(conversation.name ?? '') : '';
    const others = participants.filter((p) => String(p.user) !== senderId);

    const users = await User.find({ _id: { $in: [...others.map((p) => p.user), ...mentionedIds] } }).populate('role', 'name slug permissions');
    const byId = new Map(users.map((user) => [String(user._id), user]));

    const base = { conversationId: conversation.numericId, messageId: message.numericId, senderName: String(sender.name), groupLabel, excerpt };
    const jobs = [];

    for (const participant of others) {
      const user = byId.get(String(participant.user));
      if (!user || !user.can(PERM_VIEW)) continue;

      const mentioned = mentionedIds.includes(String(user._id));
      if (!mentioned && participant.isMuted) continue;

      const kind = mentioned ? 'mention' : conversation.type === 'direct' ? 'direct' : 'group';
      jobs.push(deliver([user._id], chatMessageNotification({ ...base, kind, canOpen: true })));
    }

    // Mentioned people who are not in this conversation: notify, but they cannot open it.
    const members = new Set(others.map((p) => String(p.user)));
    for (const id of mentionedIds.filter((mentionedId) => !members.has(mentionedId))) {
      const user = byId.get(id);
      if (user?.can(PERM_VIEW)) jobs.push(deliver([user._id], chatMessageNotification({ ...base, kind: 'mention', canOpen: false })));
    }

    await Promise.all(jobs);
  } catch (err) {
    console.warn('Chat notification failed', message.numericId, err.message);
  }
}

/**
 * @param files [{ buffer, name, mime, size, ext }] already validated by chatUpload
 * @returns the saved message (plain object)
 */
export async function sendMessage(sender, { conversation, participants }, rawBody, mentions, files) {
  await assertParticipant(conversation._id, sender);

  const body = clean(rawBody);
  if (body === '' && !files.length) throw domain('Write a message or attach a file.');
  if (charCount(body) > MAX_BODY) throw domain(`Message is too long (max ${MAX_BODY} characters).`);

  const { stored, rows } = await encodeMentions(sender, body, mentions);

  const savedPaths = [];
  let message;
  try {
    for (const file of files) {
      // eslint-disable-next-line no-await-in-loop
      savedPaths.push(await saveChatFile(conversation.numericId, file.buffer, file.ext));
    }

    message = await mongoose.connection.transaction(async (session) => {
      const [created] = await ChatMessage.create([{ conversation: conversation._id, user: sender._id, body: stored, mentions: rows }], { session });

      if (files.length) {
        await ChatAttachment.create(
          files.map((file, i) => ({ message: created._id, path: savedPaths[i], originalName: file.name, mime: file.mime, size: file.size })),
          { session, ordered: true }
        );
      }
      await ChatConversation.updateOne({ _id: conversation._id }, { $set: { lastMessageAt: new Date() } }, { session });
      await ChatParticipant.updateOne(
        { conversation: conversation._id, user: sender._id },
        { $set: { lastReadMessageId: created.numericId } },
        { session }
      );
      return created.toObject();
    });
  } catch (err) {
    await deleteChatFiles(savedPaths); // never leave files of a message that was not saved
    throw err;
  }

  // Fire and forget: the sender never waits for push / bell delivery.
  notifyRecipients({ message, conversation, participants, sender, rows }).catch(() => {});
  emitToUsers(
    participants.map((p) => p.user),
    CHAT_EVENTS.message,
    { conversationId: conversation.numericId, messageId: message.numericId }
  );
  return message;
}

async function findLiveMessage(id) {
  if (!Number.isSafeInteger(id)) throw chatNotFound('ChatMessage', id);
  const message = await ChatMessage.findOne({ numericId: id, deletedAt: null });
  if (!message) throw chatNotFound('ChatMessage', id);
  return message;
}

export async function editMessage(user, messageId, rawBody, mentions) {
  const message = await findLiveMessage(messageId);
  if (String(message.user) !== String(user._id)) throw domain('You can only edit your own messages.');
  await assertParticipant(message.conversation, user);

  const body = clean(rawBody);
  if (body === '' && !(await ChatAttachment.exists({ message: message._id }))) throw domain('A message cannot be empty.');
  if (charCount(body) > MAX_BODY) throw domain(`Message is too long (max ${MAX_BODY} characters).`);

  const { stored, rows } = await encodeMentions(user, body, mentions);
  message.body = stored;
  message.editedAt = new Date();
  message.mentions = rows;
  await message.save();

  broadcast(message.conversation, CHAT_EVENTS.messageUpdated, { messageId: message.numericId });
  return message.toObject();
}

/** Soft delete: the row stays as "This message was deleted"; its attachments and mentions are removed. */
export async function deleteMessage(user, messageId) {
  const message = await findLiveMessage(messageId);
  if (String(message.user) !== String(user._id)) throw domain('You can only delete your own messages.');
  await assertParticipant(message.conversation, user);

  const attachments = await ChatAttachment.find({ message: message._id }).select('path').lean();

  await mongoose.connection.transaction(async (session) => {
    await ChatAttachment.deleteMany({ message: message._id }, { session });
    await ChatMessage.updateOne({ _id: message._id }, { $set: { deletedAt: new Date(), mentions: [] } }, { session });
  });

  await deleteChatFiles(attachments.map((a) => a.path));
  broadcast(message.conversation, CHAT_EVENTS.messageDeleted, { messageId: message.numericId });
}

/* ------------------------------- mention autocomplete ------------------------------- */

/** @returns {Promise<Array<{ id: number, label: string, sub: string }>>} */
export async function searchUsers(me, q) {
  const term = q.trim();
  const docs = await User.find({
    _id: { $ne: me._id },
    ...(await eligibleUserFilter()),
    ...(term ? { name: new RegExp(escapePattern(term), 'i') } : {}),
  })
    .sort({ name: 1 })
    .limit(6)
    .select('name numericId');

  return Promise.all(docs.map(async (doc) => ({ id: await ensureNumericId(doc), label: String(doc.name), sub: '' })));
}

/** @returns {Promise<Array<{ id: number, label: string, sub: string }>>} */
export async function searchOrders(me, q) {
  if (!me.can('orders.view')) return [];

  const term = q.trim();
  const like = term ? new RegExp(escapePattern(term), 'i') : null;
  const rows = await Order.find(like ? { $or: [{ orderNumber: like }, { customerName: like }, { customerPhone: like }] } : {})
    .sort({ numericId: -1 })
    .limit(6)
    .select('numericId orderNumber customerName status')
    .lean();

  return rows.map((order) => ({
    id: order.numericId,
    label: String(order.orderNumber || order.numericId),
    sub: `${order.customerName ?? ''} · ${ucfirst(String(order.status ?? '').replace(/_/g, ' '))}`.replace(/^[ ·]+|[ ·]+$/g, ''),
  }));
}