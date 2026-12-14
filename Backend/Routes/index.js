
const express = require("express");
const healthRoutes = require("../Modules/health/health.routes.js");
const authRoutes = require("../Modules/auth/auth.routes.js");
const taskRoutes = require("../Modules/tasks/task.routes.js");
const adminRoutes = require("../Modules/admin/admin.routes.js");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/tasks", taskRoutes);
router.use("/admin", adminRoutes);

module.exports = router;