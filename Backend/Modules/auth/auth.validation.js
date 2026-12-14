const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_BYTES = 72;

function validateAuthPayload(kind, body) {
  const errors = {};

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      value: {},
      errors: { body: "A JSON object is required." },
    };
  }

  const value = {};

  if (kind === "register") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (name.length < 2 || name.length > 80) {
      errors.name = "Full name must be between 2 and 80 characters.";
    } else {
      value.name = name;
    }
  }

  if (kind === "reset") {
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token) {
      errors.token = "A valid password reset token is required.";
    } else {
      value.token = token;
    }
    const password = body.password;
    if (typeof password !== "string" || password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      errors.password = "Password must not exceed 72 UTF-8 bytes.";
    } else {
      value.password = password;
    }
    return { value, errors };
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (kind === "forgot") {
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      errors.email = "Enter a valid email address.";
    } else {
      value.email = email;
    }
    return { value, errors };
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  } else {
    value.email = email;
  }

  const password = body.password;
  if (typeof password !== "string" || password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  } else if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    errors.password = "Password must not exceed 72 UTF-8 bytes.";
  } else {
    value.password = password;
  }

  return { value, errors };
}

function validateAuthRequest(kind) {
  return (req, res, next) => {
    const { value, errors } = validateAuthPayload(kind, req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: "Validation failed.",
        errors,
      });
    }

    req.authInput = value;
    return next();
  };
}

module.exports = { validateAuthPayload, validateAuthRequest };
