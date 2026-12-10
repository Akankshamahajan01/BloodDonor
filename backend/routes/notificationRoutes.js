const express = require("express");
const router = express.Router();
const protect = require("../middleware/protect");
const controller = require("../controllers/notificationController");

router.use(protect);
router.get("/", controller.getMyNotifications);
router.post("/:id/retry", controller.retryMyNotification);

module.exports = router;
