import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { resolveUser } from '../middleware/auth.js';
import { ChatConversation } from '../models/ChatConversation.js';
import { ChatParticipant } from '../models/ChatParticipant.js';
import { ensureNumericId } from '../models/plugins/numericId.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { PERM_VIEW } from './chat.js';
import { CHAT_EVENTS, emitToUsers, setIo, userRoom } from './realtime.js';

const TYPING_GAP_MS = 1500;
const MAX_TIMER_MS = 2_000_000_000; // setTimeout overflows above ~24.8 days

/** Same checks as the REST `authenticate` middleware (valid token, matching tokenVersion) plus chat.view. */
async function authenticate(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));

    const payload = verifyAccessToken(token);
    const user = await resolveUser(token);
    if (!user.can(PERM_VIEW)) return next(new Error('forbidden'));

    socket.data.user = user;
    socket.data.numericId = await ensureNumericId(user);
    socket.data.expiresAt = payload.exp * 1000;
    return next();
  } catch {
    return next(new Error('unauthorized'));
  }
}

function onConnection(socket) {
  const { user, numericId, expiresAt } = socket.data;
  const myId = String(user._id);
  let lastTyping = 0;

  socket.join(userRoom(myId));

  // The access token is only checked on connect. Ending the connection when it expires keeps revocation as
  // tight as on REST: the client refreshes its token and reconnects.
  const expiry = setTimeout(() => socket.disconnect(true), Math.min(Math.max(expiresAt - Date.now(), 1000), MAX_TIMER_MS));
  socket.on('disconnect', () => clearTimeout(expiry));

  socket.on(CHAT_EVENTS.typing, async (payload) => {
    const now = Date.now();
    if (now - lastTyping < TYPING_GAP_MS || !user.can('chat.send')) return;
    lastTyping = now;

    const conversationId = Number(payload?.conversationId);
    if (!Number.isSafeInteger(conversationId)) return;

    try {
      const conversation = await ChatConversation.findOne({ numericId: conversationId }).select('_id').lean();
      if (!conversation) return;

      const members = await ChatParticipant.find({ conversation: conversation._id }).select('user').lean();
      if (!members.some((member) => String(member.user) === myId)) return;

      emitToUsers(
        members.filter((member) => String(member.user) !== myId).map((member) => member.user),
        CHAT_EVENTS.typing,
        { conversationId, userId: numericId, name: String(user.name) }
      );
    } catch (err) {
      console.warn('Chat typing relay failed:', err.message);
    }
  });
}

/** Attaches Socket.IO to the HTTP server. One instance only: for several API servers add a Redis adapter here. */
export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    serveClient: false,
    maxHttpBufferSize: 10_000, // typing events only; files go through the REST upload
    cors: {
      // Same rule as app.js: browser origins from CLIENT_URLS, plus clients that send no Origin.
      origin: (origin, callback) => callback(null, !origin || env.clientUrls.includes(origin)),
      credentials: true,
    },
  });

  io.use(authenticate);
  io.on('connection', onConnection);
  setIo(io);

  return io;
}