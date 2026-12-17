"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { materialCsv, materialPrettyDate } from "@/lib/study-materials";

type Student = {
  id: string;
  name: string;
  registrationNo: string;
  rollNo: string | null;
  className: string;
  sectionName: string | null;
  fatherName: string | null;
  dateOfBirth: string | null;
  smsPhone: string | null;
};

type SortKey = "registrationNo" | "rollNo" | "name" | "className" | "fatherName" | "dateOfBirth" | "smsPhone";

const PAGE_SIZE = 10;

function classSection(row: Student) {
  return `${row.className || ""} (${row.sectionName || ""})`;
}

export default function DeleteStudentPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function load() {
    setRows(await api<Student[]>("/students"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.registrationNo} ${row.rollNo ?? ""} ${row.name} ${classSection(row)} ${row.fatherName ?? ""} ${row.smsPhone ?? ""}`.toLowerCase().includes(needle),
        )
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const left =
        sortKey === "className"
          ? classSection(a)
          : sortKey === "rollNo"
            ? a.rollNo ?? ""
            : sortKey === "fatherName"
              ? a.fatherName ?? ""
              : sortKey === "dateOfBirth"
                ? a.dateOfBirth ?? ""
                : sortKey === "smsPhone"
                  ? a.smsPhone ?? ""
                  : a[sortKey];
      const right =
        sortKey === "className"
          ? classSection(b)
          : sortKey === "rollNo"
            ? b.rollNo ?? ""
            : sortKey === "fatherName"
              ? b.fatherName ?? ""
              : sortKey === "dateOfBirth"
                ? b.dateOfBirth ?? ""
                : sortKey === "smsPhone"
                  ? b.smsPhone ?? ""
                  : b[sortKey];
      return String(left).localeCompare(String(right), undefined, { numeric: true }) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  async function remove(row: Student) {
    if (!confirm(`Delete ${row.name}? This cannot be undone.`)) return;
    setError("");
    try {
      await api(`/students/${row.id}`, { method: "DELETE" });
      setMenuId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the student.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Admission No", "Roll No", "Name", "Class (Section)", "Father Name", "Date Of Birth", "Phone"],
        ...filtered.map((row) => [
          row.registrationNo,
          row.rollNo ?? "",
          row.name,
          classSection(row),
          row.fatherName ?? "",
          row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : "",
          row.smsPhone ?? "",
        ]),
      ],
      format,
      "delete-student-record",
    );
  }

  function sortHead(key: SortKey, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} /> {label}
      </button>
    );
  }

  return (
    <section className="ms-page ds-page">
      <div className="aq-top print:hidden">
        <h1>Delete Student Record</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Delete Student Record</strong>
        </nav>
      </div>
      {error ? <p className="sl-error print:hidden">{error}</p> : null}

      <article className="sa-card ms-list sec-list sm-list">
        <div className="sm-list-head print:hidden">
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
          <Link className="os-fab print:hidden" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                <th>{sortHead("registrationNo", "Admission No")}</th>
                <th>{sortHead("rollNo", "Roll No")}</th>
                <th>{sortHead("name", "Name")}</th>
                <th>{sortHead("className", "Class (Section)")}</th>
                <th>{sortHead("fatherName", "Father Name")}</th>
                <th>{sortHead("dateOfBirth", "Date Of Birth")}</th>
                <th>{sortHead("smsPhone", "Phone")}</th>
                <th>
                  <span className="sec-sort">
                    <i className="fa-solid fa-sort-down" /> Actions
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={8}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.registrationNo}</td>
                    <td>{row.rollNo}</td>
                    <td>{row.name}</td>
                    <td>{classSection(row)}</td>
                    <td>{row.fatherName}</td>
                    <td>{row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : ""}</td>
                    <td>{row.smsPhone}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => void remove(row)}>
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
          {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
        </div>
        <div className="aq-pager print:hidden">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
              ‹
            </button>
            {filtered.length === 0 ? null : <strong>{Math.min(page, pages)}</strong>}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}
