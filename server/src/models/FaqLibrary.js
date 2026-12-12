import mongoose from 'mongoose';

/**
 * Reusable question/answer pairs. Importing one into a product copies the text into
 * product.faqs[] and remembers the source in faqs[].libraryId, so later edits to the
 * library never rewrite what is already published on a product page.
 */
const faqLibrarySchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true, maxlength: 255 },
    answer: { type: String, required: true, trim: true, maxlength: 5000 },
    legacyId: { type: Number, index: true, sparse: true }, // faq_library.id from the Laravel DB
  },
  { timestamps: true }
);

faqLibrarySchema.index({ question: 1 });

export const FaqLibrary = mongoose.model('FaqLibrary', faqLibrarySchema);
