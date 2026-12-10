const nodemailer = require("nodemailer");
const twilio = require("twilio");
const Notification = require("../models/Notification");

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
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
      to: recipient, subject: subject || "BloodConnect notification", text: message
    });
  }
  const client = smsClient();
  if (!client) throw new Error("Twilio is not configured.");
  const to = recipient.startsWith("+") ? recipient : (process.env.SMS_DEFAULT_COUNTRY_CODE || "+91") + recipient;
  return client.messages.create({ body: message, from: process.env.TWILIO_PHONE_NUMBER, to });
}

async function deliver({ request, donor, recipientUser, channel, recipient, message, subject, eventKey = "request" }) {
  const dedupeKey = [request._id, donor?._id || "requester", eventKey, channel, recipient.toLowerCase()].join(":");
  let row;
  try {
    row = await Notification.findOneAndUpdate(
      { dedupeKey },
      { $setOnInsert: { request: request._id, donor: donor?._id || null, recipientUser: recipientUser || null, recipient, channel, dedupeKey, status: "pending", message, subject: subject || "" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code === 11000) return "skipped";
    throw error;
  }
  if (row.status === "sent") return "skipped";
  // Recover a delivery left pending by a server crash, but avoid concurrent duplicate sends.
  if (row.status === "pending" && row.attempts > 0) {
    const pendingForMs = Date.now() - new Date(row.updatedAt || row.createdAt).getTime();
    if (pendingForMs < 5 * 60 * 1000) return "skipped";
    row.status = "failed";
    await row.save();
  }
  if (row.attempts >= 5) return "failed";
  row.status = "pending";
  row.attempts += 1;
  await row.save();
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

async function retryNotification(row) {
  if (row.status !== "failed") return "skipped";
  if (row.attempts >= 5) throw new Error("Maximum notification attempts reached.");
  row.status = "pending";
  row.attempts += 1;
  await row.save();
  try {
    const result = await sendMessage({
      channel: row.channel,
      recipient: row.recipient,
      message: row.message || "BloodConnect: There is an update about your blood request. Please log in to view details.",
      subject: row.subject || "BloodConnect notification"
    });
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

async function notifyMatchedDonors(donors, request) {
  const out = { emailSent: 0, smsSent: 0, failed: 0, skipped: 0 };
  const message = `BloodConnect: ${request.bloodGroup} blood needed for ${request.patientName} at ${request.hospital}, ${request.location}. Log in to respond.`;
  for (const donor of donors) {
    for (const [channel, recipient] of [["email", donor.email], ["sms", donor.phone]]) {
      if (!recipient) { out.skipped++; continue; }
      const result = await deliver({ request, donor, recipientUser: donor.registeredBy, channel, recipient, message, subject: `Blood request: ${request.bloodGroup}` });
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

  if (requester?.email) {
    results.push(await deliver({
      request, donor, recipientUser: requester._id, eventKey: `response-${status}`, channel: "email", recipient: requester.email,
      subject, message
    }));
  }
  if (requester?.phone) {
    results.push(await deliver({
      request, donor, recipientUser: requester._id, eventKey: `response-${status}`, channel: "sms", recipient: requester.phone,
      subject, message
    }));
  }

  if (results.includes("sent")) return { status: "sent" };
  if (results.includes("failed")) return { status: "failed" };
  return { status: "skipped" };
}

module.exports = { notifyMatchedDonors, notifyRequester, retryNotification };
