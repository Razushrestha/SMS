const base = (process.env.SMOKE_API_URL || "http://localhost:4000").replace(/\/$/, "");

async function request(path, init = {}, cookie = "") {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  const header = (typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie()[0] : "") || response.headers.get("set-cookie") || "";
  if (!response.ok) {
    throw new Error(`${path} ${response.status}: ${data.message || JSON.stringify(data)}`);
  }
  return { data, cookie: header.split(";")[0] || cookie };
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const login = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin@lahanacademy.test", password: "demo-pass-1" }),
});
const cookie = login.cookie;
const stamp = Date.now();

const created = await request("/api/families", {
  method: "POST",
  body: JSON.stringify({
    name: `Test Family ${stamp}`,
    guardianName: "Hari Guardian",
    phone: "9800000099",
    address: "Lahan",
    fatherName: "Ram Father",
    fatherPhone: "9800000011",
    motherName: "Sita Mother",
    guardians: [{ name: "Uncle Guardian", phone: "9800000022", relation: "uncle" }],
  }),
}, cookie);
assert(created.data.code?.startsWith("FAM-"), "family code missing");
assert(created.data.effectiveStatus === "inactive", "new family with no students should be inactive");
const familyId = created.data.id;

const students = await request("/api/students", {}, cookie);
const first = students.data.find((row) => row.status === "active");
const second = students.data.find((row) => row.status === "active" && row.id !== first?.id);
assert(first, "need an active student to link");

const linked = await request(`/api/families/${familyId}/students`, {
  method: "POST",
  body: JSON.stringify({ studentIds: second ? [first.id, second.id] : [first.id] }),
}, cookie);
assert(linked.data.effectiveStatus === "active", "family with enrolled sibling should be active");
assert(linked.data.students.length >= 1, "students not linked");

const search = await request(`/api/families/records?view=all&q=${encodeURIComponent("Hari Guardian")}`, {}, cookie);
assert(search.data.rows.some((row) => row.id === familyId), "search by guardian failed");

const active = await request("/api/families/records?view=active", {}, cookie);
assert(active.data.rows.some((row) => row.id === familyId), "active list missing enrolled family");

if (second) {
  await request(`/api/families/${familyId}/students/${second.id}`, { method: "DELETE" }, cookie);
  const afterUnlink = await request(`/api/families/${familyId}`, {}, cookie);
  assert(afterUnlink.data.effectiveStatus === "active", "family should stay active while one sibling remains enrolled");
}

const deactivated = await request(`/api/families/${familyId}/deactivate`, {
  method: "POST",
  body: JSON.stringify({ reason: "Moved out of catchment" }),
}, cookie);
assert(deactivated.data.effectiveStatus === "inactive", "manual deactivation should be inactive");
assert(deactivated.data.students.every((row) => row.status === first.status || row.status === "active" || row.status === "inactive"), "student rows present");
const studentAfter = await request(`/api/students/${first.id}`, {}, cookie);
assert(studentAfter.data.status === first.status, "deactivation must not change student enrollment");

const inactive = await request("/api/families/records?view=inactive", {}, cookie);
assert(inactive.data.rows.some((row) => row.id === familyId), "inactive list missing deactivated family");

const reactivated = await request(`/api/families/${familyId}/reactivate`, { method: "POST" }, cookie);
assert(reactivated.data.manualStatus === "active", "reactivate should clear manual flag");
assert(reactivated.data.effectiveStatus === "active", "family with remaining enrolled student should be active after reactivate");
assert(Array.isArray(reactivated.data.history) && reactivated.data.history.length >= 2, "status history missing");

await request(`/api/families/${familyId}/students/${first.id}`, { method: "DELETE" }, cookie);
if (second) {
  await request(`/api/students/${second.id}`, {
    method: "PATCH",
    body: JSON.stringify({ ...second, familyId: "" }),
  }, cookie).catch(() => undefined);
}

console.log(JSON.stringify({ ok: true, familyId, code: created.data.code }));
