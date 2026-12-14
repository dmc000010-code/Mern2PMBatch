const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const User = require("./auth.model.js");
const { createAccessToken } = require("./auth.token.js");

const BCRYPT_SALT_ROUNDS = 12;

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || "user",
  };
}

function sendDuplicateEmail(res) {
  return res.status(409).json({
    success: false,
    message: "An account with this email already exists.",
    errors: { email: "This email address is already registered." },
  });
}

async function register(req, res, next) {
  try {
    const { name, email, password } = req.authInput;
    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await User.create({ name, email, passwordHash });
    const token = createAccessToken(user.id, user.role);

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      data: { user: toPublicUser(user), token },
    });
  } catch (error) {
    if (error.code === 11000) {
      return sendDuplicateEmail(res);
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.authInput;
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect.",
      });
    }

    const token = createAccessToken(user.id, user.role);
    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: { user: toPublicUser(user), token },
    });
  } catch (error) {
    return next(error);
  }
}

async function currentUser(req, res, next) {
  try {
    const user = await User.findById(req.auth.userId);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The account for this token no longer exists.",
      });
    }

    return res.status(200).json({
      success: true,
      data: { user: toPublicUser(user) },
    });
  } catch (error) {
    return next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const user = await User.findOne({ email: req.authInput.email }).select(
      "+passwordResetTokenHash +passwordResetExpiresAt",
    );

    if (user) {
      const resetToken = crypto.randomBytes(32).toString("hex");
      const resetTokenHash = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");
      user.passwordResetTokenHash = resetTokenHash;
      user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      return res.status(200).json({
        success: true,
        message: "Password reset instructions generated.",
        data: { resetToken },
      });
    }

    return res.status(200).json({
      success: true,
      message: "If the account exists, password reset instructions were sent.",
    });
  } catch (error) {
    return next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const resetTokenHash = crypto
      .createHash("sha256")
      .update(req.authInput.token)
      .digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: resetTokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select("+passwordHash +passwordResetTokenHash +passwordResetExpiresAt");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "The password reset token is invalid or has expired.",
      });
    }

    user.passwordHash = await bcrypt.hash(req.authInput.password, BCRYPT_SALT_ROUNDS);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password reset successful.",
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { currentUser, forgotPassword, login, register, resetPassword };
