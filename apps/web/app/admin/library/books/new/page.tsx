"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { api } from "@/lib/api";
import {
  emptyLibraryBookForm,
  formFromLibraryBook,
  libraryBookPayload,
  type LibraryBookForm,
  type LibraryBookOption,
  type LibraryBookRow,
} from "@/lib/library-books";

export default function AddBookPage() {
  const router = useRouter();
  const search = useSearchParams();
  const editingId = search.get("id");
  const [form, setForm] = useState<LibraryBookForm>(emptyLibraryBookForm);
  const [categories, setCategories] = useState<LibraryBookOption[]>([]);
  const [subjects, setSubjects] = useState<LibraryBookOption[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api<LibraryBookOption[]>("/library/categories"), api<LibraryBookOption[]>("/subject-catalog")])
      .then(([cats, subs]) => {
        setCategories(cats);
        setSubjects(subs);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!editingId) {
      setForm(emptyLibraryBookForm());
      return;
    }
    api<LibraryBookRow[]>("/library/books")
      .then((books) => {
        const row = books.find((item) => item.id === editingId);
        if (row) setForm(formFromLibraryBook(row));
        else setError("That book was not found.");
      })
      .catch((err: Error) => setError(err.message));
  }, [editingId]);

  function pick<K extends keyof LibraryBookForm>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!form.categoryId) {
      setError("Book category is required.");
      return;
    }
    if (!form.subjectId) {
      setError("Subject is required.");
      return;
    }
    setBusy(true);
    try {
      const body = JSON.stringify(libraryBookPayload(form));
      if (editingId) {
        await api(`/library/books/${editingId}`, { method: "PATCH", body });
        router.push("/admin/library/books");
        return;
      }
      await api("/library/books", { method: "POST", body });
      setForm(emptyLibraryBookForm());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the book.");
    } finally {
      setBusy(false);
    }
  }

  const heading = editingId ? "Edit Book" : "Add Book";

  return (
    <section className="vb-page sec-page lb-page">
      <div className="aq-top">
        <h1>{heading}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>{heading}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <form className="sa-card lb-form" onSubmit={(event) => void onSave(event)}>
        <div className="sa-toolbar">
          <h2>{heading}</h2>
        </div>
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
        <div className="lb-fields">
          <label className="sa-field">
            <span>
              Book Title <i>*</i>
            </span>
            <input value={form.title} onChange={(event) => pick("title", event.target.value)} required />
          </label>
          <label className="sa-field">
            <span>
              Book Categories <i>*</i>
            </span>
            <SearchSelect
              value={form.categoryId}
              onChange={(value) => pick("categoryId", value)}
              options={categories.map((row) => ({ value: row.id, label: row.name }))}
              placeholder="Select Book Category"
              heading="Select Book Category"
            />
          </label>
          <label className="sa-field">
            <span>
              Subject <i>*</i>
            </span>
            <SearchSelect
              value={form.subjectId}
              onChange={(value) => pick("subjectId", value)}
              options={subjects.map((row) => ({ value: row.id, label: row.name }))}
              placeholder="Select Subjects"
              heading="Select Subject"
            />
          </label>
          <label className="sa-field">
            <span>Book No</span>
            <input value={form.bookNo} onChange={(event) => pick("bookNo", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>ISBN No</span>
            <input value={form.isbn} onChange={(event) => pick("isbn", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Publisher Name</span>
            <input value={form.publisher} onChange={(event) => pick("publisher", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Author Name</span>
            <input value={form.author} onChange={(event) => pick("author", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Rack Number</span>
            <input value={form.rackNumber} onChange={(event) => pick("rackNumber", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Quantity</span>
            <input type="number" min={1} step={1} value={form.quantity} onChange={(event) => pick("quantity", event.target.value)} />
          </label>
          <label className="sa-field">
            <span>Book Price</span>
            <input type="number" min={0} step="0.01" value={form.price} onChange={(event) => pick("price", event.target.value)} />
          </label>
          <label className="sa-field lb-desc">
            <span>Description</span>
            <textarea rows={5} value={form.description} onChange={(event) => pick("description", event.target.value)} />
          </label>
        </div>
        <div className="lb-save">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editingId ? "Update Book" : "Save Book"}
          </button>
        </div>
      </form>
    </section>
  );
}
