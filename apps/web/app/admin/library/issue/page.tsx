"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";
import { today } from "@/lib/dates";

type Book = { id: string; title: string };
type Member = { id: string; name: string };
type Issue = { id: string; bookTitle: string; memberName: string; issuedOn: string; dueOn: string | null; returnedOn: string | null };

export default function IssueReturnPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [rows, setRows] = useState<Issue[]>([]);
  const [bookId, setBookId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [issuedOn, setIssuedOn] = useState(today());
  const [dueOn, setDueOn] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [bookRows, memberRows, open] = await Promise.all([
      api<Book[]>("/library/books"),
      api<Member[]>("/library/members"),
      api<Issue[]>("/library/issues?open=1"),
    ]);
    setBooks(bookRows);
    setMembers(memberRows);
    setRows(open);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/library/issues", { method: "POST", body: JSON.stringify({ bookId, memberId, issuedOn, dueOn }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not issue the book.");
    }
  }

  return (
    <StudentChrome topic="Library" title="Issue/Return Book" error={error}>
      <div className="vb-layout">
        <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
          <h2>Issue Book</h2>
          <label>
            <span className="vb-label">Book</span>
            <select className={control} value={bookId} onChange={(event) => setBookId(event.target.value)} required>
              <option value="">Select book</option>
              {books.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Member</span>
            <select className={control} value={memberId} onChange={(event) => setMemberId(event.target.value)} required>
              <option value="">Select member</option>
              {members.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="vb-label">Issue Date</span>
            <input className={control} type="date" value={issuedOn} onChange={(event) => setIssuedOn(event.target.value)} />
          </label>
          <label>
            <span className="vb-label">Due Date</span>
            <input className={control} type="date" value={dueOn} onChange={(event) => setDueOn(event.target.value)} />
          </label>
          <button className="esk-btn-primary vb-save" type="submit">
            Issue
          </button>
        </form>
        <div className="aq-card">
          <h2>Out now</h2>
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Book</th>
                <th>Member</th>
                <th>Issued</th>
                <th>Action</th>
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
                    <td>{row.bookTitle}</td>
                    <td>{row.memberName}</td>
                    <td>{row.issuedOn}</td>
                    <td>
                      <button
                        className="esk-btn-ghost"
                        type="button"
                        onClick={() =>
                          void api(`/library/issues/${row.id}/return`, { method: "PATCH" })
                            .then(load)
                            .catch((err: Error) => setError(err.message))
                        }
                      >
                        Return
                      </button>
                    </td>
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
