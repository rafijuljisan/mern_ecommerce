import { ChatAttachment } from '../../models/ChatAttachment.js';
import { ChatMessage } from '../../models/ChatMessage.js';
import { ChatParticipant } from '../../models/ChatParticipant.js';
import {
  chatNotFound,
  conversationsFor,
  deleteMessage,
  editMessage,
  findConversationFor,
  messagesPage,
  searchOrders,
  searchUsers,
  sendMessage,
  unreadTotal,
  userInfo,
} from '../../services/chat.js';
import { contentDisposition, fileExists, IMAGE_MIMES, resolveChatPath } from '../../services/chatStorage.js';
import { phpInt } from '../../services/chatText.js';
import { conversationName, presentConversation, presentMessages } from '../../services/chatPresenter.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { hit, tooManyAttempts } from '../../utils/rateLimiter.js';

/** Mobile API for team chat. Every rule lives in services/chat.js; this file authorises, validates and formats. */

/** `mentions` arrives as a JSON string (multipart) or as an array (JSON body). Keeps only the objects. */
function parseMentions(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) value = Object.values(value);
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) : [];
}

const queryInt = (value, fallback) => (value === undefined ? fallback : phpInt(Array.isArray(value) ? value[0] : value));

const presentOne = async (message, me) => (await presentMessages([message], me))[0];

/* ------------------------------------- reading ------------------------------------- */

export const unreadCount = asyncHandler(async (req, res) => {
  res.json({ unread: await unreadTotal(req.user) });
});

export const conversations = asyncHandler(async (req, res) => {
  const { items, users } = await conversationsFor(req.user);
  res.json({
    data: items.map((item) => presentConversation(item, req.user, users)),
    meta: { unread_total: items.reduce((sum, item) => sum + item.unread, 0) },
  });
});

export const messages = asyncHandler(async (req, res) => {
  const me = req.user;
  const myId = String(me._id);
  const { conversation, participants } = await findConversationFor(me, Number(req.params.conversation));

  const limit = Math.max(1, Math.min(queryInt(req.query.limit, 50), 100));
  const beforeId = queryInt(req.query.before_id, 0);

  const [page, users] = await Promise.all([
    messagesPage(conversation, me, { limit, beforeId }),
    userInfo(participants.map((p) => p.user)),
  ]);

  const lastOwn = page.messages.filter((m) => !m.deletedAt && String(m.user) === myId).at(-1);
  const others = participants.filter((p) => String(p.user) !== myId);
  const seenCount = lastOwn ? others.filter((p) => (p.lastReadMessageId ?? 0) >= lastOwn.numericId).length : 0;
  const mine = participants.find((p) => String(p.user) === myId);

  res.json({
    data: await presentMessages(page.messages, me),
    meta: {
      has_more: page.hasMore,
      last_own_id: lastOwn?.numericId ?? null,
      seen_count: seenCount,
      other_count: others.length,
      can_send: Boolean(me.can('chat.send')),
      conversation: {
        id: conversation.numericId,
        type: conversation.type,
        is_group: conversation.type === 'group',
        name: conversationName(conversation, participants, users, me._id),
        members_count: participants.length,
        is_muted: Boolean(mine?.isMuted),
      },
    },
  });
});

/* ------------------------------------- writing ------------------------------------- */

export const send = asyncHandler(async (req, res) => {
  const me = req.user;
  const found = await findConversationFor(me, Number(req.params.conversation));

  // Same limiter key as the web composer, so both clients share one budget.
  const rateKey = `chat-send:${me._id}`;
  if (tooManyAttempts(rateKey, 30)) {
    return res.status(429).json({ message: 'You are sending messages too quickly. Please wait a moment.' });
  }
  hit(rateKey, 60);

  let message;
  try {
    message = await sendMessage(me, found, req.body.body ?? '', parseMentions(req.body.mentions), req.chatFiles ?? []);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Chat API send failed', found.conversation.numericId, err);
    throw new ApiError(500, 'Could not send the message. Please try again.');
  }

  return res.status(201).json({ data: await presentOne(message, me) });
});

export const update = asyncHandler(async (req, res) => {
  const updated = await editMessage(req.user, Number(req.params.message), req.body.body ?? '', parseMentions(req.body.mentions));
  res.json({ data: await presentOne(updated, req.user) });
});

export const destroy = asyncHandler(async (req, res) => {
  await deleteMessage(req.user, Number(req.params.message));
  res.json({ message: 'Message deleted.' });
});

/* ---------------------------------- mention search ---------------------------------- */

export const mentions = asyncHandler(async (req, res) => {
  const type = req.query.type === 'order' ? 'order' : 'user';
  const q = Array.from(String(req.query.q ?? '').trim()).slice(0, 30).join('');

  res.json({ data: type === 'order' ? await searchOrders(req.user, q) : await searchUsers(req.user, q) });
});

/* ------------------------------------ attachments ------------------------------------ */

/** Streams an attachment from private storage, only to members of the conversation it was posted in. */
export const attachment = asyncHandler(async (req, res) => {
  const row = await ChatAttachment.findOne({ numericId: Number(req.params.attachment) }).lean();
  if (!row) throw chatNotFound('ChatAttachment', req.params.attachment);

  const message = await ChatMessage.findById(row.message).select('conversation').lean();
  const member = message && (await ChatParticipant.exists({ conversation: message.conversation, user: req.user._id }));
  if (!member) throw ApiError.forbidden();

  const absolute = resolveChatPath(row.path);
  if (!absolute || !(await fileExists(absolute))) throw new ApiError(404, 'Attachment file not found.');

  await new Promise((resolve, reject) => {
    res.sendFile(
      absolute,
      {
        dotfiles: 'allow',
        cacheControl: false,
        headers: {
          'Content-Type': row.mime || 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, max-age=3600',
          'Content-Disposition': contentDisposition(IMAGE_MIMES.includes(row.mime) ? 'inline' : 'attachment', row.originalName),
        },
      },
      (err) => (err && !res.headersSent ? reject(err) : resolve())
    );
  });
});