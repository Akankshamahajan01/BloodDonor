const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const User = require("../models/User");
const Donor = require("../models/Donor");
const BloodRequest = require("../models/BloodRequest");
const Notification = require("../models/Notification");

test("MongoDB integration: donor, request and notification persistence", {
  skip: !process.env.MONGO_TEST_URI && "MONGO_TEST_URI is not configured",
}, async (t) => {
  const uri = process.env.MONGO_TEST_URI;
  const dbName = "bloodconnect_ci_" + process.pid;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10000 });
  t.after(async () => {
    try { await mongoose.connection.dropDatabase(); }
    finally { await mongoose.disconnect(); }
  });

  await Promise.all([
    User.init(), Donor.init(), BloodRequest.init(), Notification.init(),
  ]);

  const user = await User.create({
    name: "Integration User",
    email: "integration@example.test",
    phone: "9876543210",
    password: "StrongPass1!",
  });
  assert.notEqual(user.password, "StrongPass1!", "password must be hashed");

  const donor = await Donor.create({
    name: "Integration Donor",
    age: 25,
    bloodGroup: "O-",
    phone: "9876543211",
    email: "donor@example.test",
    location: "Rajpura",
    registeredBy: user._id,
    locationCoordinates: { type: "Point", coordinates: [76.59, 30.48] },
  });

  const request = await BloodRequest.create({
    patientName: "Test Patient",
    bloodGroup: "A-",
    units: 2,
    urgency: "urgent",
    hospital: "Test Hospital",
    location: "Rajpura",
    requestedBy: user._id,
    donorResponses: [{
      donor: donor._id,
      donorName: donor.name,
      status: "accepted",
      message: "Available to donate",
    }],
  });

  const notificationData = {
    request: request._id,
    donor: donor._id,
    recipientUser: user._id,
    recipient: "DONOR@example.test",
    channel: "email",
    status: "pending",
    attempts: 0,
    dedupeKey: request._id + ":" + donor._id + ":request:email:donor@example.test",
  };
  const notification = await Notification.create(notificationData);

  const persisted = await Notification.findById(notification._id);
  assert.equal(persisted.recipient, "donor@example.test");
  assert.equal(persisted.status, "pending");
  assert.equal(persisted.attempts, 0);

  const savedRequest = await BloodRequest.findById(request._id);
  assert.equal(savedRequest.donorResponses.length, 1);
  assert.equal(savedRequest.donorResponses[0].status, "accepted");

  await assert.rejects(
    Notification.create({ ...notificationData, _id: new mongoose.Types.ObjectId() }),
    (error) => error.code === 11000,
    "duplicate dedupe keys must be rejected by MongoDB's unique index",
  );

  const attemptsExceeded = new Notification({
    ...notificationData,
    dedupeKey: "attempt-limit-" + new mongoose.Types.ObjectId(),
    attempts: 6,
  });
  await assert.rejects(attemptsExceeded.validate(), (error) =>
    Boolean(error.errors.attempts),
    "notification attempts must not exceed five",
  );

  const indexes = await Notification.collection.indexes();
  assert.ok(indexes.some((index) => index.unique && index.key.dedupeKey === 1));
  assert.ok(indexes.some((index) => index.key.recipientUser === 1 && index.key.createdAt === -1));
});
