import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Membership of one user in one conversation, with their read position (Laravel's chat_participants). */
const chatParticipantSchema = new Schema(
  {
    conversation: { type: Schema.Types.ObjectId, ref: 'ChatConversation', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['member', 'admin'], default: 'member' },
    lastReadMessageId: { type: Number, default: null }, // ChatMessage.numericId
    isMuted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

chatParticipantSchema.index({ conversation: 1, user: 1 }, { unique: true });
chatParticipantSchema.index({ user: 1 });

export const ChatParticipant = mongoose.model('ChatParticipant', chatParticipantSchema);