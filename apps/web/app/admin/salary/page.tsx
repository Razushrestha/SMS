"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { PAYROLL_MONTHS, payrollMonthLabel, payrollMonthValue, payrollYearValue, payrollYears } from "@/lib/payroll";
import { roleLabel, staffRoles } from "@/lib/school";

type PayrollRow = {
  id: string;
  staffCode: string;
  name: string;
  staffRole: string;
  department: string;
  basicSalary: string;
  paymentId: string | null;
  bonus: string;
  deduction: string;
  net: string;
  paidOn: string | null;
  generated: boolean;
};
type PayrollSheet = { month: string; staffRole: string; rows: PayrollRow[] };

export default function SalaryPage() {
  const years = payrollYears();
  const [staffRole, setStaffRole] = useState("");
  const [month, setMonth] = useState(payrollMonthValue());
  const [year, setYear] = useState(payrollYearValue());
  const [sheet, setSheet] = useState<PayrollSheet | null>(null);
  const [editing, setEditing] = useState<PayrollRow | null>(null);
  const [paidOn, setPaidOn] = useState(today());
  const [basicSalary, setBasicSalary] = useState("");
  const [bonus, setBonus] = useState("0");
  const [deduction, setDeduction] = useState("0");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  async function load(role = staffRole, period = `${year}-${month}`) {
    setSheet(await api<PayrollSheet>(`/salary/payroll?staffRole=${encodeURIComponent(role)}&month=${period}`));
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!staffRole) {
      setError("Role is required.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    setEditing(null);
    setMenuId(null);
    try {
      await load(staffRole, `${year}-${month}`);
    } catch (err) {
      setSheet(null);
      setError(err instanceof Error ? err.message : "Could not load payroll.");
    } finally {
      setBusy(false);
    }
  }

  function beginGenerate(row: PayrollRow) {
    setEditing(row);
    setPaidOn(today());
    setBasicSalary(row.basicSalary);
    setBonus("0");
    setDeduction("0");
    setMenuId(null);
    setError("");
  }

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (!sheet || !editing) return;
    setSaving(true);
    setError("");
    setNote("");
    try {
      await api("/salary", {
        method: "POST",
        body: JSON.stringify({
          employeeId: editing.id,
          month: sheet.month,
          date: paidOn,
          fixedSalary: basicSalary,
          bonus,
          deduction,
        }),
      });
      setNote(`Payroll generated for ${editing.name}.`);
      setEditing(null);
      await load(sheet.staffRole, sheet.month);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate payroll.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(row: PayrollRow) {
    if (!row.paymentId || !confirm("Are you sure to Delete?")) return;
    setMenuId(null);
    setError("");
    setNote("");
    try {
      await api(`/salary/${row.paymentId}`, { method: "DELETE" });
      setNote(`Payroll for ${row.name} was removed.`);
      if (sheet) await load(sheet.staffRole, sheet.month);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete payroll.");
    }
  }

  return (
    <section className="ms-page att-page satt-page payg-page">
      <div className="aq-top print:hidden">
        <h1>Generate Payroll</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Human Resource</span>
          <span>|</span>
          <strong>Generate Payroll</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <form className="sa-card ms-criteria hw-criteria satt-criteria print:hidden" onSubmit={(event) => void search(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="satt-filters payg-filters">
          <label className="sa-field">
            <span className="sr-only">
              Role <i>*</i>
            </span>
            <select
              value={staffRole}
              onChange={(event) => {
                setStaffRole(event.target.value);
                setSheet(null);
                setEditing(null);
              }}
              required
            >
              <option value="">Role *</option>
              {staffRoles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">Month</span>
            <select value={month} onChange={(event) => setMonth(event.target.value)}>
              {PAYROLL_MONTHS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sr-only">Year</span>
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {editing ? (
        <form className="sa-card payg-form print:hidden" onSubmit={(event) => void generate(event)}>
          <div className="sa-toolbar">
            <h2>Generate Payroll · {editing.name}</h2>
          </div>
          <div className="satt-filters payg-filters">
            <label className="sa-field">
              <span>
                Payment Date <i>*</i>
              </span>
              <input type="date" value={paidOn} onChange={(event) => setPaidOn(event.target.value)} required />
            </label>
            <label className="sa-field">
              <span>
                Basic Salary <i>*</i>
              </span>
              <input value={basicSalary} onChange={(event) => setBasicSalary(event.target.value)} inputMode="decimal" required />
            </label>
            <label className="sa-field">
              <span>Bonus</span>
              <input value={bonus} onChange={(event) => setBonus(event.target.value)} inputMode="decimal" />
            </label>
            <label className="sa-field">
              <span>Deduction</span>
              <input value={deduction} onChange={(event) => setDeduction(event.target.value)} inputMode="decimal" />
            </label>
          </div>
          <div className="ms-search">
            <button className="sa-save" type="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button className="sa-save" type="submit" disabled={saving}>
              <i className="fa-solid fa-check" /> {saving ? "Saving…" : "Generate Payroll"}
            </button>
          </div>
        </form>
      ) : null}

      {sheet ? (
        <div className="vb-list aq-card sec-list sm-list ms-list">
          <div className="sm-list-head print:hidden">
            <h2>
              Payroll List
              <span>
                | {roleLabel(sheet.staffRole)} · {payrollMonthLabel(sheet.month)}
              </span>
            </h2>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>Staff No</th>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Basic Salary</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {sheet.rows.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No Data Available In Table</td>
                  </tr>
                ) : (
                  sheet.rows.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.staffCode}</td>
                      <td>{row.name}</td>
                      <td>{roleLabel(row.staffRole)}</td>
                      <td>{row.department}</td>
                      <td>{row.generated ? row.net : row.basicSalary}</td>
                      <td>{row.generated ? "Generated" : "Not Generated"}</td>
                      <td>
                        {row.generated ? (
                          <div className="sec-pick">
                            <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                              SELECT <i className="fa-solid fa-chevron-down" />
                            </button>
                            {menuId === row.id ? (
                              <div className="sec-menu">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuId(null);
                                    setNote(
                                      `${row.name}: ${payrollMonthLabel(sheet.month)} · Net ${row.net} · Paid ${row.paidOn ?? ""}`.trim(),
                                    );
                                  }}
                                >
                                  View
                                </button>
                                <button type="button" onClick={() => void remove(row)}>
                                  Delete
                                </button>
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <button className="cl-select" type="button" onClick={() => beginGenerate(row)}>
                            GENERATE
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
