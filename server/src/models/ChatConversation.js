import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';

const { Schema } = mongoose;

/** A direct chat (two people) or a group chat (Laravel's chat_conversations). */
const chatConversationSchema = new Schema(
  {
    type: { type: String, enum: ['direct', 'group'], required: true },
    name: { type: String, trim: true, maxlength: 100, default: null }, // groups only
    directKey: { type: String }, // "minUserId-maxUserId", direct chats only (omit the field for groups)
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    lastMessageAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Partial index: a missing OR null key on groups never collides.
chatConversationSchema.index({ directKey: 1 }, { unique: true, partialFilterExpression: { directKey: { $type: 'string' } } });
chatConversationSchema.index({ lastMessageAt: -1 });
chatConversationSchema.plugin(numericIdPlugin);

export const ChatConversation = mongoose.model('ChatConversation', chatConversationSchema);