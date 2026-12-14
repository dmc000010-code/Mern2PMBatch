const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const JWT_ISSUER = "jira-project-api";

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be set to a secret of at least 32 bytes.");
  }
  return secret;
}

function createAccessToken(userId, role = "user") {
  return jwt.sign({ role }, getJwtSecret(), {
    subject: userId,
    issuer: JWT_ISSUER,
    jwtid: crypto.randomUUID(),
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });
}

function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), { issuer: JWT_ISSUER });
}

module.exports = { createAccessToken, getJwtSecret, verifyAccessToken };
