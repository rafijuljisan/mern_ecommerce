import mongoose from 'mongoose';
import { numericIdPlugin } from './plugins/numericId.js';

const { Schema } = mongoose;

/** A file attached to a chat message. `path` is relative to CHAT_STORAGE_DIR (e.g. chat/12/ab34….png). */
const chatAttachmentSchema = new Schema(
  {
    message: { type: Schema.Types.ObjectId, ref: 'ChatMessage', required: true, index: true },
    path: { type: String, required: true },
    originalName: { type: String, required: true, maxlength: 255 },
    mime: { type: String, default: null },
    size: { type: Number, default: 0 },
  },
  { timestamps: true }
);

chatAttachmentSchema.plugin(numericIdPlugin);

export const ChatAttachment = mongoose.model('ChatAttachment', chatAttachmentSchema);