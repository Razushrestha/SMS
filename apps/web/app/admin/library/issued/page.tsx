"use client";

import { useEffect, useState } from "react";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Issue = { id: string; bookTitle: string; memberName: string; issuedOn: string; dueOn: string | null; returnedOn: string | null };

export default function IssuedBooksPage() {
  const [rows, setRows] = useState<Issue[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Issue[]>("/library/issues")
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <StudentChrome topic="Library" title="All Issued Book" error={error}>
      <div className="aq-card">
        <table className="esk-table aq-table vb-table">
          <thead>
            <tr>
              <th>Book</th>
              <th>Member</th>
              <th>Issued</th>
              <th>Due</th>
              <th>Returned</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5}>No Data Available in Table</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.bookTitle}</td>
                  <td>{row.memberName}</td>
                  <td>{row.issuedOn}</td>
                  <td>{row.dueOn || "—"}</td>
                  <td>{row.returnedOn || "Out"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </StudentChrome>
  );
}
