const express = require("express");
const requireAuthentication = require("../auth/auth.middleware.js");
const taskController = require("./task.controller.js");

const router = express.Router();

router.use(requireAuthentication);
router.post("/", taskController.createTask);
router.get("/", taskController.getTasks);
router.get("/:id", taskController.getTask);
router.put("/:id", taskController.updateTask);
router.patch("/:id", taskController.updateTask);
router.delete("/:id", taskController.deleteTask);

module.exports = router;
