const VALID_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const COMPATIBLE_DONORS = {
  "A+": ["A+", "A-", "O+", "O-"], "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"], "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"], "O+": ["O+", "O-"], "O-": ["O-"],
};
function isCompatibleDonor(donorBloodGroup, recipientBloodGroup) {
  return Boolean(COMPATIBLE_DONORS[recipientBloodGroup]?.includes(donorBloodGroup));
}
function calculateMatchScore(donor, request) {
  return (donor.bloodGroup === request.bloodGroup ? 70 : 0)
    + (donor.eligible ? 20 : 0)
    + (donor.location?.trim().toLowerCase() === request.location?.trim().toLowerCase() ? 10 : 0);
}
function toPublicDonor(donor) {
  const value = typeof donor?.toObject === "function" ? donor.toObject() : donor;
  return { _id: value._id, name: value.name, age: value.age, bloodGroup: value.bloodGroup,
    location: value.location, eligible: value.eligible, nextEligibleDate: value.nextEligibleDate,
    daysRemaining: value.daysRemaining, matchScore: value.matchScore };
}
module.exports = { VALID_BLOOD_GROUPS, isCompatibleDonor, calculateMatchScore, toPublicDonor };
