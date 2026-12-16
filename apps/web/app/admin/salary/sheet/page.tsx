"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api, type Institute } from "@/lib/api";
import { roleLabel, staffRoles } from "@/lib/school";

type Row = { id: string; name: string; staffRole: string; fixedSalary: string; bonus: string; deduction: string; net: string; status: string };
type Sheet = { month: string; rows: Row[]; totals: { bonus: string; deduction: string; net: string } };
type Employee = { id: string; staffRole: string; designation?: string | null };

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

function currentMonth() {
  return String(new Date().getMonth() + 1).padStart(2, "0");
}

function currentYear() {
  return String(new Date().getFullYear());
}

function yearOptions() {
  const now = new Date().getFullYear();
  return Array.from({ length: now - 2018 }, (_, index) => {
    const year = String(now - index);
    return { value: year, label: year };
  });
}

export default function SalarySheetPage() {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [institute, setInstitute] = useState<Institute | null>(null);
  const [role, setRole] = useState("");
  const [month, setMonth] = useState(currentMonth);
  const [year, setYear] = useState(currentYear);
  const [roleOptions, setRoleOptions] = useState(staffRoles);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const years = useMemo(yearOptions, []);

  useEffect(() => {
    Promise.all([api<{ institute: Institute }>("/institute"), api<Employee[]>("/employees")])
      .then(([profile, people]) => {
        setInstitute(profile.institute);
        const seen = new Map(staffRoles.map((item) => [item.value, item]));
        for (const person of people) {
          if (seen.has(person.staffRole)) continue;
          seen.set(person.staffRole, { value: person.staffRole, label: person.designation || roleLabel(person.staffRole) });
        }
        setRoleOptions([...seen.values()].sort((a, b) => a.label.localeCompare(b.label)));
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!month || !year) {
      setError("Month and year are required.");
      return;
    }
    setBusy(true);
    try {
      const data = await api<Sheet>(`/salary/sheet?month=${year}-${month}`);
      const rows = role ? data.rows.filter((row) => row.staffRole === role) : data.rows;
      const sum = (key: "bonus" | "deduction" | "net") =>
        rows.reduce((total, row) => total + Number(row[key] || 0), 0).toFixed(2);
      setSheet({
        month: data.month,
        rows,
        totals: { bonus: sum("bonus"), deduction: sum("deduction"), net: sum("net") },
      });
    } catch (err) {
      setSheet(null);
      setError(err instanceof Error ? err.message : "Could not open the salary sheet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="vb-page gid-page pay-page">
      <div className="aq-top print:hidden">
        <h1>Payroll Bulk Print</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Bulk Print</span>
          <span>|</span>
          <strong>Payroll Bulk Print</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <form className="aq-card gc-card os-card gid-card print:hidden" onSubmit={onSearch}>
        <h2>Select Criteria</h2>
        <div className="gc-grid pay-grid">
          <SearchSelect value={role} onChange={setRole} options={roleOptions} placeholder="Role" heading="Select Role" />
          <SearchSelect value={month} onChange={setMonth} options={MONTHS} placeholder="Select Month" heading="Select Month" />
          <SearchSelect value={year} onChange={setYear} options={years} placeholder="Select Year" heading="Select Year" />
        </div>
        <button className="esk-btn-primary gc-search" type="submit" disabled={busy}>
          <i className="fa-solid fa-magnifying-glass" /> Search
        </button>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
      </form>

      {sheet ? (
        <div className="aq-card gc-results gid-results">
          <div className="gc-print-bar print:hidden">
            <h2>Salary Sheet</h2>
            <button className="esk-btn-primary" type="button" onClick={() => window.print()} disabled={!sheet.rows.length}>
              <i className="fa-light fa-print" /> Print
            </button>
          </div>
          {sheet.rows.length === 0 ? (
            <p className="sm-empty-msg">No Data Available In Table</p>
          ) : (
            <article className="esk-report-doc">
              <header className="esk-letter-head">
                {institute?.logoUrl ? <img alt="" src={institute.logoUrl} /> : <i className="fa-light fa-table text-2xl text-[var(--esk-purple)]" />}
                <div>
                  <h2>Salary sheet</h2>
                  <p>
                    {institute?.name ?? "School"} · {sheet.month}
                  </p>
                </div>
              </header>
              <table className="esk-receipt-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Fixed</th>
                    <th>Bonus</th>
                    <th>Deduction</th>
                    <th>Net</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>{roleLabel(row.staffRole)}</td>
                      <td>{row.fixedSalary}</td>
                      <td>{row.bonus}</td>
                      <td>{row.deduction}</td>
                      <td>{row.net}</td>
                      <td>{row.status}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td colSpan={3}>Total</td>
                    <td>{sheet.totals.bonus}</td>
                    <td>{sheet.totals.deduction}</td>
                    <td>{sheet.totals.net}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </article>
          )}
        </div>
      ) : null}
    </section>
  );
}
