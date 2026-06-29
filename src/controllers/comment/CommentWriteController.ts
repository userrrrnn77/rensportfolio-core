import type { Request, Response, NextFunction } from "express";
import {
  CommentModel,
  type CommentDocument,
} from "../../models/Comment.model.js";
import { HttpError } from "../../utils/http-error.js";
import type {
  SerializedComment,
  CreateCommentBody,
  UpdateCommentBody,
  DeleteCommentBody,
} from "../../types/comment.types.js";

function serialize(doc: CommentDocument): SerializedComment {
  return {
    id: doc._id.toString(),
    guestId: doc.guestId,
    name: doc.name,
    message: doc.message,
    imageUrl: doc.imageUrl,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null,
  };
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
      const { guestId, name, message, imageUrl } = req.body;

      const trimmedName = typeof name === "string" ? name.trim() : "";
      const trimmedMessage = typeof message === "string" ? message.trim() : "";

      if (!guestId || typeof guestId !== "string") {
        throw new HttpError(400, "guestId is required.");
      }
      if (!trimmedName) {
        throw new HttpError(400, "Name is required.");
      }
      if (!trimmedMessage) {
        throw new HttpError(400, "Message is required.");
      }

      const created = await CommentModel.create({
        guestId,
        name: trimmedName,
        message: trimmedMessage,
        imageUrl: imageUrl ?? null,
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
      if (existing.guestId !== guestId) {
        throw new HttpError(403, "You can only delete your own comment.");
      }

      await existing.deleteOne();

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
