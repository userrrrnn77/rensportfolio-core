import { Schema, model, type Document, type Model } from "mongoose";

/**
 * Web3Forms only relays a submission to an email inbox — it has no API
 * to read messages back. So every submission that goes out through
 * ContactController.send() is also persisted here, and the admin
 * dashboard reads from this collection instead of from Web3Forms.
 */
export interface ContactMessageDocument extends Document {
  name: string;
  email: string;
  message: string;
  isRead: boolean;
  forwardedToWeb3Forms: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const contactMessageSchema = new Schema<ContactMessageDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    isRead: {
      type: Boolean,
      required: true,
      default: false,
    },
    // Tracks whether the relay to Web3Forms actually succeeded — lets the
    // dashboard distinguish "got the message, email send failed" from a
    // normal submission, without ever discarding the message itself.
    forwardedToWeb3Forms: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

contactMessageSchema.index({ createdAt: -1 });

export const ContactMessageModel: Model<ContactMessageDocument> =
  model<ContactMessageDocument>("ContactMessage", contactMessageSchema);
