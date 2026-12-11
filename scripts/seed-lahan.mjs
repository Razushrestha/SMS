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

  let employee = await client.query(
    "select id from employees where tenant_id = $1 and lower(portal_username) = $2 limit 1",
    [tenantId, EMPLOYEE_USER],
  );
  if (!employee.rows[0]) {
    employee = await client.query(
      `insert into employees (tenant_id, name, phone, joining_date, staff_role, monthly_salary, portal_username, portal_password_hash, status)
       values ($1, $2, $3, current_date, 'teacher', 25000, $4, $5, 'active')
       returning id`,
      [tenantId, "Raju Teacher", "9810000100", EMPLOYEE_USER, hashPassword("raju1")],
    );
  } else {
    await client.query("update employees set portal_password_hash = $1, status = 'active' where id = $2", [
      hashPassword("raju1"),
      employee.rows[0].id,
    ]);
  }
  const teacherId = employee.rows[0].id;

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
