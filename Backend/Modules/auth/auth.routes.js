const express = require("express");
const authController = require("./auth.controller.js");
const requireAuthentication = require("./auth.middleware.js");
const { validateAuthRequest } = require("./auth.validation.js");

const router = express.Router();

router.post("/register", validateAuthRequest("register"), authController.register);
router.post("/login", validateAuthRequest("login"), authController.login);
router.post("/forgot-password", validateAuthRequest("forgot"), authController.forgotPassword);
router.post("/reset-password", validateAuthRequest("reset"), authController.resetPassword);
router.get("/me", requireAuthentication, authController.currentUser);

module.exports = router;
