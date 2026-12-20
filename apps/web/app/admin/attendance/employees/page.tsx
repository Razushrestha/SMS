"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";
import { roleLabel, staffRoles } from "@/lib/school";
import { materialPrettyDate } from "@/lib/study-materials";

type Status = "present" | "leave" | "absent";
type SheetRow = {
  personId: string;
  staffCode: string;
  name: string;
  staffRole: string;
  status: Status;
  note: string;
  saved: boolean;
};
type Sheet = { date: string; staffRole: string; rows: SheetRow[] };

const choices: Array<{ value: Status; label: string }> = [
  { value: "present", label: "Present" },
  { value: "leave", label: "Leave" },
  { value: "absent", label: "Absent" },
];

export default function EmployeeAttendancePage() {
  const [staffRole, setStaffRole] = useState("");
  const [date, setDate] = useState(today());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  async function search(event: FormEvent) {
    event.preventDefault();
    if (!staffRole) {
      setError("Role is required.");
      return;
    }
    if (!date) {
      setError("Attendance date is required.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const query = new URLSearchParams({ date, staffRole });
      setSheet(await api<Sheet>(`/attendance/employees?${query.toString()}`));
    } catch (err) {
      setSheet(null);
      setError(err instanceof Error ? err.message : "Could not open the sheet");
    } finally {
      setBusy(false);
    }
  }

  function setStatus(personId: string, status: Status) {
    setSheet((current) =>
      current ? { ...current, rows: current.rows.map((row) => (row.personId === personId ? { ...row, status } : row)) } : current,
    );
  }

  function setNote(personId: string, note: string) {
    setSheet((current) =>
      current ? { ...current, rows: current.rows.map((row) => (row.personId === personId ? { ...row, note } : row)) } : current,
    );
  }

  async function save() {
    if (!sheet) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await api<{ message: string }>("/attendance/employees", {
        method: "POST",
        body: JSON.stringify({
          date: sheet.date,
          staffRole: sheet.staffRole,
          marks: sheet.rows.map((row) => ({ personId: row.personId, status: row.status, note: row.note })),
        }),
      });
      setMessage(result.message);
      setSheet({ ...sheet, rows: sheet.rows.map((row) => ({ ...row, saved: true })) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save attendance");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ms-page att-page satt-page">
      <div className="aq-top print:hidden">
        <h1>Staff Attendance</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Human Resource</span>
          <span>|</span>
          <strong>Staff Attendance</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {message ? <p className="sl-note print:hidden">{message}</p> : null}

      <form className="sa-card ms-criteria hw-criteria satt-criteria print:hidden" onSubmit={(event) => void search(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="sa-add" href="/admin/attendance/employees/import">
            <i className="fa-solid fa-plus" /> Import Attendance
          </Link>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="satt-filters">
          <label className="sa-field">
            <span>
              Role <i>*</i>
            </span>
            <select
              value={staffRole}
              onChange={(event) => {
                setStaffRole(event.target.value);
                setSheet(null);
              }}
              required
            >
              <option value="">Select Role *</option>
              {staffRoles.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span>
              Attendance Date <i>*</i>
            </span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {sheet ? (
        <article className="sa-card att-sheet">
          <div className="att-sheet-head">
            <h2>
              Staff Attendance
              <span>
                | Role : {roleLabel(sheet.staffRole)}
                {`, Date : ${materialPrettyDate(sheet.date)}`}
              </span>
            </h2>
          </div>
          {sheet.rows.length === 0 ? (
            <p className="sm-empty-msg att-empty">No Data Available In Table</p>
          ) : (
            <>
              <div className="esk-table-scroll">
                <table className="esk-table aq-table vb-table att-table">
                  <thead>
                    <tr>
                      <th>Staff No</th>
                      <th>Staff Name</th>
                      <th>Role</th>
                      <th>Attendance</th>
                      <th>Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sheet.rows.map((row) => (
                      <tr key={row.personId}>
                        <td>{row.staffCode}</td>
                        <td>
                          {row.name}
                          {row.saved ? null : <span className="ml-2 text-xs text-[var(--esk-muted)]">not saved</span>}
                        </td>
                        <td>{roleLabel(row.staffRole)}</td>
                        <td>
                          <div className="att-radios">
                            {choices.map((choice) => (
                              <label key={choice.value}>
                                <input
                                  type="radio"
                                  name={`att-${row.personId}`}
                                  checked={row.status === choice.value}
                                  onChange={() => setStatus(row.personId, choice.value)}
                                />
                                {choice.label}
                              </label>
                            ))}
                          </div>
                        </td>
                        <td>
                          <input
                            className="att-note"
                            value={row.note}
                            placeholder="ADD NOTE HERE"
                            onChange={(event) => setNote(row.personId, event.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="att-save">
                <button className="sa-save" type="button" disabled={saving} onClick={() => void save()}>
                  {saving ? "Saving…" : "Save Attendance"}
                </button>
              </div>
            </>
          )}
        </article>
      ) : null}
    </section>
  );
}
