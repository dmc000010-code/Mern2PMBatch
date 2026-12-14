const { verifyAccessToken } = require("./auth.token.js");
const User = require("./auth.model.js");

async function requireAuthentication(req, res, next) {
  const authorization = req.get("authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      success: false,
      message: "A valid Bearer token is required.",
    });
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
    if (!payload || typeof payload.sub !== "string") {
      return res.status(401).json({
        success: false,
        message: "The authentication token is invalid or expired.",
      });
    }
  } catch (error) {
    const expired = error && error.name === "TokenExpiredError";
    return res.status(401).json({
      success: false,
      message: expired
        ? "The authentication token has expired. Please log in again."
        : "The authentication token is invalid. Please log in again.",
    });
  }

  try {
    const user = await User.findById(payload.sub).select("role");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "The account for this token no longer exists.",
      });
    }
    req.auth = { userId: payload.sub, role: user.role || "user" };
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAuthentication;
