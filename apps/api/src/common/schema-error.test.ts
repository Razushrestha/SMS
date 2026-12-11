import assert from "node:assert/strict";
import { test } from "node:test";
import { schemaUnavailable, tableReady } from "./schema-error.ts";

test("tableReady rejects missing drizzle tables", () => {
  assert.equal(tableReady(undefined), false);
  assert.equal(tableReady(null), false);
  assert.equal(tableReady({}), true);
});

test("schemaUnavailable detects missing postgres relations", () => {
  assert.equal(schemaUnavailable(null), false);
  assert.equal(schemaUnavailable({ code: "42P01", message: "missing" }), true);
  assert.equal(schemaUnavailable({ message: "relation \"admission_form_settings\" does not exist" }), true);
  assert.equal(schemaUnavailable({ message: "Cannot read properties of undefined (reading 'Symbol(drizzle:Columns)')" }), true);
  assert.equal(schemaUnavailable({ message: "Email or password is incorrect" }), false);
});
