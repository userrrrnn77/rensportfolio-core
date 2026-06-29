import { Schema, model } from "mongoose";

const AnalyticsSchema = new Schema({
  date: { type: Date, default: Date.now },
  path: { type: String, required: true },
  referrer: { type: String, default: "Direct" },
  userAgent: { type: String },
  ipHash: { type: String, required: true },
});

export const Analytics = model("Analytics", AnalyticsSchema);
