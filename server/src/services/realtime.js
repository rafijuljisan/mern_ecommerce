/**
 * Holds the Socket.IO server so services can publish events without importing it.
 * Every function is a no-op until initSocket() has run (scripts, tests, a worker-only process).
 * Events carry ids only, never message content: clients re-read through the authorised REST API.
 */
export const CHAT_EVENTS = Object.freeze({
  message: 'chat:message',
  messageUpdated: 'chat:message-updated',
  messageDeleted: 'chat:message-deleted',
  read: 'chat:read',
  conversation: 'chat:conversation', // list / members / name changed, or the conversation is gone
  typing: 'chat:typing',
});

let io = null;

export const setIo = (server) => {
  io = server;
};

export const userRoom = (userId) => `user:${String(userId)}`;

/** Sends `event` to every open socket of the given users (Mongo _ids). */
export function emitToUsers(userIds, event, payload) {
  if (!io) return;

  const rooms = [...new Set(userIds.filter(Boolean).map((id) => userRoom(id)))];
  if (rooms.length) io.to(rooms).emit(event, payload);
}