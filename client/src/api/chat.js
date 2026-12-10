import { api } from '@/lib/api';

const BASE = '/admin/chat';

export const CHAT_KEYS = {
  all: ['chat'],
  conversations: ['chat', 'conversations'],
  unread: ['chat', 'unread'],
  messages: (conversationId) => ['chat', 'messages', conversationId],
  members: (conversationId) => ['chat', 'members', conversationId],
  people: (search, conversationId) => ['chat', 'people', search, conversationId],
};

export const fetchUnreadCount = async () => (await api.get(`${BASE}/unread-count`)).data.unread;

export const fetchConversations = async () => (await api.get(`${BASE}/conversations`)).data.data;

/** One page of a thread, oldest -> newest. Without `beforeId` this is the latest page and counts as reading it. */
export async function fetchMessages(conversationId, { limit = 50, beforeId = 0 } = {}) {
  const { data } = await api.get(`${BASE}/conversations/${conversationId}/messages`, {
    params: { limit, ...(beforeId ? { before_id: beforeId } : {}) },
  });
  return { messages: data.data, meta: data.meta };
}

export async function sendMessage(conversationId, { body, mentions, files }) {
  const form = new FormData();
  form.append('body', body);
  form.append('mentions', JSON.stringify(mentions));
  files.forEach((file) => form.append('files[]', file));

  const { data } = await api.post(`${BASE}/conversations/${conversationId}/messages`, form, { timeout: 120_000 });
  return data.data;
}

export const editMessage = async (messageId, { body, mentions }) =>
  (await api.patch(`${BASE}/messages/${messageId}`, { body, mentions })).data.data;

export const deleteMessage = (messageId) => api.delete(`${BASE}/messages/${messageId}`);

export const searchMentions = async (type, q) => (await api.get(`${BASE}/mentions`, { params: { type, q } })).data.data;

export const fetchPeople = async ({ q = '', conversationId = 0 }) =>
  (await api.get(`${BASE}/people`, { params: { q, ...(conversationId ? { exclude_conversation: conversationId } : {}) } })).data.data;

export const startDirect = async (userId) => (await api.post(`${BASE}/conversations/direct`, { user_id: userId })).data.data;

export const createGroup = async ({ name, memberIds }) =>
  (await api.post(`${BASE}/conversations/group`, { name, member_ids: memberIds })).data.data;

export const fetchMembers = async (conversationId) => (await api.get(`${BASE}/conversations/${conversationId}/members`)).data.data;

export const renameGroup = (conversationId, name) => api.patch(`${BASE}/conversations/${conversationId}`, { name });

export const addMembers = async (conversationId, userIds) =>
  (await api.post(`${BASE}/conversations/${conversationId}/members`, { user_ids: userIds })).data.data;

export const removeMember = (conversationId, userId) => api.delete(`${BASE}/conversations/${conversationId}/members/${userId}`);

export const leaveGroup = (conversationId) => api.post(`${BASE}/conversations/${conversationId}/leave`);

export const toggleMute = async (conversationId) => (await api.post(`${BASE}/conversations/${conversationId}/mute`)).data.data;

/** Attachments need the Authorization header, so they are fetched as blobs instead of used as <img src>. */
export const fetchAttachment = async (attachmentId) =>
  (await api.get(`${BASE}/attachments/${attachmentId}`, { responseType: 'blob', timeout: 120_000 })).data;