const Notification = require("../models/Notification");
const { retryNotification } = require("../services/notifications");

exports.getMyNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipientUser: req.user.id })
      .sort({ createdAt: -1 }).limit(100).select("-__v");
    return res.json({ success: true, count: notifications.length, notifications });
  } catch (error) { return next(error); }
};

exports.retryMyNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findOne({ _id: req.params.id, recipientUser: req.user.id });
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
    if (notification.status !== "failed") return res.status(409).json({ success: false, message: "Only failed notifications can be retried." });
    const result = await retryNotification(notification);
    return res.json({ success: true, message: result === "sent" ? "Notification sent successfully." : result === "failed" ? "Delivery failed again. Check provider credentials." : "Notification could not be sent; check configuration.", status: result });
  } catch (error) { return next(error); }
};
