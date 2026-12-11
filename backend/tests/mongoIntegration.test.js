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
  const donorUser = await User.create({
    name: "Integration Donor User",
    email: "donor-user@example.test",
    phone: "9876543212",
    password: "StrongPass2!",
  });
  assert.notEqual(user.password, "StrongPass1!", "password must be hashed");

  const donor = await Donor.create({
    name: "Integration Donor",
    age: 25,
    bloodGroup: "O-",
    phone: "9876543211",
    email: "donor@example.test",
    location: "Rajpura",
    registeredBy: donorUser._id,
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


  // Exercise real Express routes against this isolated MongoDB database.
  process.env.JWT_SECRET = "integration-test-secret-not-for-production";
  const jwt = require("jsonwebtoken");
  const app = require("../app");
  const server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });
  const baseUrl = "http://127.0.0.1:" + server.address().port;
  const requesterToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  const donorToken = jwt.sign({ id: donorUser._id }, process.env.JWT_SECRET);

  const createResponse = await fetch(baseUrl + "/api/requests", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + requesterToken },
    body: JSON.stringify({
      patientName: "API Test Patient",
      bloodGroup: "A-",
      units: 1,
      urgency: "urgent",
      hospital: "API Test Hospital",
      location: "Rajpura",
    }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  assert.equal(created.matches.count, 1);
  assert.equal(created.matches.donors[0].name, donor.name);
  const apiRequestId = created.request._id;

  const notificationResponse = await fetch(baseUrl + "/api/requests/" + apiRequestId + "/notifications", {
    headers: { authorization: "Bearer " + requesterToken },
  });
  assert.equal(notificationResponse.status, 200);
  const firstNotifications = await notificationResponse.json();
  assert.equal(firstNotifications.count, 2);
  assert.ok(firstNotifications.notifications.every((item) => item.status === "failed" && item.attempts === 1),
    "unconfigured external providers should be recorded as failed attempts, not crash request creation");

  const respondResponse = await fetch(baseUrl + "/api/requests/" + apiRequestId + "/respond", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer " + donorToken },
    body: JSON.stringify({ status: "accepted", message: "Available for donation" }),
  });
  assert.equal(respondResponse.status, 200);
  const responded = await respondResponse.json();
  assert.equal(responded.success, true);

  const finalNotificationsResponse = await fetch(baseUrl + "/api/requests/" + apiRequestId + "/notifications", {
    headers: { authorization: "Bearer " + requesterToken },
  });
  assert.equal(finalNotificationsResponse.status, 200);
  const finalNotifications = await finalNotificationsResponse.json();
  assert.equal(finalNotifications.count, 4, "request and donor response should persist email and SMS notification records");

  const indexes = await Notification.collection.indexes();
  assert.ok(indexes.some((index) => index.unique && index.key.dedupeKey === 1));
  assert.ok(indexes.some((index) => index.key.recipientUser === 1 && index.key.createdAt === -1));
});
