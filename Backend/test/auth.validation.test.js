const test = require("node:test");
const assert = require("node:assert/strict");
const { validateAuthPayload } = require("../Modules/auth/auth.validation.js");

test("register input is normalized and accepted", () => {
  const result = validateAuthPayload("register", {
    name: "  Ada Lovelace ",
    email: " ADA@EXAMPLE.COM ",
    password: "correct-horse",
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    name: "Ada Lovelace",
    email: "ada@example.com",
    password: "correct-horse",
  });
});

test("login accepts the frontend email and password fields", () => {
  const result = validateAuthPayload("login", {
    email: "person@example.com",
    password: "correct-horse",
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    email: "person@example.com",
    password: "correct-horse",
  });
});

test("register rejects invalid name, email, and short password", () => {
  const result = validateAuthPayload("register", {
    name: " ",
    email: "not-an-email",
    password: "short",
  });

  assert.deepEqual(Object.keys(result.errors).sort(), [
    "email",
    "name",
    "password",
  ]);
});

test("password validation enforces bcrypt's UTF-8 byte limit", () => {
  const result = validateAuthPayload("login", {
    email: "person@example.com",
    password: "é".repeat(37),
  });

  assert.equal(result.errors.password, "Password must not exceed 72 UTF-8 bytes.");
});

test("auth input must be a JSON object", () => {
  const result = validateAuthPayload("login", []);

  assert.deepEqual(result.errors, { body: "A JSON object is required." });
});

test("forgot password accepts and normalizes an email", () => {
  const result = validateAuthPayload("forgot", {
    email: " PERSON@EXAMPLE.COM ",
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, { email: "person@example.com" });
});

test("reset password accepts a token and new password", () => {
  const result = validateAuthPayload("reset", {
    token: "  reset-token  ",
    password: "new-password",
  });

  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.value, {
    token: "reset-token",
    password: "new-password",
  });
});
