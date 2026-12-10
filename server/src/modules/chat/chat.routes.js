import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../middleware/auth.js';
import { chatUpload } from '../../middleware/chatUpload.js';
import { validate } from '../../middleware/validate.js';
import { findConversationFor } from '../../services/chat.js';
import * as groups from '../../services/chatGroups.js';
import { phpInt } from '../../services/chatText.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as chatApi from '../v1/chat.js';
import { editChatMessageSchema, sendChatMessageSchema } from '../v1/schemas.js';

/**
 * Web admin chat API, mounted at /api/admin/chat. Reading, sending, editing, deleting, mention search and
 * attachments reuse the mobile handlers (same JSON, same rules); the conversation management routes are new.
 * Responses use the mobile shape: { data, meta? }.
 */
const ids = z.array(z.coerce.number().int().positive()).min(1, 'Pick at least one person.').max(100, 'Too many people selected.');
const groupName = z.string().trim().min(1, 'Group name is required.').max(100, 'Group name must not be greater than 100 characters.');

const directSchema = { body: z.object({ user_id: z.coerce.number().int().positive('Pick a person to chat with.') }) };
const groupSchema = { body: z.object({ name: groupName, member_ids: ids }) };
const renameSchema = { body: z.object({ name: groupName }) };
const membersSchema = { body: z.object({ user_ids: ids }) };
const peopleQuery = z.object({ q: z.string().max(60).optional(), exclude_conversation: z.coerce.number().int().min(0).optional() }).passthrough();

const withConversation = (req) => findConversationFor(req.user, Number(req.params.conversation));

const people = asyncHandler(async (req, res) => {
  const data = await groups.listPeople(req.user, { q: String(req.query.q ?? ''), excludeConversation: phpInt(req.query.exclude_conversation) });
  res.json({ data });
});

const direct = asyncHandler(async (req, res) => {
  const conversation = await groups.startDirect(req.user, req.body.user_id);
  res.json({ data: { id: conversation.numericId } });
});

const createGroup = asyncHandler(async (req, res) => {
  const conversation = await groups.createGroup(req.user, req.body.name, req.body.member_ids);
  res.status(201).json({ data: { id: conversation.numericId } });
});

const members = asyncHandler(async (req, res) => {
  res.json({ data: await groups.listMembers(req.user, await withConversation(req)) });
});

const rename = asyncHandler(async (req, res) => {
  res.json({ data: { name: await groups.renameGroup(req.user, await withConversation(req), req.body.name) } });
});

const addMembers = asyncHandler(async (req, res) => {
  res.json({ data: { added: await groups.addMembers(req.user, await withConversation(req), req.body.user_ids) } });
});

const removeMember = asyncHandler(async (req, res) => {
  await groups.removeMember(req.user, await withConversation(req), req.params.user);
  res.json({ message: 'Member removed.' });
});

const leave = asyncHandler(async (req, res) => {
  await groups.leaveGroup(req.user, await withConversation(req));
  res.json({ message: 'You left the group.' });
});

const mute = asyncHandler(async (req, res) => {
  res.json({ data: { is_muted: await groups.toggleMute(req.user, await withConversation(req)) } });
});

const router = Router();
const send = requirePermission('chat.send');

router.use(requirePermission('chat.view'));

router.get('/unread-count', chatApi.unreadCount);
router.get('/conversations', chatApi.conversations);
router.get('/people', validate({ query: peopleQuery }), people);
router.post('/conversations/direct', requirePermission('chat.start-direct'), validate(directSchema), direct);
router.post('/conversations/group', requirePermission('chat.create-group'), validate(groupSchema), createGroup);

router.get('/conversations/:conversation(\\d+)/messages', chatApi.messages);
router.post('/conversations/:conversation(\\d+)/messages', send, chatUpload, validate(sendChatMessageSchema), chatApi.send);
router.get('/conversations/:conversation(\\d+)/members', members);
router.post('/conversations/:conversation(\\d+)/members', validate(membersSchema), addMembers);
router.delete('/conversations/:conversation(\\d+)/members/:user(\\d+)', removeMember);
router.patch('/conversations/:conversation(\\d+)', validate(renameSchema), rename);
router.post('/conversations/:conversation(\\d+)/leave', leave);
router.post('/conversations/:conversation(\\d+)/mute', mute);

router.patch('/messages/:message(\\d+)', send, validate(editChatMessageSchema), chatApi.update);
router.delete('/messages/:message(\\d+)', send, chatApi.destroy);
router.get('/mentions', send, chatApi.mentions);
router.get('/attachments/:attachment(\\d+)', chatApi.attachment);

export const adminRoutes = router;