const express = require("express");
const requireAuthentication = require("../auth/auth.middleware.js");
const User = require("../auth/auth.model.js");
const Task = require("../tasks/task.model.js");

const router = express.Router();

router.use(requireAuthentication);

router.use((req, res, next) => {
  if (req.auth.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Admin access is required.",
    });
  }
  return next();
});

router.get("/dashboard", async (req, res, next) => {
  try {
    const [users, tasks, todo, inProgress, done] = await Promise.all([
      User.countDocuments(),
      Task.countDocuments(),
      Task.countDocuments({ status: "todo" }),
      Task.countDocuments({ status: "in-progress" }),
      Task.countDocuments({ status: "done" }),
    ]);
    return res.status(200).json({
      success: true,
      data: { users, tasks, todo, inProgress, done },
    });
  } catch (error) {
    return next(error);
  }
});

router.get("/users", async (req, res, next) => {
  try {
    const users = await User.find().select("name email role createdAt").sort({ createdAt: -1 });
    return res.status(200).json({ success: true, data: { users } });
  } catch (error) {
    return next(error);
  }
});

router.patch("/users/:id/role", async (req, res, next) => {
  try {
    if (!["user", "admin"].includes(req.body.role)) {
      return res.status(400).json({ success: false, message: "Role must be user or admin." });
    }
    if (String(req.params.id) === String(req.auth.userId) && req.body.role !== "admin") {
      return res.status(400).json({ success: false, message: "You cannot remove your own admin role." });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role: req.body.role },
      { new: true, runValidators: true },
    ).select("name email role");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return res.status(200).json({ success: true, data: { user } });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return next(error);
  }
});

router.delete("/users/:id", async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.auth.userId)) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account." });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    await Task.deleteMany({ owner: user._id });
    return res.status(200).json({ success: true, message: "User and owned tasks deleted." });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    return next(error);
  }
});

module.exports = router;
