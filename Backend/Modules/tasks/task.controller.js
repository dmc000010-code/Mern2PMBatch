const Task = require("./task.model.js");

async function createTask(req, res, next) {
  try {
    const allowedFields = ["title", "description", "status", "priority", "assignee"];
    const taskInput = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        taskInput[field] = req.body[field];
      }
    }
    const task = await Task.create({
      ...taskInput,
      owner: req.auth.userId,
    });
    return res.status(201).json({ success: true, data: { task } });
  } catch (error) {
    if (error.name === "ValidationError") {
      const message = Object.values(error.errors)[0]?.message || "Invalid task data.";
      return res.status(400).json({ success: false, message });
    }
    return next(error);
  }
}

async function getTasks(req, res, next) {
  try {
    const filter = req.auth.role === "admin" ? {} : { owner: req.auth.userId };
    if (req.query.status) filter.status = req.query.status;
    const tasks = await Task.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, data: { tasks } });
  } catch (error) {
    return next(error);
  }
}

async function getTask(req, res, next) {
  try {
    const filter = { _id: req.params.id };
    if (req.auth.role !== "admin") filter.owner = req.auth.userId;
    const task = await Task.findOne(filter);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return res.status(200).json({ success: true, data: { task } });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return next(error);
  }
}

async function updateTask(req, res, next) {
  try {
    const allowedFields = ["title", "description", "status", "priority", "assignee"];
    const update = {};
    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        update[field] = req.body[field];
      }
    }

    const filter = { _id: req.params.id };
    if (req.auth.role !== "admin") filter.owner = req.auth.userId;
    const task = await Task.findOneAndUpdate(
      filter,
      update,
      { new: true, runValidators: true },
    );
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return res.status(200).json({ success: true, data: { task } });
  } catch (error) {
    if (error.name === "ValidationError") {
      const message = Object.values(error.errors)[0]?.message || "Invalid task data.";
      return res.status(400).json({ success: false, message });
    }
    if (error.name === "CastError") {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return next(error);
  }
}

async function deleteTask(req, res, next) {
  try {
    const filter = { _id: req.params.id };
    if (req.auth.role !== "admin") filter.owner = req.auth.userId;
    const task = await Task.findOneAndDelete(filter);
    if (!task) {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return res.status(200).json({ success: true, message: "Task deleted." });
  } catch (error) {
    if (error.name === "CastError") {
      return res.status(404).json({ success: false, message: "Task not found." });
    }
    return next(error);
  }
}

module.exports = { createTask, deleteTask, getTask, getTasks, updateTask };
