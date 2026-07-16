import type { Request, Response, NextFunction } from "express";
import {
  CommentModel,
  type CommentDocument,
} from "../../models/Comment.model.js";
import type { SerializedComment } from "../../types/comment.types.js";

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
 * Handles read-only access to comments. Split from
 * CommentWriteController so list reads (GET) can be cached / rate
 * limited independently from create/update/delete later.
 */
export class CommentReadController {
  /** GET /api/comments — newest first. */
  static async list(
    _req: Request,
    res: Response<SerializedComment[]>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const comments = await CommentModel.find().sort({ createdAt: -1 });
      res.status(200).json(comments.map(serialize));
    } catch (error) {
      next(error);
    }
  }
}
