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
  sectionId: string | null;
  fatherName: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  categoryName: string | null;
  smsPhone: string | null;
};

type SortKey = "registrationNo" | "rollNo" | "name" | "fatherName" | "dateOfBirth" | "gender" | "categoryName" | "smsPhone";

const PAGE_SIZE = 10;

function genderLabel(value: string | null) {
  if (value === "male") return "Male";
  if (value === "female") return "Female";
  if (value === "other") return "Others";
  return "";
}

function pageList(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  const pages = new Set([1, total, current, current - 1, current + 1].filter((page) => page >= 1 && page <= total));
  return [...pages].sort((a, b) => a - b);
}

export default function UnassignedStudentsPage() {
  const [rows, setRows] = useState<Student[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("registrationNo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Student[]>("/students")
      .then((list) => setRows(list.filter((row) => !row.sectionId)))
      .catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    const list = needle
      ? rows.filter((row) =>
          `${row.registrationNo} ${row.rollNo ?? ""} ${row.name} ${row.fatherName ?? ""} ${genderLabel(row.gender)} ${row.categoryName ?? ""} ${row.smsPhone ?? ""}`.toLowerCase().includes(needle),
        )
      : rows.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return list.sort((a, b) => {
      const value = (row: Student) => {
        if (sortKey === "rollNo") return row.rollNo ?? "";
        if (sortKey === "fatherName") return row.fatherName ?? "";
        if (sortKey === "dateOfBirth") return row.dateOfBirth ?? "";
        if (sortKey === "gender") return genderLabel(row.gender);
        if (sortKey === "categoryName") return row.categoryName ?? "";
        if (sortKey === "smsPhone") return row.smsPhone ?? "";
        return row[sortKey];
      };
      return String(value(a)).localeCompare(String(value(b)), undefined, { numeric: true }) * dir;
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

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        ["Admission No", "Roll No", "Name", "Father Name", "Date Of Birth", "Gender", "Type", "Phone"],
        ...filtered.map((row) => [
          row.registrationNo,
          row.rollNo ?? "",
          row.name,
          row.fatherName ?? "",
          row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : "",
          genderLabel(row.gender),
          row.categoryName ?? "",
          row.smsPhone ?? "",
        ]),
      ],
      format,
      "unassigned-students",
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
    <section className="ms-page ds-page us-page">
      <div className="aq-top print:hidden">
        <h1>Unassigned Student List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <Link href="/admin/students">Student Info</Link>
          <span>|</span>
          <strong>Unassigned Student List</strong>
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
              placeholder="QUICK SEARCH"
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
                <th>{sortHead("fatherName", "Father Name")}</th>
                <th>{sortHead("dateOfBirth", "Date Of Birth")}</th>
                <th>{sortHead("gender", "Gender")}</th>
                <th>{sortHead("categoryName", "Type")}</th>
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
                  <td colSpan={9}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{row.registrationNo}</td>
                    <td>{row.rollNo ?? "0"}</td>
                    <td>{row.name}</td>
                    <td>{row.fatherName}</td>
                    <td>{row.dateOfBirth ? materialPrettyDate(row.dateOfBirth) : ""}</td>
                    <td>{genderLabel(row.gender)}</td>
                    <td>{row.categoryName}</td>
                    <td>{row.smsPhone}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <Link href={`/admin/students/${row.id}`}>Edit</Link>
                            <Link href={`/admin/students/${row.id}/login`}>Login</Link>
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
            {filtered.length === 0
              ? null
              : pageList(page, pages).map((item) => (
                  <button className={item === page ? "is-on" : undefined} key={item} type="button" onClick={() => setPage(item)}>
                    {item}
                  </button>
                ))}
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </article>
    </section>
  );
}
