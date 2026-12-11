"use client";

import { useEffect, useMemo, useState } from "react";
import { PageChrome } from "@/components/page-chrome";
import { api } from "@/lib/api";

type Row = {
  id: string;
  registrationNo: string;
  name: string;
  fatherName: string | null;
  classId: string;
  className: string;
  feeRemaining: string | null;
  phone: string | null;
};

type Settings = { hiddenColumns: string[]; pageSize: number };

const COLUMNS = [
  { id: "sr", label: "SR" },
  { id: "registrationNo", label: "Reg #" },
  { id: "name", label: "Student Name" },
  { id: "fatherName", label: "Father Name" },
  { id: "className", label: "Class" },
  { id: "feeRemaining", label: "Fee Remaining" },
  { id: "phone", label: "Phone" },
] as const;

type Col = (typeof COLUMNS)[number]["id"];
type SortKey = Exclude<Col, "sr"> | "sr";

function dash(value: string | null | undefined) {
  return value && value.trim() ? value : "–";
}

export default function BasicListPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);
  const [settings, setSettings] = useState<Settings>({ hiddenColumns: [], pageSize: 10 });
  const [symbol, setSymbol] = useState("$");
  const [classId, setClassId] = useState("");
  const [tableQuery, setTableQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "sr", dir: "asc" });
  const [colsOpen, setColsOpen] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    const [data, rooms] = await Promise.all([
      api<{ settings: Settings; symbol: string; rows: Row[] }>("/students/basic"),
      api<Array<{ id: string; name: string }>>("/classes"),
    ]);
    setSettings({
      hiddenColumns: data.settings.hiddenColumns ?? [],
      pageSize: data.settings.pageSize || 10,
    });
    setSymbol(data.symbol || "$");
    setRows(data.rows);
    setClasses(rooms);
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const hidden = new Set(settings.hiddenColumns);
  function shown(id: Col) {
    return !hidden.has(id);
  }

  const filtered = useMemo(() => {
    const table = tableQuery.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (classId && row.classId !== classId) return false;
      if (table) {
        const hay = `${row.registrationNo} ${row.name} ${row.fatherName ?? ""} ${row.className} ${row.feeRemaining ?? ""} ${row.phone ?? ""}`.toLowerCase();
        if (!hay.includes(table)) return false;
      }
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const left =
        sort.key === "sr" || sort.key === "registrationNo"
          ? a.registrationNo
          : sort.key === "feeRemaining"
            ? a.feeRemaining ?? ""
            : (a[sort.key] ?? "");
      const right =
        sort.key === "sr" || sort.key === "registrationNo"
          ? b.registrationNo
          : sort.key === "feeRemaining"
            ? b.feeRemaining ?? ""
            : (b[sort.key] ?? "");
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [rows, tableQuery, classId, sort]);

  const pageSize = settings.pageSize;
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    setSort((current) => (current.key === key ? { key, dir: current.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));
  }

  function sortHead(id: SortKey, label: string) {
    return (
      <button type="button" onClick={() => toggleSort(id)}>
        {label}
        <span className="sl-sort" aria-hidden>
          <i className={`fa-solid fa-caret-up ${sort.key === id && sort.dir === "asc" ? "on" : ""}`} />
          <i className={`fa-solid fa-caret-down ${sort.key === id && sort.dir === "desc" ? "on" : ""}`} />
        </span>
      </button>
    );
  }

  async function persistSettings(next: Settings) {
    setSettings(next);
    await api("/students/basic/settings", { method: "PATCH", body: JSON.stringify(next) }).catch(() => undefined);
  }

  function toggleColumn(id: Col) {
    const nextHidden = hidden.has(id) ? settings.hiddenColumns.filter((item) => item !== id) : [...settings.hiddenColumns, id];
    void persistSettings({ ...settings, hiddenColumns: nextHidden });
  }

  function exportRows(kind: "copy" | "csv" | "excel") {
    const headers = COLUMNS.filter((column) => shown(column.id)).map((column) => column.label);
    const lines = [headers.join(kind === "copy" ? "\t" : ",")];
    filtered.forEach((row, index) => {
      const cells = [
        shown("sr") ? String(index + 1) : null,
        shown("registrationNo") ? row.registrationNo : null,
        shown("name") ? row.name : null,
        shown("fatherName") ? row.fatherName || "" : null,
        shown("className") ? row.className : null,
        shown("feeRemaining") ? (row.feeRemaining ? `${symbol}${row.feeRemaining}` : "") : null,
        shown("phone") ? row.phone || "" : null,
      ].filter((cell): cell is string => cell !== null);
      lines.push(kind === "copy" ? cells.join("\t") : cells.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(","));
    });
    const text = lines.join("\n");
    if (kind === "copy") {
      void navigator.clipboard.writeText(text);
      setNote("Copied student list to clipboard.");
      return;
    }
    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = kind === "excel" ? "print-basic-list.xls" : "print-basic-list.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function printList() {
    setNote("");
    await api("/students/basic/print", {
      method: "POST",
      body: JSON.stringify({ classId: classId || null, rowCount: filtered.length }),
    }).catch(() => undefined);
    window.print();
  }

  function money(value: string | null) {
    if (!value) return "–";
    return `${symbol}${value}`;
  }

  return (
    <PageChrome
      icon="fa-light fa-graduation-cap"
      crumbs={[{ label: "Students", href: "/admin/students" }, { label: "Print Basic List" }]}
      actions={
        <button className="esk-btn-ghost" type="button" onClick={() => void load().catch((err: Error) => setError(err.message))}>
          <i className="fa-light fa-rotate-right" /> Reload
        </button>
      }
    >
      {error ? <p className="sl-error print:hidden">{error}</p> : null}
      {note ? <p className="sl-note print:hidden">{note}</p> : null}

      <div className="sl-filters print:hidden">
        <label>
          Filter by class
          <select value={classId} onChange={(event) => { setClassId(event.target.value); setPage(1); }}>
            <option value="">-- Select a class --</option>
            {classes.map((room) => (
              <option key={room.id} value={room.id}>{room.name}</option>
            ))}
          </select>
        </label>
        <div className="sl-chips">
          <span><i className="fa-light fa-users" /> {filtered.length} Students</span>
          <span><i className="fa-light fa-graduation-cap" /> {classId ? classes.find((room) => room.id === classId)?.name : "All Classes"}</span>
        </div>
      </div>

      <section className="sl-card">
        <h1><i className="fa-solid fa-bars" /> Student List</h1>
        <div className="sl-toolbar print:hidden">
          <div className="sl-exports">
            <button type="button" onClick={() => exportRows("copy")}>Copy</button>
            <button type="button" onClick={() => exportRows("csv")}>CSV</button>
            <button type="button" onClick={() => exportRows("excel")}>Excel</button>
            <button type="button" onClick={() => void printList()}>PDF</button>
            <button type="button" onClick={() => void printList()}>Print</button>
            <div className="sl-cols">
              <button type="button" className="dark" onClick={() => setColsOpen((open) => !open)}>Column visibility</button>
              {colsOpen ? (
                <ul>
                  {COLUMNS.map((column) => (
                    <li key={column.id}>
                      <label>
                        <input type="checkbox" checked={shown(column.id)} onChange={() => toggleColumn(column.id)} />
                        {column.label}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
          <label className="sl-table-search">
            Search:
            <input value={tableQuery} onChange={(event) => { setTableQuery(event.target.value); setPage(1); }} />
          </label>
        </div>

        <div className="sl-table-wrap">
          <table className="sl-table">
            <thead>
              <tr>
                {shown("sr") ? <th>{sortHead("sr", "SR")}</th> : null}
                {shown("registrationNo") ? <th>{sortHead("registrationNo", "Reg #")}</th> : null}
                {shown("name") ? <th>{sortHead("name", "Student Name")}</th> : null}
                {shown("fatherName") ? <th>{sortHead("fatherName", "Father Name")}</th> : null}
                {shown("className") ? <th>{sortHead("className", "Class")}</th> : null}
                {shown("feeRemaining") ? <th>{sortHead("feeRemaining", "Fee Remaining")}</th> : null}
                {shown("phone") ? <th>{sortHead("phone", "Phone")}</th> : null}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row, index) => (
                <tr key={row.id}>
                  {shown("sr") ? <td>{(page - 1) * pageSize + index + 1}</td> : null}
                  {shown("registrationNo") ? <td className="sl-reg">{row.registrationNo}</td> : null}
                  {shown("name") ? <td>{row.name}</td> : null}
                  {shown("fatherName") ? <td>{dash(row.fatherName)}</td> : null}
                  {shown("className") ? <td>{row.className}</td> : null}
                  {shown("feeRemaining") ? <td>{money(row.feeRemaining)}</td> : null}
                  {shown("phone") ? <td>{dash(row.phone)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="sl-pager print:hidden">
          <p>
            Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1} to {Math.min(page * pageSize, filtered.length)} of {filtered.length} entries
          </p>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
            <strong>{page}</strong>
            <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)}>Next</button>
          </div>
        </div>
      </section>
    </PageChrome>
  );
}
