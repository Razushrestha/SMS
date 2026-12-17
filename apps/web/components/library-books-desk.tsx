"use client";

import { FormEvent, useEffect, useState } from "react";
import { control } from "@/components/auth-card";
import { StudentChrome } from "@/components/student-chrome";
import { api } from "@/lib/api";

type Book = { id: string; title: string; author: string | null; copies: number; categoryId: string | null; categoryName: string | null; subjectId: string | null; subjectName: string | null };
type Option = { id: string; name: string };

export function LibraryBooksDesk({ showForm, title }: { showForm: boolean; title: string }) {
  const [rows, setRows] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<Option[]>([]);
  const [titleValue, setTitleValue] = useState("");
  const [author, setAuthor] = useState("");
  const [copies, setCopies] = useState("1");
  const [categoryId, setCategoryId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const [books, cats, subs] = await Promise.all([
      api<Book[]>("/library/books"),
      api<Option[]>("/library/categories"),
      api<Option[]>("/subject-catalog"),
    ]);
    setRows(books);
    setCategories(cats);
    setSubjects(subs);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  async function onSave(event: FormEvent) {
    event.preventDefault();
    try {
      await api("/library/books", {
        method: "POST",
        body: JSON.stringify({ title: titleValue, author, copies, categoryId, subjectId }),
      });
      setTitleValue("");
      setAuthor("");
      setCopies("1");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the book.");
    }
  }

  return (
    <StudentChrome topic="Library" title={title} error={error}>
      <div className={showForm ? "vb-layout" : undefined}>
        {showForm ? (
          <form className="aq-card vb-form ls-side" onSubmit={(event) => void onSave(event)}>
            <h2>Add Book</h2>
            <label>
              <span className="vb-label">Title</span>
              <input className={control} value={titleValue} onChange={(event) => setTitleValue(event.target.value)} required />
            </label>
            <label>
              <span className="vb-label">Author</span>
              <input className={control} value={author} onChange={(event) => setAuthor(event.target.value)} />
            </label>
            <label>
              <span className="vb-label">Category</span>
              <select className={control} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">Select</option>
                {categories.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="vb-label">Subject</span>
              <select className={control} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
                <option value="">Select</option>
                {subjects.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="vb-label">Copies</span>
              <input className={control} type="number" min={1} value={copies} onChange={(event) => setCopies(event.target.value)} />
            </label>
            <button className="esk-btn-primary vb-save" type="submit">
              Save
            </button>
          </form>
        ) : null}
        <div className="aq-card">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Author</th>
                <th>Category</th>
                <th>Subject</th>
                <th>Copies</th>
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
                    <td>{row.title}</td>
                    <td>{row.author || "—"}</td>
                    <td>{row.categoryName || "—"}</td>
                    <td>{row.subjectName || "—"}</td>
                    <td>{row.copies}</td>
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
