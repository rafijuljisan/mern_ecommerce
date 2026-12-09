import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';

const { Schema } = mongoose;

/** Laravel's chat_message_mentions rows. They are only written and cleared, never queried, so they live inside the message. */
const mentionSchema = new Schema(
  {
    type: { type: String, enum: ['user', 'order'], required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    order: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
  },
  { _id: false }
);

/**
 * One chat message. `body` holds mention tokens:  @[Display Name](user:12)  #[ORDER-NUMBER](order:157)
 * (integer ids). `deletedAt` is Laravel's soft delete: the message stays as a "This message was deleted" row.
 */
const chatMessageSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'ChatConversation', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    body: { type: String, default: '' }, // may be empty when the message only carries attachments
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    mentions: { type: [mentionSchema], default: [] },
  },
  { timestamps: true }
);

chatMessageSchema.index({ conversation: 1, numericId: -1 });
chatMessageSchema.index({ user: 1 });
chatMessageSchema.plugin(numericIdPlugin);

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);