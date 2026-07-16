import type { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import {
  CommentModel,
  type CommentDocument,
} from "../../models/Comment.model.js";
import { HttpError } from "../../utils/http-error.js";
import {
  ADMIN_REPLY_NAME,
  ADMIN_REPLY_AVATAR_URL,
  ADMIN_REPLY_GUEST_ID,
} from "../../constants/adminIdentity.js";
import type {
  SerializedComment,
  CreateCommentBody,
  UpdateCommentBody,
  DeleteCommentBody,
  AdminReplyBody,
  AdminDeleteCommentBody,
} from "../../types/comment.types.js";

function serialize(doc: CommentDocument): SerializedComment {
  return {
    id: doc._id.toString(),
    guestId: doc.guestId,
    name: doc.name,
    message: doc.message,
    imageUrl: doc.imageUrl,
    parentId: doc.parentId ? doc.parentId.toString() : null,
    isAdminReply: doc.isAdminReply,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
}

/**
 * Collects the full descendant subtree of a comment id (replies, replies
 * to replies, etc). Used so deleting a comment doesn't leave orphaned
 * replies behind. Small/rare enough (comment threads, not millions of
 * rows) that a few round trips is fine over a $graphLookup.
 */
async function collectDescendantIds(
  rootId: Types.ObjectId,
): Promise<Types.ObjectId[]> {
  const all: Types.ObjectId[] = [];
  let frontier: Types.ObjectId[] = [rootId];

  while (frontier.length > 0) {
    const children = await CommentModel.find({
      parentId: { $in: frontier },
    })
      .select("_id")
      .lean();

    const childIds = children.map((c) => c._id as Types.ObjectId);
    if (childIds.length === 0) break;

    all.push(...childIds);
    frontier = childIds;
  }

  return all;
}

/**
 * Handles all comment mutations. Split from CommentReadController so
 * write traffic (POST/PATCH/DELETE) can get different rate limiting /
 * caching treatment than the read-only list endpoint.
 *
 * Ownership is the only access control this feature has — there's no
 * login, so whoever holds a comment's guestId (a UUID the *frontend*
 * generates and persists in a cookie) can edit or delete it. That's an
 * accepted trade-off, not a bug — see the prompt's note on this.
 */
export class CommentWriteController {
  /** POST /api/comments */
  static async create(
    req: Request<unknown, SerializedComment, CreateCommentBody>,
    res: Response<SerializedComment>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { guestId, name, message, imageUrl, parentId } = req.body;

      const trimmedName = typeof name === "string" ? name.trim() : "";
      const trimmedMessage = typeof message === "string" ? message.trim() : "";

      if (!guestId || typeof guestId !== "string") {
        throw new HttpError(400, "guestId is required.");
      }
      // Guests can never claim the admin sentinel for themselves — that
      // identity is only ever assigned server-side in replyAsAdmin.
      if (guestId === ADMIN_REPLY_GUEST_ID) {
        throw new HttpError(400, "Invalid guestId.");
      }
      if (!trimmedName) {
        throw new HttpError(400, "Name is required.");
      }
      if (!trimmedMessage) {
        throw new HttpError(400, "Message is required.");
      }

      let parentObjectId: Types.ObjectId | null = null;
      if (parentId !== undefined && parentId !== null) {
        if (typeof parentId !== "string" || !Types.ObjectId.isValid(parentId)) {
          throw new HttpError(400, "Invalid parentId.");
        }
        const parent = await CommentModel.findById(parentId).select("_id");
        if (!parent) {
          throw new HttpError(404, "Comment being replied to was not found.");
        }
        parentObjectId = parent._id as Types.ObjectId;
      }

      const created = await CommentModel.create({
        guestId,
        name: trimmedName,
        message: trimmedMessage,
        imageUrl: imageUrl ?? null,
        parentId: parentObjectId,
      });

      res.status(201).json(serialize(created));
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/comments/:id
   * Only updates the message — imageUrl is intentionally not editable
   * here, matching the frontend (editing a comment only changes text).
   */
  static async update(
    req: Request<{ id: string }, SerializedComment, UpdateCommentBody>,
    res: Response<SerializedComment>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { guestId, message } = req.body;

      const trimmedMessage = typeof message === "string" ? message.trim() : "";
      if (!trimmedMessage) {
        throw new HttpError(400, "Message is required.");
      }
      if (!guestId || typeof guestId !== "string") {
        throw new HttpError(400, "guestId is required.");
      }

      const existing = await CommentModel.findById(id);
      if (!existing) {
        throw new HttpError(404, "Comment not found.");
      }
      if (existing.isAdminReply) {
        // Belt-and-suspenders: even though a guest can never hold the
        // admin sentinel guestId (blocked in create), explicitly refuse
        // to let this public endpoint touch admin replies at all.
        throw new HttpError(403, "This comment can't be edited here.");
      }
      if (existing.guestId !== guestId) {
        throw new HttpError(403, "You can only edit your own comment.");
      }

      existing.message = trimmedMessage;
      await existing.save(); // bumps updatedAt via schema timestamps

      res.status(200).json(serialize(existing));
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/comments/:id
   * guestId is read from the JSON body (not a query param), per
   * project convention.
   */
  static async remove(
    req: Request<{ id: string }, void, DeleteCommentBody>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { guestId } = req.body;

      if (!guestId || typeof guestId !== "string") {
        throw new HttpError(400, "guestId is required.");
      }

      const existing = await CommentModel.findById(id);
      if (!existing) {
        throw new HttpError(404, "Comment not found.");
      }
      if (existing.isAdminReply) {
        // Same rationale as update(): admin replies aren't deletable
        // through the public endpoint, even indirectly. They only ever
        // disappear via the cascade below, when a guest deletes the
        // top-level comment/thread the reply hangs off of.
        throw new HttpError(403, "This comment can't be deleted here.");
      }
      if (existing.guestId !== guestId) {
        throw new HttpError(403, "You can only delete your own comment.");
      }

      // Deleting a comment also deletes its whole reply subtree — a
      // guest owns the thread they started, and we never want a reply
      // (including an admin reply) left dangling with a parentId that
      // points at nothing.
      const descendantIds = await collectDescendantIds(
        existing._id as Types.ObjectId,
      );
      if (descendantIds.length > 0) {
        await CommentModel.deleteMany({ _id: { $in: descendantIds } });
      }
      await existing.deleteOne();

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/comments/:id/admin-reply — dashboard only, gated by
   * requireAuth upstream in the router. Always creates a reply (never a
   * top-level comment) with a fixed admin identity — name, imageUrl, and
   * guestId all come from ADMIN_REPLY_* constants, never from the
   * request body, so there is no way to submit a different name/photo
   * through this endpoint.
   */
  static async replyAsAdmin(
    req: Request<{ id: string }, SerializedComment, AdminReplyBody>,
    res: Response<SerializedComment>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const { message } = req.body;

      const trimmedMessage = typeof message === "string" ? message.trim() : "";
      if (!trimmedMessage) {
        throw new HttpError(400, "Message is required.");
      }
      if (!Types.ObjectId.isValid(id)) {
        throw new HttpError(400, "Invalid comment id.");
      }

      const parent = await CommentModel.findById(id).select("_id");
      if (!parent) {
        throw new HttpError(404, "Comment being replied to was not found.");
      }

      const created = await CommentModel.create({
        guestId: ADMIN_REPLY_GUEST_ID,
        name: ADMIN_REPLY_NAME,
        message: trimmedMessage,
        imageUrl: ADMIN_REPLY_AVATAR_URL,
        parentId: parent._id,
        isAdminReply: true,
      });

      res.status(201).json(serialize(created));
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/comments/:id/admin — dashboard only, gated by requireAuth
   * upstream in the router. Unlike remove(), there's no guestId/ownership
   * check and no isAdminReply guard: the admin can delete *any* comment
   * or reply, including other admin replies. Same cascade behavior as
   * remove() — deleting a top-level comment takes its whole reply
   * subtree with it, so nothing is left dangling.
   */
  static async removeAsAdmin(
    req: Request<{ id: string }, void, AdminDeleteCommentBody>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;

      if (!Types.ObjectId.isValid(id)) {
        throw new HttpError(400, "Invalid comment id.");
      }

      const existing = await CommentModel.findById(id);
      if (!existing) {
        throw new HttpError(404, "Comment not found.");
      }

      const descendantIds = await collectDescendantIds(
        existing._id as Types.ObjectId,
      );
      if (descendantIds.length > 0) {
        await CommentModel.deleteMany({ _id: { $in: descendantIds } });
      }
      await existing.deleteOne();

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
