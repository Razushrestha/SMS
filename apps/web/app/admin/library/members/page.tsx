"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Member = { id: string; name: string; kind: string };
type Person = { id: string; name: string };

export default function LibraryMembersPage() {
  const [rows, setRows] = useState<Member[]>([]);
  const [students, setStudents] = useState<Person[]>([]);
  const [staff, setStaff] = useState<Person[]>([]);
  const [studentId, setStudentId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [members, people, employees] = await Promise.all([
      api<Member[]>("/library/members"),
      api<Person[]>("/students"),
      api<Person[]>("/employees"),
    ]);
    setRows(members);
    setStudents(people);
    setStaff(employees);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/library/members", { method: "POST", body: JSON.stringify({ studentId: studentId || null, employeeId: employeeId || null }) });
      setStudentId("");
      setEmployeeId("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the member.");
    }
  }

  return (
    <StudentChrome topic="Library" title="Add Member" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Add Member</h2>
          <label>
            <span className="vb-label">Student</span>
            <select className={control} value={studentId} onChange={(event) => { setStudentId(event.target.value); setEmployeeId(""); }}>
              <option value="">Select student</option>
              {students.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Staff</span>
            <select className={control} value={employeeId} onChange={(event) => { setEmployeeId(event.target.value); setStudentId(""); }}>
              <option value="">Select staff</option>
              {staff.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <button className="esk-btn-primary vb-save" type="submit">
            Save
          </button>
        </form>
        <div className="aq-card">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={2}>No Data Available in Table</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.kind}</td>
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
