const nodemailer = require("nodemailer");
const twilio = require("twilio");

function getMailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function notifyMatchedDonors(donors, request) {
  const mailer = getMailer();
  const smsEnabled = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER;
  const smsClient = smsEnabled
    ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

  const results = { emailSent: 0, smsSent: 0, failed: 0, skipped: 0 };
  await Promise.all(donors.map(async (donor) => {
    const message = `BloodConnect alert: ${request.bloodGroup} blood is needed for ${request.patientName} at ${request.hospital}, ${request.location}. Please open BloodConnect to view the request and contact the requester.`;
    let attempted = false;
    if (mailer && donor.email) {
      attempted = true;
      try {
        await mailer.sendMail({
          from: process.env.SMTP_FROM || process.env.SMTP_USER,
          to: donor.email,
          subject: `Urgent blood request: ${request.bloodGroup}`,
          text: message,
        });
        results.emailSent += 1;
      } catch (error) {
        results.failed += 1;
        console.error("Donor email notification failed:", error.message);
      }
    }
    if (smsClient && donor.phone) {
      attempted = true;
      try {
        const to = donor.phone.startsWith("+") ? donor.phone : `${process.env.SMS_DEFAULT_COUNTRY_CODE || "+91"}${donor.phone}`;
        await smsClient.messages.create({ body: message, from: process.env.TWILIO_PHONE_NUMBER, to });
        results.smsSent += 1;
      } catch (error) {
        results.failed += 1;
        console.error("Donor SMS notification failed:", error.message);
      }
    }
    if (!attempted) results.skipped += 1;
  }));
  return results;
}

module.exports = { notifyMatchedDonors };
