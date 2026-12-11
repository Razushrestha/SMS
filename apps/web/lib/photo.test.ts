import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_PHOTO_BYTES, MAX_STAFF_PHOTO_BYTES } from "./photo.ts";

test("admission photos allow 100 MB", () => {
  assert.equal(MAX_PHOTO_BYTES, 100 * 1024 * 1024);
});

test("staff photos allow 100 KB", () => {
  assert.equal(MAX_STAFF_PHOTO_BYTES, 100 * 1024);
});
