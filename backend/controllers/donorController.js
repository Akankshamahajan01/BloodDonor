/* =========================================================
   CONTROLLER — Donor
   CRUD operations for blood donor registration & search
========================================================= */

const Donor = require("../models/Donor");

/* =========================================================
   POST /api/donors/register
   Register the current logged-in user as a donor.
   Body: { name, age, bloodGroup, phone, email, location, lastDonationDate }
========================================================= */
exports.registerDonor = async (req, res, next) => {
    try {
        const {
            name,
            age,
            bloodGroup,
            phone,
            email,
            location,
            lastDonationDate,
            locationCoordinates,
        } = req.body;

        const validCoordinates = locationCoordinates &&
            Array.isArray(locationCoordinates.coordinates) &&
            locationCoordinates.coordinates.length === 2
            ? locationCoordinates
            : undefined;

        const normalizedEmail = email ? email.toLowerCase().trim() : "";
        const normalizedPhone = phone ? phone.trim() : "";

        // A logged-in user may update only their own donor profile.
        const existing = await Donor.findOne({ registeredBy: req.user.id });
        const conflictingDonor = await Donor.findOne({
            _id: { $ne: existing?._id || null },
            $or: [{ email: normalizedEmail }, { phone: normalizedPhone }],
        });

        if (conflictingDonor) {
            return res.status(409).json({
                success: false,
                message: "This email or phone number is already linked to another donor account.",
            });
        }

        if (existing) {
            existing.name = name || existing.name;
            existing.age = age || existing.age;
            existing.bloodGroup = bloodGroup || existing.bloodGroup;
            existing.phone = normalizedPhone || existing.phone;
            existing.email = normalizedEmail || existing.email;
            existing.location = location || existing.location;
            if (validCoordinates) existing.locationCoordinates = validCoordinates;
            existing.lastDonationDate = lastDonationDate
                ? new Date(lastDonationDate)
                : existing.lastDonationDate;

            await existing.save();

            return res.status(200).json({
                success: true,
                message: "Donor profile updated successfully",
                donor: existing,
            });
        }

        // ── Create new donor ──────────────────────────
        const donorData = {
            name,
            age,
            bloodGroup,
            phone,
            email,
            location,
            ...(validCoordinates ? { locationCoordinates: validCoordinates } : {}),
            lastDonationDate: lastDonationDate ? new Date(lastDonationDate) : null,
            registeredBy: req.user ? req.user.id : null,
        };

        const donor = await Donor.create(donorData);

        res.status(201).json({
            success: true,
            message: donor.eligible
                ? "✓ You are currently eligible. Donor profile registered successfully."
                : `⚠ Donor profile saved. You can donate again in ${donor.daysRemaining} days.`,
            donor,
        });
    } catch (error) {
        next(error);
    }
};

/* =========================================================
   GET /api/donors
   Query params: bloodGroup, location, page, limit
   Returns eligible donors matching the criteria.
========================================================= */
exports.getDonors = async (req, res, next) => {
    try {
        const { bloodGroup, location, page = 1, limit = 20 } = req.query;

        // ── Build filter ──────────────────────────────
        const filter = { eligible: true };

        if (bloodGroup) {
            filter.bloodGroup = bloodGroup;
        }

        if (location) {
            // Escape user input so it is treated as plain text, not a regular expression.
            const safeLocation = String(location).replace(/[.*+?^${}()|[\]\\]/g, "\\        if (location) {
            // Case-insensitive partial match
            filter.location = { $regex: location, $options: "i" };
        }

        const skip  = (Number(page) - 1) * Number(limit);
        const total = await Donor.countDocuments(filter);

        const donors = await Donor.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit))");
            filter.location = { $regex: safeLocation, $options: "i" };
        }

        const parsedPage = Number.parseInt(page, 10);
        const parsedLimit = Number.parseInt(limit, 10);
        const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
        const safeLimit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 100) : 20;
        const skip = (safePage - 1) * safeLimit;
        const total = await Donor.countDocuments(filter);

        const donors = await Donor.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(safeLimit)
            .select("name age bloodGroup location locationCoordinates eligible nextEligibleDate daysRemaining createdAt avatarUrl");

        res.status(200).json({
            success: true,
            count:   donors.length,
            total,
            page:    safePage,
            pages:   Math.ceil(total / safeLimit),
            donors,
        });
    } catch (error) {
        next(error);
    }
};

/* =========================================================
   GET /api/donors/:id
   Get a single donor by MongoDB _id
========================================================= */
exports.getDonorById = async (req, res, next) => {
    try {
        const donor = await Donor.findById(req.params.id).select("-__v");

        if (!donor) {
            return res.status(404).json({
                success: false,
                message: "Donor not found",
            });
        }

        res.status(200).json({ success: true, donor });
    } catch (error) {
        next(error);
    }
};

/* =========================================================
   GET /api/donors/search?bloodGroup=A%2B&location=Delhi
   Alias for getDonors — kept for frontend compatibility
========================================================= */
exports.searchDonors = async (req, res, next) => {
    // Delegate to the same logic
    return exports.getDonors(req, res, next);
};

/* =========================================================
   GET /api/donors/stats
   Returns aggregate counts used by the dashboard
========================================================= */
exports.getDonorStats = async (req, res, next) => {
    try {
        const total    = await Donor.countDocuments();
        const eligible = await Donor.countDocuments({ eligible: true });

        // Count unique cities
        const cities = await Donor.distinct("location");

        // Breakdown by blood group
        const byBloodGroup = await Donor.aggregate([
            {
                $group: {
                    _id:      "$bloodGroup",
                    total:    { $sum: 1 },
                    eligible: {
                        $sum: { $cond: ["$eligible", 1, 0] },
                    },
                },
            },
            { $sort: { _id: 1 } },
        ]);

        res.status(200).json({
            success: true,
            stats: {
                total,
                eligible,
                cities: cities.length,
                byBloodGroup,
            },
        });
    } catch (error) {
        next(error);
    }
};


/* =========================================================
   GET /api/donors/nearby?lat=..&lng=..&radiusKm=10
   Find eligible donors with saved GeoJSON coordinates.
========================================================= */
exports.getNearbyDonors = async (req, res, next) => {
    try {
        const lat = Number(req.query.lat);
        const lng = Number(req.query.lng);
        const radiusKm = Number(req.query.radiusKm || 10);
        const bloodGroup = req.query.bloodGroup;

        if (!Number.isFinite(lat) || lat < -90 || lat > 90 ||
            !Number.isFinite(lng) || lng < -180 || lng > 180) {
            return res.status(400).json({ success: false, message: "Valid lat and lng query parameters are required" });
        }
        if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > 200) {
            return res.status(400).json({ success: false, message: "radiusKm must be greater than 0 and at most 200" });
        }

        const query = { eligible: true };
        if (bloodGroup) query.bloodGroup = bloodGroup;
        const donors = await Donor.aggregate([
            {
                $geoNear: {
                    near: { type: "Point", coordinates: [lng, lat] },
                    key: "locationCoordinates",
                    distanceField: "distanceMeters",
                    maxDistance: radiusKm * 1000,
                    spherical: true,
                    query
                }
            },
            { $limit: 100 },
            { $addFields: { distanceKm: { $round: [{ $divide: ["$distanceMeters", 1000] }, 1] } } },
            { $project: { __v: 0, distanceMeters: 0, email: 0, phone: 0, registeredBy: 0 } }
        ]);

        return res.status(200).json({ success: true, count: donors.length, radiusKm, donors });
    } catch (error) {
        return next(error);
    }
};
