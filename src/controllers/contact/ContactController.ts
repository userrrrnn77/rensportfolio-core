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

const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";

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

/**
 * Relays the contact form to Web3Forms so its access key never lives in
 * frontend code, AND persists every submission to MongoDB.
 *
 * Why persist: Web3Forms is a one-way relay (form -> email). It has no
 * API to read past submissions back, so the admin dashboard can't pull
 * "messages from Web3Forms" directly — instead it reads from our own
 * ContactMessage collection, which is the source of truth here.
 *
 * The public submit endpoint always replies with { success, message }
 * — even when Web3Forms itself fails — so the frontend's success/error
 * UI states never have to handle an unhandled 500. The read/write
 * endpoints below are for the admin dashboard and sit behind requireAuth.
 */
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

      let forwardedToWeb3Forms = false;
      let responseMessage = "Something went wrong.";

      try {
        logger.info(
          `[Contact] WEB3FORMS_ACCESS_KEY length: ${env.WEB3FORMS_ACCESS_KEY?.length}`,
        );
        logger.info(
          `[Contact] WEB3FORMS_ACCESS_KEY value: "${env.WEB3FORMS_ACCESS_KEY}"`,
        );

        const web3formsRes = await fetch(WEB3FORMS_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            access_key: env.WEB3FORMS_ACCESS_KEY,
            name,
            email,
            message,
          }),
        });

        const data = (await web3formsRes.json()) as {
          success?: boolean;
          message?: string;
        };

        forwardedToWeb3Forms = Boolean(data.success);
        responseMessage = data.message ?? responseMessage;
      } catch (relayError) {
        // Web3Forms unreachable / network error — log it, but still
        // persist the message below and reply with a clean shape
        // rather than letting this bubble into a raw 500.
        logger.error(
          `[Contact] Web3Forms relay failed: ${(relayError as Error).message}`,
        );
        responseMessage =
          "Could not reach the message service. Try again shortly.";
      }

      // Persist regardless of whether the Web3Forms relay succeeded —
      // this collection is what the admin dashboard reads from, so a
      // flaky relay should never mean a lost message.
      try {
        await ContactMessageModel.create({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          forwardedToWeb3Forms,
        });
      } catch (dbError) {
        logger.error(
          `[Contact] Failed to persist message: ${(dbError as Error).message}`,
        );
      }

      res.status(200).json({
        success: forwardedToWeb3Forms,
        message: responseMessage,
      });
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/contact (admin only — mounted behind requireAuth) */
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

  /** PATCH /api/contact/:id/read (admin only) — marks a message as read */
  static async markRead(
    req: Request<{ id: string }>,
    res: Response<SerializedContactMessage>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { id } = req.params;
      const existing = await ContactMessageModel.findById(id);

      if (!existing) {
        throw new HttpError(404, "Message not found.");
      }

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

      if (!existing) {
        throw new HttpError(404, "Message not found.");
      }

      await existing.deleteOne();

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
