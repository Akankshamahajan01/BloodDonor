const BloodRequest = require("../models/BloodRequest");
const Donor = require("../models/Donor");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { notifyMatchedDonors, notifyRequester } = require("../services/notifications");
const { VALID_BLOOD_GROUPS, isCompatibleDonor, calculateMatchScore, toPublicDonor } = require("../services/donorMatching");

const VALID_URGENCIES = ["normal", "urgent", "critical"];
const VALID_REQUEST_STATUSES = ["active", "fulfilled", "cancelled"];

exports.createRequest = async (req, res, next) => {
  try {
    const { patientName, bloodGroup, units, urgency, hospital, location } = req.body;
    const cleanPatient = typeof patientName === "string" ? patientName.trim() : "";
    const cleanHospital = typeof hospital === "string" ? hospital.trim() : "";
    const cleanLocation = typeof location === "string" ? location.trim() : "";
    const unitCount = Number(units);
    if (cleanPatient.length < 2 || cleanHospital.length < 2 || cleanLocation.length < 2)
      return res.status(400).json({ success: false, message: "Patient name, hospital and location must contain at least 2 characters." });
    if (!VALID_BLOOD_GROUPS.includes(bloodGroup))
      return res.status(400).json({ success: false, message: "Please select a valid blood group." });
    if (!Number.isInteger(unitCount) || unitCount < 1 || unitCount > 10)
      return res.status(400).json({ success: false, message: "Blood units must be a whole number between 1 and 10." });
    if (!VALID_URGENCIES.includes(urgency))
      return res.status(400).json({ success: false, message: "Please select a valid urgency level." });

    const request = await BloodRequest.create({ patientName: cleanPatient, bloodGroup, units: unitCount,
      urgency, hospital: cleanHospital, location: cleanLocation, requestedBy: req.user.id });
    const eligibleDonors = await Donor.find({ eligible: true }).select("-__v");
    const matches = eligibleDonors
      .filter(d => String(d.registeredBy) !== String(req.user.id))
      .filter(d => isCompatibleDonor(d.bloodGroup, bloodGroup))
      .map(d => ({ ...d.toObject(), matchScore: calculateMatchScore(d, request) }))
      .sort((a, b) => b.matchScore - a.matchScore);
    let notifications = { emailSent: 0, smsSent: 0, failed: 0, skipped: 0 };
    try { notifications = await notifyMatchedDonors(matches, request); }
    catch (error) { console.error("Matched donor notification error:", error.message); }
    const publicMatches = matches.map(toPublicDonor);
    return res.status(201).json({ success: true, message: "Blood request submitted successfully.",
      request, notifications, matches: { count: publicMatches.length, donors: publicMatches } });
  } catch (error) { return next(error); }
};

exports.getRequests = async (req, res, next) => {
  try {
    const filter = { requestedBy: req.user.id };
    for (const key of ["bloodGroup", "urgency", "status"]) if (req.query[key]) filter[key] = req.query[key];
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    const parsedPage = Number.parseInt(req.query.page, 10);
    const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 20;
    const page = Number.isFinite(parsedPage) ? Math.max(parsedPage, 1) : 1;
    const [total, requests] = await Promise.all([
      BloodRequest.countDocuments(filter),
      BloodRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select("-__v"),
    ]);
    return res.json({ success: true, count: requests.length, total, page, pages: Math.ceil(total / limit), requests });
  } catch (error) { return next(error); }
};

exports.getOpenRequests = async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ registeredBy: req.user.id }).select("bloodGroup eligible");
    if (!donor || !donor.eligible)
      return res.json({ success: true, count: 0, requests: [], message: "Register as an eligible donor to view compatible requests." });
    const recipientGroups = VALID_BLOOD_GROUPS.filter(group => isCompatibleDonor(donor.bloodGroup, group));
    const requests = await BloodRequest.find({ status: "active", bloodGroup: { $in: recipientGroups } })
      .sort({ createdAt: -1 }).limit(100)
      .select("patientName bloodGroup units urgency hospital location status createdAt");
    return res.json({ success: true, count: requests.length, requests });
  } catch (error) { return next(error); }
};

exports.getRequestById = async (req, res, next) => {
  try {
    const request = await BloodRequest.findOne({ _id: req.params.id, requestedBy: req.user.id }).select("-__v");
    if (!request) return res.status(404).json({ success: false, message: "Blood request not found." });
    const donors = await Donor.find({ eligible: true }).select("-__v");
    const matches = donors.filter(d => String(d.registeredBy) !== String(req.user.id))
      .filter(d => isCompatibleDonor(d.bloodGroup, request.bloodGroup))
      .map(d => ({ ...d.toObject(), matchScore: calculateMatchScore(d, request) }))
      .sort((a, b) => b.matchScore - a.matchScore).map(toPublicDonor);
    return res.json({ success: true, request, matches: { count: matches.length, donors: matches } });
  } catch (error) { return next(error); }
};

exports.updateRequestStatus = async (req, res, next) => {
  try {
    if (!VALID_REQUEST_STATUSES.includes(req.body.status))
      return res.status(400).json({ success: false, message: "Invalid request status." });
    const request = await BloodRequest.findOne({ _id: req.params.id, requestedBy: req.user.id });
    if (!request) return res.status(404).json({ success: false, message: "Request not found or not owned by you." });
    request.status = req.body.status;
    await request.save();
    return res.json({ success: true, request });
  } catch (error) { return next(error); }
};

exports.respondToRequest = async (req, res, next) => {
  try {
    const { status, message = "" } = req.body;
    if (!["accepted", "rejected"].includes(status))
      return res.status(400).json({ success: false, message: "Response must be accepted or rejected." });
    if (typeof message !== "string")
      return res.status(400).json({ success: false, message: "Response message must be text." });
    const donor = await Donor.findOne({ registeredBy: req.user.id });
    if (!donor) return res.status(404).json({ success: false, message: "Register as a donor before responding." });
    if (!donor.eligible) return res.status(403).json({ success: false, message: "You are not currently eligible to donate." });
    const request = await BloodRequest.findById(req.params.id);
    if (!request || request.status !== "active")
      return res.status(404).json({ success: false, message: "Active blood request not found." });
    if (String(request.requestedBy) === String(req.user.id))
      return res.status(403).json({ success: false, message: "You cannot respond to your own blood request." });
    if (!isCompatibleDonor(donor.bloodGroup, request.bloodGroup))
      return res.status(403).json({ success: false, message: "Your blood group is not compatible." });
    const item = { donor: donor._id, donorName: donor.name, status, message: message.trim().slice(0, 500), respondedAt: new Date() };
    const index = request.donorResponses.findIndex(x => String(x.donor) === String(donor._id));
    if (index < 0) request.donorResponses.push(item); else request.donorResponses[index] = item;
    await request.save();
    const requester = request.requestedBy ? await User.findById(request.requestedBy).select("email name phone") : null;
    let requesterNotification = { status: "skipped" };
    if (requester) {
      try { requesterNotification = await notifyRequester({ request, requester, donor, status }); }
      catch (error) { console.error("Requester notification error:", error.message); requesterNotification = { status: "failed" }; }
    }
    return res.json({ success: true, message: `Response ${status} saved.`, request, requesterNotification });
  } catch (error) { return next(error); }
};

exports.getRequestNotifications = async (req, res, next) => {
  try {
    const request = await BloodRequest.findOne({ _id: req.params.id, requestedBy: req.user.id }).select("_id");
    if (!request) return res.status(404).json({ success: false, message: "Request not found or not owned by you." });
    const notifications = await Notification.find({ request: request._id }).sort({ createdAt: -1 })
      .select("channel status attempts lastError message subject sentAt createdAt donor");
    return res.json({ success: true, count: notifications.length, notifications });
  } catch (error) { return next(error); }
};
