const test = require("node:test");
const assert = require("node:assert/strict");
const { VALID_BLOOD_GROUPS, isCompatibleDonor, calculateMatchScore, toPublicDonor } = require("../services/donorMatching");

test("AB+ recipients can receive from all supported blood groups", () => {
  assert.deepEqual(VALID_BLOOD_GROUPS.filter(group => isCompatibleDonor(group, "AB+")), VALID_BLOOD_GROUPS);
});

test("O- recipients can receive only O- blood", () => {
  assert.deepEqual(VALID_BLOOD_GROUPS.filter(group => isCompatibleDonor(group, "O-")), ["O-"]);
});

test("negative A recipients can receive A- and O- blood", () => {
  assert.deepEqual(VALID_BLOOD_GROUPS.filter(group => isCompatibleDonor(group, "A-")), ["A-", "O-"]);
});

test("invalid and incompatible blood groups never match", () => {
  assert.equal(isCompatibleDonor("B+", "A+"), false);
  assert.equal(isCompatibleDonor("unknown", "A+"), false);
  assert.equal(isCompatibleDonor("O-", "unknown"), false);
});

test("match score rewards exact group, eligibility and same location", () => {
  const request = { bloodGroup: "A+", location: "Rajpura" };
  assert.equal(calculateMatchScore({ bloodGroup: "A+", eligible: true, location: "rajpura" }, request), 100);
  assert.equal(calculateMatchScore({ bloodGroup: "O-", eligible: true, location: "Patiala" }, request), 20);
});

test("public donor response excludes private contact and exact GPS fields", () => {
  const donor = {
    _id: "donor-1", name: "Test Donor", age: 25, bloodGroup: "O+", location: "Rajpura",
    eligible: true, phone: "9999999999", email: "private@example.com", registeredBy: "user-1",
    locationCoordinates: { type: "Point", coordinates: [76.5, 30.4] }, matchScore: 90,
  };
  const result = toPublicDonor(donor);
  assert.equal(result.name, "Test Donor");
  assert.equal(result.matchScore, 90);
  for (const privateField of ["phone", "email", "registeredBy", "locationCoordinates"]) {
    assert.equal(Object.hasOwn(result, privateField), false);
  }
});
