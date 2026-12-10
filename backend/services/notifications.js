const nodemailer = require("nodemailer");
const twilio = require("twilio");
const Notification = require("../models/Notification");

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function smsClient() {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_PHONE_NUMBER) return null;
  return twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

async function sendMessage({ channel, recipient, message, subject }) {
  if (channel === "email") {
    const client = mailer();
    if (!client) throw new Error("SMTP is not configured.");
    return client.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipient,
      subject: subject || "BloodConnect notification",
      text: message,
    });
  }
  if (channel !== "sms") throw new Error("Unsupported notification channel.");
  const client = smsClient();
  if (!client) throw new Error("Twilio is not configured.");
  const normalized = String(recipient).replace(/[\s()-]/g, "");
  const to = normalized.startsWith("+") ? normalized : (process.env.SMS_DEFAULT_COUNTRY_CODE || "+91") + normalized;
  if (!/^\+[1-9]\d{7,14}$/.test(to)) throw new Error("Recipient phone number must be a valid international number.");
  return client.messages.create({ body: message, from: process.env.TWILIO_PHONE_NUMBER, to });
}

async function claimDelivery(notificationId) {
  const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
  return Notification.findOneAndUpdate(
    {
      _id: notificationId,
      attempts: { $lt: 5 },
      $or: [
        { status: "failed" },
        { status: "pending", attempts: 0 },
        { status: "processing", updatedAt: { $lt: staleBefore } },
      ],
    },
    { $set: { status: "processing", updatedAt: new Date() }, $inc: { attempts: 1 } },
    { new: true }
  );
}

async function performClaimedDelivery(row, { channel, recipient, message, subject }) {
  try {
    const result = await sendMessage({ channel, recipient, message, subject });
    row.status = "sent";
    row.sentAt = new Date();
    row.providerMessageId = result.messageId || result.sid || "";
    row.lastError = "";
    await row.save();
    return "sent";
  } catch (error) {
    row.status = "failed";
    row.lastError = String(error.message || error).slice(0, 1000);
    await row.save();
    return "failed";
  }
}

async function deliver({ request, donor, recipientUser, channel, recipient, message, subject, eventKey = "request" }) {
  const normalizedRecipient = String(recipient || "").trim().toLowerCase();
  if (!normalizedRecipient) return "skipped";
  const dedupeKey = [request._id, donor?._id || "requester", eventKey, channel, normalizedRecipient].join(":");
  let row;
  try {
    row = await Notification.findOneAndUpdate(
      { dedupeKey },
      { $setOnInsert: {
        request: request._id,
        donor: donor?._id || null,
        recipientUser: recipientUser || null,
        recipient: normalizedRecipient,
        channel,
        dedupeKey,
        status: "pending",
        attempts: 0,
        message,
        subject: subject || "",
      } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code === 11000) return "skipped";
    throw error;
  }
  if (row.status === "sent") return "skipped";
  const claimed = await claimDelivery(row._id);
  if (!claimed) {
    const latest = await Notification.findById(row._id).select("status attempts");
    return latest?.attempts >= 5 && latest?.status !== "sent" ? "failed" : "skipped";
  }
  return performClaimedDelivery(claimed, { channel, recipient: normalizedRecipient, message, subject });
}

async function retryNotification(row) {
  if (!row || row.status !== "failed") return "skipped";
  const claimed = await claimDelivery(row._id);
  if (!claimed) {
    const latest = await Notification.findById(row._id).select("status attempts");
    if (latest?.attempts >= 5) throw new Error("Maximum notification attempts reached.");
    return "skipped";
  }
  return performClaimedDelivery(claimed, {
    channel: claimed.channel,
    recipient: claimed.recipient,
    message: claimed.message || "BloodConnect: There is an update about your blood request. Please log in to view details.",
    subject: claimed.subject || "BloodConnect notification",
  });
}

async function notifyMatchedDonors(donors, request) {
  const out = { emailSent: 0, smsSent: 0, failed: 0, skipped: 0 };
  const message = `BloodConnect: ${request.bloodGroup} blood needed for ${request.patientName} at ${request.hospital}, ${request.location}. Log in to respond.`;
  for (const donor of donors) {
    for (const [channel, recipient] of [["email", donor.email], ["sms", donor.phone]]) {
      if (!recipient) { out.skipped++; continue; }
      const result = await deliver({
        request, donor, recipientUser: donor.registeredBy, channel, recipient,
        message, subject: `Blood request: ${request.bloodGroup}`,
      });
      if (result === "sent") out[channel === "email" ? "emailSent" : "smsSent"]++;
      else out[result === "failed" ? "failed" : "skipped"]++;
    }
  }
  return out;
}

async function notifyRequester({ request, requester, donor, status }) {
  const subject = `Donor ${status} your blood request`;
  const message = `${donor.name} has ${status} your ${request.bloodGroup} blood request at ${request.hospital}.`;
  const results = [];
  if (requester?.email) results.push(await deliver({
    request, donor, recipientUser: requester._id, eventKey: `response-${status}`,
    channel: "email", recipient: requester.email, subject, message,
  }));
  if (requester?.phone) results.push(await deliver({
    request, donor, recipientUser: requester._id, eventKey: `response-${status}`,
    channel: "sms", recipient: requester.phone, subject, message,
  }));
  if (results.includes("sent")) return { status: "sent" };
  if (results.includes("failed")) return { status: "failed" };
  return { status: "skipped" };
}

module.exports = { notifyMatchedDonors, notifyRequester, retryNotification };
