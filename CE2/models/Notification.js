const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema({
  request: { type: mongoose.Schema.Types.ObjectId, ref: "BloodRequest", required: true, index: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", default: null, index: true },
  recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
  recipient: { type: String, required: true, lowercase: true, trim: true },
  channel: { type: String, enum: ["email", "sms"], required: true },
  status: { type: String, enum: ["pending", "processing", "sent", "failed"], default: "pending", index: true },
  attempts: { type: Number, default: 0, min: 0, max: 5 },
  lastError: { type: String, default: "" },
  providerMessageId: { type: String, default: "" },
  message: { type: String, default: "" },
  subject: { type: String, default: "" },
  sentAt: { type: Date, default: null },
  dedupeKey: { type: String, required: true, unique: true }
}, { timestamps: true });

NotificationSchema.index({ request: 1, createdAt: -1 });
NotificationSchema.index({ recipientUser: 1, createdAt: -1 });
module.exports = mongoose.model("Notification", NotificationSchema);
