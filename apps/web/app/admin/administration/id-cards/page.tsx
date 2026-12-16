"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { emptyIdCard, IdCardPreview, type IdCardForm } from "./id-card-shared";

type Row = { id: string; title: string; role: string };
type SortKey = "title" | "role";

const PAGE_SIZE = 10;
const COLUMNS = [
  { id: "sl", label: "SL" },
  { id: "title", label: "Title", sort: "title" as SortKey },
  { id: "role", label: "Role", sort: "role" as SortKey },
  { id: "actions", label: "Action" },
];

export default function IdCardListPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [preview, setPreview] = useState<IdCardForm | null>(null);

  async function load() {
    setRows(await api<Row[]>("/office/id-cards"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle ? rows.filter((row) => `${row.title} ${row.role}`.toLowerCase().includes(needle)) : [...rows];
    list.sort((a, b) => {
      const cmp = String(a[sortKey]).localeCompare(String(b[sortKey]));
      return sortDir === "asc" ? cmp : -cmp;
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

  function exportRows(kind: "copy" | "csv" | "excel") {
    const headers = ["SL", "Title", "Role"];
    const lines = filtered.map((row, index) => [String(index + 1), row.title, row.role]);
    const text = [headers, ...lines].map((line) => line.join("\t")).join("\n");
    if (kind === "copy") {
      void navigator.clipboard.writeText(text);
      return;
    }
    const csv = [headers, ...lines].map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: kind === "excel" ? "application/vnd.ms-excel" : "text/csv" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `id-cards.${kind === "excel" ? "xls" : "csv"}`;
    link.click();
  }

  async function onAction(row: Row, action: string) {
    if (!action) return;
    setError("");
    try {
      if (action === "preview") {
        const card = await api<IdCardForm>(`/office/id-cards/${row.id}`);
        setPreview({ ...emptyIdCard, ...card });
      }
      if (action === "edit") window.location.href = `/admin/administration/id-cards/${row.id}`;
      if (action === "delete") {
        if (!confirm(`Delete ${row.title}?`)) return;
        await api(`/office/id-cards/${row.id}`, { method: "DELETE" });
        await load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update the ID card.");
    }
  }

  return (
    <section className="vb-page ic-page">
      <div className="aq-top print:hidden">
        <h1>ID Card</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Admin Section</span>
          <span>|</span>
          <strong>ID Card</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      <div className="vb-list aq-card ic-list sec-list sm-list">
        <div className="sm-list-head print:hidden">
          <h2>Id Card List</h2>
          <Link className="esk-btn-primary ic-create-btn" href="/admin/administration/id-cards/create">
            <i className="fa-solid fa-plus" /> Create ID Card
          </Link>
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
                {COLUMNS.map((column) => (
                  <th key={column.id}>
                    {column.sort ? (
                      <button className="sec-sort" type="button" onClick={() => toggleSort(column.sort!)}>
                        <i className={`fa-solid fa-sort-${sortKey === column.sort && sortDir === "asc" ? "up" : "down"}`} /> {column.label}
                      </button>
                    ) : (
                      <span className="sec-sort">
                        <i className="fa-solid fa-sort-down" /> {column.label}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={4}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr key={row.id}>
                    <td>{(page - 1) * PAGE_SIZE + index + 1}</td>
                    <td>{row.title}</td>
                    <td>{row.role}</td>
                    <td>
                      <select
                        className="vb-select"
                        defaultValue=""
                        onChange={(event) => {
                          void onAction(row, event.target.value);
                          event.currentTarget.value = "";
                        }}
                      >
                        <option value="" disabled>
                          Select
                        </option>
                        <option value="preview">Preview</option>
                        <option value="edit">Edit</option>
                        <option value="delete">Delete</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
        </div>
        <div className="aq-pager print:hidden">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>
              ‹
            </button>
            <strong>{page}</strong>
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)}>
              ›
            </button>
          </div>
        </div>
      </div>
      {preview ? (
        <div className="aq-backdrop" onClick={() => setPreview(null)}>
          <div className="aq-modal ic-preview-modal" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2>Preview Id Card</h2>
              <button type="button" onClick={() => setPreview(null)}>
                ×
              </button>
            </header>
            <div className="ic-preview-wrap">
              <IdCardPreview form={preview} />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
