"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";

type Incident = { id: string; name: string };
type Student = { id: string; name: string };
type Row = { id: string; incidentName: string; studentName: string; className: string | null; assignedOn: string; note: string | null };

export default function AssignIncidentPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [incidentId, setIncidentId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [assignedOn, setAssignedOn] = useState(today());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [types, people, assigned] = await Promise.all([
      api<Incident[]>("/behaviour/incidents"),
      api<Student[]>("/students"),
      api<Row[]>("/behaviour/assignments"),
    ]);
    setIncidents(types);
    setStudents(people);
    setRows(assigned);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      setRows(await api<Row[]>("/behaviour/assignments", { method: "POST", body: JSON.stringify({ incidentId, studentId, assignedOn, note }) }));
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the incident.");
    }
  }

  return (
    <StudentChrome topic="Behaviour Records" title="Assign Incident" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Assign</h2>
          <label>
            <span className="vb-label">Incident</span>
            <select className={control} value={incidentId} onChange={(event) => setIncidentId(event.target.value)} required>
              <option value="">Select incident</option>
              {incidents.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Student</span>
            <select className={control} value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
              <option value="">Select student</option>
              {students.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Date</span>
            <input className={control} type="date" value={assignedOn} onChange={(event) => setAssignedOn(event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Note</span>
            <textarea className={`${control} vb-textarea`} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <button className="esk-btn-primary vb-save" type="submit">
            Save
          </button>
        </form>
        <div className="aq-card">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Student</th>
                <th>Incident</th>
                <th>Class</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No Data Available in Table</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.assignedOn}</td>
                    <td>{row.studentName}</td>
                    <td>{row.incidentName}</td>
                    <td>{row.className || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </StudentChrome>
  );
}
