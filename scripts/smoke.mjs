const base = (process.env.SMOKE_API_URL || "http://localhost:4000").replace(/\/$/, "");

async function request(path, init = {}, cookie = "") {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers ?? {}),
    },
    redirect: "manual",
  });
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  const setCookie = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  const header = setCookie[0] || response.headers.get("set-cookie") || "";
  return { status: response.status, data, cookie: header.split(";")[0] || cookie };
}

function fail(name, detail) {
  console.error(`FAIL ${name}: ${detail}`);
  process.exitCode = 1;
}

function pass(name) {
  console.log(`OK   ${name}`);
}

const health = await request("/api/health");
health.status === 200 && health.data.ok ? pass("health") : fail("health", JSON.stringify(health.data));

const login = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "admin@lahanacademy.test", password: "demo-pass-1" }),
});
if (login.status !== 201 && login.status !== 200) fail("admin login", JSON.stringify(login.data));
else pass("admin login");
const cookie = login.cookie;
if (!cookie) fail("session cookie", "missing Set-Cookie");

const meta = await request("/api/students/meta", {}, cookie);
meta.status === 200 && meta.data.lastRegistration !== undefined ? pass("students meta") : fail("students meta", JSON.stringify(meta.data));

const classes = await request("/api/classes", {}, cookie);
Array.isArray(classes.data) && classes.data.length > 0 ? pass("classes") : fail("classes", JSON.stringify(classes.data));

const basic = await request("/api/students/basic", {}, cookie);
basic.status === 200 && Array.isArray(basic.data.rows) ? pass("print basic list") : fail("print basic list", JSON.stringify(basic.data));

const promote = await request("/api/students/promote", {}, cookie);
promote.status === 200 && Array.isArray(promote.data.rows) ? pass("promote list") : fail("promote list", JSON.stringify(promote.data));

const familyRecords = await request("/api/families/records?view=all", {}, cookie);
familyRecords.status === 200 && Array.isArray(familyRecords.data.rows) ? pass("family records") : fail("family records", JSON.stringify(familyRecords.data));
const familyActive = await request("/api/families/records?view=active", {}, cookie);
familyActive.status === 200 ? pass("active families") : fail("active families", JSON.stringify(familyActive.data));
const familyInactive = await request("/api/families/records?view=inactive", {}, cookie);
familyInactive.status === 200 ? pass("inactive families") : fail("inactive families", JSON.stringify(familyInactive.data));

const student = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "asha1", password: "asha1" }),
});
student.status === 200 || student.status === 201 ? pass("student portal login") : fail("student portal login", JSON.stringify(student.data));

const employee = await request("/api/auth/login", {
  method: "POST",
  body: JSON.stringify({ email: "raju1", password: "raju1" }),
});
employee.status === 200 || employee.status === 201 ? pass("employee portal login") : fail("employee portal login", JSON.stringify(employee.data));

if (process.exitCode) {
  console.error("Smoke failed");
  process.exit(1);
}
console.log("Smoke passed");
