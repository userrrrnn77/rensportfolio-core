import { Schema, model, type Document, type Model } from "mongoose";

export interface CommentDocument extends Document {
  guestId: string;
  name: string;
  message: string;
  imageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Comment document shape mirrors what the frontend's `Comment` type
 * expects after serialization (see CommentReadController /
 * CommentWriteController for the _id -> id mapping).
 */
const commentSchema = new Schema<CommentDocument>(
  {
    guestId: {
      type: String,
      required: true,
      // Created and persisted by the frontend (cookie-backed UUID) — the
      // backend only stores and checks ownership against it, never
      // generates one itself.
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    imageUrl: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true, // adds createdAt + updatedAt automatically
  },
);

// Newest-first is the only read pattern this collection has (GET /api/comments
// always sorts descending by createdAt) — index it.
commentSchema.index({ createdAt: -1 });

export const CommentModel: Model<CommentDocument> = model<CommentDocument>(
  "Comment",
  commentSchema,
);
