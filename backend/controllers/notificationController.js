const Notification = require("../models/Notification");
const BloodRequest = require("../models/BloodRequest");
const Donor = require("../models/Donor");
const { retryNotification } = require("../services/notifications");

exports.getMyNotifications = async (req, res, next) => {
  try {
    const [requests, donor] = await Promise.all([
      BloodRequest.find({ requestedBy: req.user.id }).select("_id"),
      Donor.findOne({ registeredBy: req.user.id }).select("_id")
    ]);
    const requestIds = requests.map(item => item._id);
    const access = [{ request: { $in: requestIds } }];
    if (donor) access.push({ donor: donor._id });
    const notifications = await Notification.find({ $or: access })
      .sort({ createdAt: -1 }).limit(100).select("-__v");
    return res.json({ success: true, count: notifications.length, notifications });
  } catch (error) { return next(error); }
};

exports.retryMyNotification = async (req, res, next) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
    const request = await BloodRequest.findOne({ _id: notification.request, requestedBy: req.user.id }).select("_id");
    const donor = await Donor.findOne({ _id: notification.donor, registeredBy: req.user.id }).select("_id");
    if (!request && !donor) return res.status(403).json({ success: false, message: "You cannot retry this notification." });
    if (notification.status !== "failed") return res.status(409).json({ success: false, message: "Only failed notifications can be retried." });
    const result = await retryNotification(notification);
    return res.json({ success: true, message: result === "sent" ? "Notification sent successfully." : result === "failed" ? "Delivery failed again. Check provider credentials." : "Notification could not be sent; check configuration.", status: result });
  } catch (error) { return next(error); }
};
