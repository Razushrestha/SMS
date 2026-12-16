import { config } from "dotenv";
import { resolve } from "path";
import { randomBytes, scryptSync } from "crypto";
import pg from "pg";

config({ path: resolve(process.cwd(), ".env") });

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

const local = /localhost|127\.0\.0\.1/.test(url);
const client = new pg.Client({
  connectionString: url,
  ssl: local ? false : { rejectUnauthorized: false },
});

const ADMIN_EMAIL = "admin@lahanacademy.test";
const ADMIN_PASS = "demo-pass-1";
const EMPLOYEE_USER = "raju1";
const STUDENT_USER = "asha1";

await client.connect();
await client.query("begin");
try {
  let tenantId;
  const existing = await client.query("select tenant_id from users where email = $1 limit 1", [ADMIN_EMAIL]);
  if (existing.rows[0]) {
    tenantId = existing.rows[0].tenant_id;
    await client.query("update users set password_hash = $1, role = 'admin', email_verified = true where email = $2", [
      hashPassword(ADMIN_PASS),
      ADMIN_EMAIL,
    ]);
  } else {
    const tenant = await client.query("insert into tenants default values returning id");
    tenantId = tenant.rows[0].id;
    await client.query(
      `insert into institutes (tenant_id, name, target_line, phone, address, country, email, timezone, currency, currency_symbol)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        tenantId,
        "Lahan Academy",
        "Learn with NEPATRONIX",
        "9810000000",
        "Lahan, Siraha",
        "Nepal",
        ADMIN_EMAIL,
        "Asia/Kathmandu",
        "NPR",
        "Rs",
      ],
    );
    await client.query(
      `insert into tenant_plans (tenant_id, plan_name, status, expires_on)
       values ($1, 'Core', 'trial', (current_date + interval '30 days')::date)
       on conflict (tenant_id) do nothing`,
      [tenantId],
    );
    await client.query(
      `insert into users (tenant_id, name, email, password_hash, role, email_verified)
       values ($1, $2, $3, $4, 'admin', true)`,
      [tenantId, "Lahan Admin", ADMIN_EMAIL, hashPassword(ADMIN_PASS)],
    );
  }

  await client.query(
    `insert into tenant_plans (tenant_id, plan_name, status, expires_on)
     values ($1, 'Core', 'trial', (current_date + interval '30 days')::date)
     on conflict (tenant_id) do update set status = 'trial', expires_on = excluded.expires_on`,
    [tenantId],
  );

  async function nextStaffCode() {
    const codes = await client.query("select staff_code from employees where tenant_id = $1", [tenantId]);
    let max = 0;
    for (const row of codes.rows) {
      const match = /^EMP-(\d+)$/i.exec(row.staff_code ?? "");
      if (match) max = Math.max(max, Number(match[1]));
    }
    return `EMP-${String(max + 1).padStart(4, "0")}`;
  }

  async function ensureEmployee({ name, role, phone, username, password, code }) {
    const userMatch = await client.query(
      "select id from employees where tenant_id = $1 and lower(coalesce(portal_username, '')) = $2 limit 1",
      [tenantId, username.toLowerCase()],
    );
    let row = userMatch.rows[0];
    if (!row) {
      const nameMatch = await client.query(
        "select id from employees where tenant_id = $1 and lower(name) = $2 and (portal_username is null or portal_username = '') limit 1",
        [tenantId, name.toLowerCase()],
      );
      row = nameMatch.rows[0];
    }
    if (!row && code) {
      const codeMatch = await client.query(
        "select id from employees where tenant_id = $1 and staff_code = $2 and (portal_username is null or portal_username = '') limit 1",
        [tenantId, code],
      );
      row = codeMatch.rows[0];
    }
    if (row) {
      await client.query(
        `update employees set name = $1, staff_role = $2, phone = $3, portal_username = $4, portal_password_hash = $5, status = 'active'
         where id = $6`,
        [name, role, phone, username, hashPassword(password), row.id],
      );
      return row.id;
    }
    const taken = code
      ? await client.query("select 1 from employees where tenant_id = $1 and staff_code = $2", [tenantId, code])
      : { rows: [] };
    const staffCode = code && taken.rows.length === 0 ? code : await nextStaffCode();
    const created = await client.query(
      `insert into employees (tenant_id, staff_code, name, phone, joining_date, staff_role, monthly_salary, portal_username, portal_password_hash, status)
       values ($1, $2, $3, $4, current_date, $5, 25000, $6, $7, 'active')
       returning id`,
      [tenantId, staffCode, name, phone, role, username, hashPassword(password)],
    );
    return created.rows[0].id;
  }

  await ensureEmployee({
    name: "raju shrestha",
    role: "principal",
    phone: "9810000100",
    username: EMPLOYEE_USER,
    password: "raju1",
    code: "EMP-0001",
  });
  const teacherId = await ensureEmployee({
    name: "Rama",
    role: "teacher",
    phone: "9810000101",
    username: "rama1",
    password: "rama1",
    code: "EMP-0002",
  });
  await ensureEmployee({
    name: "Binod Rai",
    role: "teacher",
    phone: "9810000102",
    username: "binod1",
    password: "binod1",
  });

  async function ensureClass(name) {
    const found = await client.query("select id from classes where tenant_id = $1 and name = $2 limit 1", [tenantId, name]);
    if (found.rows[0]) return found.rows[0].id;
    const created = await client.query(
      `insert into classes (tenant_id, name, monthly_fee, teacher_id) values ($1, $2, 1500, $3) returning id`,
      [tenantId, name, teacherId],
    );
    return created.rows[0].id;
  }
  const grade1 = await ensureClass("Grade 1");
  await ensureClass("Grade 2");

  async function ensureStudent(reg, name, username, password) {
    const found = await client.query(
      "select id from students where tenant_id = $1 and (registration_no = $2 or lower(portal_username) = $3) limit 1",
      [tenantId, reg, username],
    );
    if (found.rows[0]) {
      await client.query(
        "update students set portal_username = $1, portal_password_hash = $2, portal_password_set_at = now(), status = 'active', class_id = $3 where id = $4",
        [username, hashPassword(password), grade1, found.rows[0].id],
      );
      return;
    }
    await client.query(
      `insert into students (
         tenant_id, registration_no, name, admission_date, class_id, status, portal_username, portal_password_hash, portal_password_set_at, father_name, sms_phone
       ) values ($1, $2, $3, current_date, $4, 'active', $5, $6, now(), $7, $8)`,
      [tenantId, reg, name, grade1, username, hashPassword(password), "Ram Father", "9810000001"],
    );
  }

  await ensureStudent("001", "Asha Student", STUDENT_USER, "asha1");
  await ensureStudent("002", "ronisha", "ronisha1", "ronisha1");
  await ensureStudent("003", "ram shrestha", "ram1", "ram1");
  await ensureStudent("004", "akriti", "akriti1", "akriti1");

  await client.query("commit");
  console.log(
    JSON.stringify({
      ok: true,
      tenantId,
      admin: ADMIN_EMAIL,
      employee: EMPLOYEE_USER,
      student: STUDENT_USER,
    }),
  );
} catch (error) {
  await client.query("rollback");
  console.error(error);
  process.exit(1);
} finally {
  await client.end();
}
