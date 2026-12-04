const assert = require("node:assert/strict");
const test = require("node:test");
const { parsePagination } = require("../src/utils/pagination");
const User = require("../src/models/User");
const Note = require("../src/models/Note");
const Post = require("../src/models/Post");
const { validPassword } = require("../src/controllers/authController");

test("pagination defaults and caps list sizes", () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 10, skip: 0 });
  assert.deepEqual(parsePagination({ page: "3", limit: "500" }), {
    page: 3,
    limit: 100,
    skip: 200
  });
});

test("pagination rejects invalid and unsafe offsets", () => {
  for (const query of [
    { page: "0" },
    { limit: "0" },
    { page: "1.5" },
    { page: "not-a-number" },
    { page: String(Number.MAX_SAFE_INTEGER), limit: "100" }
  ]) {
    assert.throws(() => parsePagination(query), { status: 400 });
  }
});

test("declared indexes cover the specified list and lookup operations only", () => {
  const indexes = (schema) => schema.indexes().map(([fields, options]) => ({
    fields,
    unique: options.unique || false
  }));

  assert.deepEqual(indexes(User.schema), [
    { fields: { email: 1 }, unique: true },
    { fields: { createdAt: -1, _id: -1 }, unique: false },
    { fields: { interests: 1 }, unique: false }
  ]);
  assert.deepEqual(indexes(Note.schema), [
    { fields: { owner: 1, createdAt: -1, _id: -1 }, unique: false },
    { fields: { createdAt: -1, _id: -1 }, unique: false }
  ]);
  assert.deepEqual(indexes(Post.schema), [
    { fields: { createdAt: -1, _id: -1 }, unique: false },
    { fields: { author: 1, createdAt: -1, _id: -1 }, unique: false }
  ]);
});

test("password length validation matches bcrypt's byte limit", () => {
  assert.equal(validPassword("12345678"), true);
  assert.equal(validPassword("1234567"), false);
  assert.equal(validPassword("é".repeat(36)), true);
  assert.equal(validPassword("é".repeat(37)), false);
});
