import type { Request, Response, NextFunction } from "express";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { HttpError } from "../../utils/http-error.js";
import {
  ContactMessageModel,
  type ContactMessageDocument,
} from "../../models/ContactMessage.model.js";
import type {
  SerializedContactMessage,
  ContactMessageListQuery,
} from "../../types/contact.types.js";

type ContactRequestBody = {
  name: string;
  email: string;
  message: string;
};

type ContactResponseBody = {
  success: boolean;
  message: string;
};

function serialize(doc: ContactMessageDocument): SerializedContactMessage {
  return {
    id: doc._id.toString(),
    name: doc.name,
    email: doc.email,
    message: doc.message,
    isRead: doc.isRead,
    forwardedToWeb3Forms: doc.forwardedToWeb3Forms,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export class ContactController {
  /** POST /api/contact (public) */
  static async send(
    req: Request<unknown, ContactResponseBody, ContactRequestBody>,
    res: Response<ContactResponseBody>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { name, email, message } = req.body;

      if (!name?.trim() || !email?.trim() || !message?.trim()) {
        throw new HttpError(400, "name, email, and message are required.");
      }

      await ContactMessageModel.create({
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        forwardedToWeb3Forms: true, // selalu true karena FE yang handle
      });

      res.status(200).json({ success: true, message: "Message saved." });
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/contact (admin only) */
  static async list(
    req: Request<unknown, unknown, unknown, ContactMessageListQuery>,
    res: Response<{
      data: SerializedContactMessage[];
      page: number;
      limit: number;
      total: number;
      unreadCount: number;
    }>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
      const unreadOnly = req.query.unreadOnly === "true";

      const filter = unreadOnly ? { isRead: false } : {};

      const [docs, total, unreadCount] = await Promise.all([
        ContactMessageModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        ContactMessageModel.countDocuments(filter),
        ContactMessageModel.countDocuments({ isRead: false }),
      ]);

      res.status(200).json({
        data: docs.map(serialize),
        page,
        limit,
        total,
        unreadCount,
      });
    } catch (error) {
      next(error);
    }
  }

  /** PATCH /api/contact/:id/read (admin only) */
  static async markRead(
    req: Request<{ id: string }>,
    res: Response<SerializedContactMessage>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const existing = await ContactMessageModel.findById(id);

      if (!existing) throw new HttpError(404, "Message not found.");

      existing.isRead = true;
      await existing.save();

      res.status(200).json(serialize(existing));
    } catch (error) {
      next(error);
    }
  }

  /** DELETE /api/contact/:id (admin only) */
  static async remove(
    req: Request<{ id: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const existing = await ContactMessageModel.findById(id);

      if (!existing) throw new HttpError(404, "Message not found.");

      await existing.deleteOne();
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
