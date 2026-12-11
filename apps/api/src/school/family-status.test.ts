import assert from "node:assert/strict";
import { test } from "node:test";
import { familyEffectiveStatus, familyMatchesView, familySearchHay } from "./family-status.ts";

test("a family stays active while any sibling is enrolled", () => {
  assert.equal(familyEffectiveStatus("active", 2), "active");
  assert.equal(familyEffectiveStatus("active", 1), "active");
});

test("a family without enrolled students is inactive unless only looking at manual status", () => {
  assert.equal(familyEffectiveStatus("active", 0), "inactive");
});

test("manual deactivation keeps the family inactive even with enrolled students", () => {
  assert.equal(familyEffectiveStatus("inactive", 3), "inactive");
});

test("active and inactive views filter by effective status", () => {
  assert.equal(familyMatchesView("active", "all"), true);
  assert.equal(familyMatchesView("inactive", "all"), true);
  assert.equal(familyMatchesView("active", "active"), true);
  assert.equal(familyMatchesView("inactive", "active"), false);
  assert.equal(familyMatchesView("inactive", "inactive"), true);
});

test("search matches family id, name, guardian, and phone", () => {
  const hay = familySearchHay(["FAM-0001", "Shrestha", "Ram Guardian", "9810000001"]);
  assert.equal(hay.includes("fam-0001"), true);
  assert.equal(hay.includes("ram guardian"), true);
  assert.equal(hay.includes("9810000001"), true);
});
