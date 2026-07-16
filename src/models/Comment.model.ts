import { Schema, model, Types, type Document, type Model } from "mongoose";

export interface CommentDocument extends Document {
  guestId: string;
  name: string;
  message: string;
  imageUrl: string | null;
  parentId: Types.ObjectId | null;
  isAdminReply: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Comment document shape mirrors what the frontend's `Comment` type
 * expects after serialization (see CommentReadController /
 * CommentWriteController for the _id -> id mapping).
 *
 * Replies are just comments with `parentId` set — there's no separate
 * Reply model. This keeps ownership/edit/delete logic (guestId-based)
 * identical for top-level comments and replies alike, and supports
 * multi-level threads for free (a reply's parentId can itself point at
 * another reply).
 */
const commentSchema = new Schema<CommentDocument>(
  {
    guestId: {
      type: String,
      required: true,
      // Created and persisted by the frontend (cookie-backed UUID) — the
      // backend only stores and checks ownership against it, never
      // generates one itself. For admin replies this is set server-side
      // to a fixed sentinel (see CommentWriteController.replyAsAdmin) —
      // it is NEVER taken from the request body for admin replies, so a
      // guest can't spoof the admin's ownership by guessing the value.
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
    parentId: {
      type: Schema.Types.ObjectId,
      ref: "Comment",
      default: null,
      // null = top-level comment. Set = this is a reply (to a top-level
      // comment OR another reply — multi-level threads).
    },
    isAdminReply: {
      type: Boolean,
      default: false,
      // True only for replies created via the dashboard's admin-reply
      // endpoint. Drives the "developer" badge on the public frontend.
      // Never settable from the public create/update body.
    },
  },
  {
    timestamps: true, // adds createdAt + updatedAt automatically
  },
);

// Newest-first is the only read pattern this collection has (GET /api/comments
// always sorts descending by createdAt) — index it.
commentSchema.index({ createdAt: -1 });

// Threads are assembled by grouping replies under their parent — index
// parentId so that grouping (or a future paginated "load replies" query)
// doesn't collection-scan.
commentSchema.index({ parentId: 1, createdAt: 1 });

export const CommentModel: Model<CommentDocument> = model<CommentDocument>(
  "Comment",
  commentSchema,
);
