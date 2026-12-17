"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { control } from "@/components/auth-card";
import { api } from "@/lib/api";
import { isSchoolTitle, SCHOOL_TITLE_ERROR } from "@/lib/school-title";

type Room = { id: string; name: string; capacity: number };
type SortKey = "name" | "capacity";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 10;
const MAX_CLASSROOM_CAPACITY = 200;
const emptyForm = { name: "", capacity: "" };

export default function ClassRoomPage() {
  const [rows, setRows] = useState<Room[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<Room | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setRows(await api<Room[]>("/timetable/rooms"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter(
          (row) =>
            row.name.toLowerCase().includes(needle) || String(row.capacity).includes(needle),
        )
      : rows.slice();
    list.sort((left, right) => {
      const delta =
        sortKey === "capacity"
          ? left.capacity - right.capacity
          : left.name.localeCompare(right.name, undefined, { numeric: true });
      return delta * (sortDir === "asc" ? 1 : -1);
    });
    return list;
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function onSave(event?: FormEvent) {
    event?.preventDefault();
    if (!isSchoolTitle(form.name)) {
      setError(SCHOOL_TITLE_ERROR);
      return;
    }
    if (form.capacity.trim() === "" || !Number.isInteger(Number(form.capacity)) || Number(form.capacity) < 0) {
      setError("Capacity is required.");
      return;
    }
    if (Number(form.capacity) > MAX_CLASSROOM_CAPACITY) {
      setError("Capacity is too high");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = JSON.stringify({ name: form.name.trim(), capacity: Number(form.capacity), roomType: "classroom" });
      if (editing) await api(`/timetable/rooms/${editing.id}`, { method: "PATCH", body });
      else await api("/timetable/rooms", { method: "POST", body });
      await load();
      resetForm();
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the class room.");
    } finally {
      setBusy(false);
    }
  }

  function editItem(row: Room) {
    setEditing(row);
    setForm({ name: row.name, capacity: String(row.capacity) });
    setMenuId(null);
  }

  async function deleteItem(row: Room) {
    setMenuId(null);
    if (!confirm(`Delete class room ${row.name}?`)) return;
    setError("");
    try {
      await api(`/timetable/rooms/${row.id}`, { method: "DELETE" });
      await load();
      if (editing?.id === row.id) resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the class room.");
    }
  }

  function exportRows(kind: "copy" | "excel" | "csv") {
    const lines = [["Room No", "Capacity"], ...filtered.map((row) => [row.name, String(row.capacity)])];
    if (kind === "copy") {
      void navigator.clipboard.writeText(lines.map((line) => line.join("\t")).join("\n"));
      return;
    }
    const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
    link.download = `class-rooms.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  return (
    <section className="vb-page sec-page cr-page">
      <div className="aq-top">
        <h1>Class Room</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Academics</span>
          <span>|</span>
          <strong>Class Room</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-layout">
        <form className="vb-form aq-card" noValidate onSubmit={(event) => void onSave(event)}>
          <h2>{editing ? "Edit Class Room" : "Add Class Room"}</h2>
          <label>
            <span className="vb-label">
              Room No <i>*</i>
            </span>
            <input
              className={control}
              value={form.name}
              onChange={(event) => {
                const next = event.target.value;
                setForm((current) => ({ ...current, name: next }));
                if (next.trim() && !isSchoolTitle(next)) setError(SCHOOL_TITLE_ERROR);
                else if (error === SCHOOL_TITLE_ERROR) setError("");
              }}
              required
            />
          </label>
          <label>
            <span className="vb-label">
              Capacity <i>*</i>
            </span>
            <input
              className={control}
              type="number"
              min={0}
              max={MAX_CLASSROOM_CAPACITY}
              step={1}
              inputMode="numeric"
              value={form.capacity}
              onChange={(event) => {
                const next = event.target.value;
                setForm((current) => ({ ...current, capacity: next }));
                if (next.trim() && Number(next) > MAX_CLASSROOM_CAPACITY) setError("Capacity is too high");
                else if (error === "Capacity is too high") setError("");
              }}
              required
            />
          </label>
          <button className="esk-btn-primary vb-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-check" /> {busy ? "Saving…" : editing ? "Update Class Room" : "Save Class Room"}
          </button>
        </form>

        <div className="vb-list aq-card sec-list">
          <div className="vb-list-head">
            <h2>Class Room List</h2>
            <label className="aq-quick">
              <i className="fa-solid fa-magnifying-glass" />
              <input
                value={quick}
                onChange={(event) => {
                  setQuick(event.target.value);
                  setPage(1);
                }}
                placeholder="SEARCH"
              />
            </label>
            <div className="vb-exports">
              <button type="button" title="Copy" onClick={() => exportRows("copy")}>
                <i className="fa-light fa-copy" />
              </button>
              <button type="button" title="Excel" onClick={() => exportRows("excel")}>
                <i className="fa-light fa-file-excel" />
              </button>
              <button type="button" title="CSV" onClick={() => exportRows("csv")}>
                <i className="fa-light fa-file-csv" />
              </button>
              <button type="button" title="PDF" onClick={() => window.print()}>
                <i className="fa-light fa-file-pdf" />
              </button>
              <button type="button" title="Print" onClick={() => window.print()}>
                <i className="fa-light fa-print" />
              </button>
            </div>
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("name")}>
                      <i className={`fa-solid fa-sort-${sortKey === "name" && sortDir === "desc" ? "up" : "down"}`} /> Room No
                    </button>
                  </th>
                  <th>
                    <button className="sec-sort" type="button" onClick={() => toggleSort("capacity")}>
                      <i className={`fa-solid fa-sort-${sortKey === "capacity" && sortDir === "desc" ? "up" : "down"}`} /> Capacity
                    </button>
                  </th>
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> Action
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={3}>No Data Available in Table</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.capacity}</td>
                      <td>
                        <div className="sec-pick">
                          <button
                            className="cl-select"
                            type="button"
                            onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}
                          >
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => editItem(row)}>
                                Edit
                              </button>
                              <button type="button" onClick={() => void deleteItem(row)}>
                                Delete
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="aq-pager">
            <span>
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of{" "}
              {filtered.length} entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              <strong>{Math.min(page, pages)}</strong>
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
          <button className="os-fab" type="button" onClick={() => void onSave()} disabled={busy} title="Save">
            <i className="fa-solid fa-floppy-disk" />
          </button>
        </div>
      </div>
    </section>
  );
}
