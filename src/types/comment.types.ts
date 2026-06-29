/**
 * Serialized shapes returned to the frontend. Kept separate from the
 * Mongoose document types (models/Comment.model.ts) — the document has
 * Mongo internals (_id, __v, etc), this is the exact contract the
 * frontend's `Comment` type expects.
 */
export type SerializedComment = {
  id: string;
  guestId: string;
  name: string;
  message: string;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string | null;
};

export type CreateCommentBody = {
  guestId: string;
  name: string;
  message: string;
  imageUrl: string | null;
};

export type UpdateCommentBody = {
  guestId: string;
  message: string;
};

export type DeleteCommentBody = {
  guestId: string;
};
