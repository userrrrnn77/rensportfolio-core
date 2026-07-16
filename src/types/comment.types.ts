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
  parentId: string | null;
  isAdminReply: boolean;
  createdAt: string;
  updatedAt: string | null;
};

export type CreateCommentBody = {
  guestId: string;
  name: string;
  message: string;
  imageUrl: string | null;
  // Optional: present when the guest is replying to an existing comment
  // (top-level or another reply). Omitted/undefined for a normal
  // top-level comment.
  parentId?: string | null;
};

export type UpdateCommentBody = {
  guestId: string;
  message: string;
};

export type DeleteCommentBody = {
  guestId: string;
};

/**
 * POST /api/comments/:id/admin-reply — dashboard-only. No guestId in the
 * body: identity comes entirely from the admin JWT (req.admin), and
 * name/imageUrl are fixed server-side constants, not user input.
 */
export type AdminReplyBody = {
  message: string;
};

/**
 * DELETE /api/comments/:id/admin — dashboard-only. No body at all: unlike
 * the public delete, ownership is irrelevant here — requireAuth alone is
 * the gate, so there's nothing for the client to send.
 */
export type AdminDeleteCommentBody = Record<string, never>;
