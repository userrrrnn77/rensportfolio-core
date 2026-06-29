import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env.js";
import { HttpError } from "../../utils/http-error.js";

const ACCEPTED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const PRESIGN_EXPIRY_SECONDS = 5 * 60; // 5 minutes

type PresignRequestBody = {
  filename: string;
  contentType: string;
  fileSize: number;
};

type PresignResponseBody = {
  uploadUrl: string;
  publicUrl: string;
};

// R2 is S3-compatible — same SDK, just a different endpoint shape.
// One client instance reused across invocations (cheap to keep warm
// between requests in the same serverless instance).
const s3Client = new S3Client({
  region: "auto",
  endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  },
});

/** Strips anything that isn't safe in a URL path segment. */
function sanitizeFilename(filename: string): string {
  return filename
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, "-")
    .replace(/-+/g, "-");
}

/**
 * Handles presigned-upload issuance for Cloudflare R2. The server never
 * receives file bytes — it only validates metadata and hands back a
 * short-lived signed PUT URL the browser uploads directly to.
 */
export class PresignController {
  /** POST /api/uploads/presign */
  static async create(
    req: Request<unknown, PresignResponseBody, PresignRequestBody>,
    res: Response<PresignResponseBody>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { filename, contentType, fileSize } = req.body;

      if (!filename || typeof filename !== "string") {
        throw new HttpError(400, "filename is required.");
      }
      if (
        !contentType ||
        !ACCEPTED_MIME_TYPES.includes(
          contentType as (typeof ACCEPTED_MIME_TYPES)[number],
        )
      ) {
        throw new HttpError(
          400,
          `contentType must be one of: ${ACCEPTED_MIME_TYPES.join(", ")}.`,
        );
      }
      if (typeof fileSize !== "number" || fileSize <= 0) {
        throw new HttpError(400, "fileSize must be a positive number.");
      }
      if (fileSize > MAX_FILE_SIZE_BYTES) {
        throw new HttpError(
          400,
          `fileSize exceeds the 5MB limit (received ${fileSize} bytes).`,
        );
      }

      const objectKey = `comments/${randomUUID()}-${sanitizeFilename(filename)}`;

      const command = new PutObjectCommand({
        Bucket: env.R2_BUCKET_NAME,
        Key: objectKey,
        ContentType: contentType,
      });

      const uploadUrl = await getSignedUrl(s3Client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      });

      const publicUrl = `${env.R2_PUBLIC_URL.replace(/\/$/, "")}/${objectKey}`;

      res.status(200).json({ uploadUrl, publicUrl });
    } catch (error) {
      next(error);
    }
  }
}
