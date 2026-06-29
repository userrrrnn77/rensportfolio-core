import type { Request, Response, NextFunction } from "express";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { HttpError } from "../../utils/http-error.js";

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

/**
 * Relays the contact form to Web3Forms so its access key never lives in
 * frontend code. Always replies with { success, message } — even when
 * Web3Forms itself fails — so the frontend's success/error UI states
 * never have to handle an unhandled 500.
 */
export class ContactController {
  /** POST /api/contact */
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

      try {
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

        res.status(200).json({
          success: Boolean(data.success),
          message: data.message ?? "Something went wrong.",
        });
      } catch (relayError) {
        // Web3Forms unreachable / network error — log it, but still
        // reply with a clean { success: false } shape rather than
        // letting this bubble into a raw 500.
        logger.error(
          `[Contact] Web3Forms relay failed: ${(relayError as Error).message}`,
        );
        res.status(200).json({
          success: false,
          message: "Could not reach the message service. Try again shortly.",
        });
      }
    } catch (error) {
      next(error);
    }
  }
}
