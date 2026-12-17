"use client";

import { useEffect, useState } from "react";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Option = { id: string; name: string };

export default function LibrarySubjectsPage() {
  const [rows, setRows] = useState<Option[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Option[]>("/subject-catalog")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <StudentChrome topic="Library" title="Subject" error={error}>
      <div className="aq-card">
        <p className="mb-3 text-sm text-[var(--esk-muted)]">Library books can be tagged with these school subjects.</p>
        <table className="esk-table aq-table vb-table">
          <thead>
            <tr>
              <th>SL</th>
              <th>Subject</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={2}>No Data Available in Table</td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.id}>
                  <td>{index + 1}</td>
                  <td>{row.name}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </StudentChrome>
  );
}
