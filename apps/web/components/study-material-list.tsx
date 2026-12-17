"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  materialAudienceLabel,
  materialClassLabel,
  materialCsv,
  materialKindLabel,
  materialPrettyDate,
  downloadMaterialDetails,
  openMaterialFile,
  type MaterialKind,
  type MaterialRow,
} from "@/lib/study-materials";

const PAGE_SIZE = 10;

export function StudyMaterialList({
  kind,
  heading,
  showSl = false,
  classHeading = "Class (Section)",
}: {
  kind: MaterialKind;
  heading: string;
  showSl?: boolean;
  classHeading?: string;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<MaterialRow[]>([]);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<"title" | "type" | "date" | "available" | "class">("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    api<MaterialRow[]>(`/learning/materials?kind=${kind}`)
      .then(setRows)
      .catch((err: Error) => setError(err.message));
  }, [kind]);

  const filtered = useMemo(() => {
    const needle = quick.trim().toLowerCase();
    return (needle
      ? rows.filter((row) =>
          `${row.title} ${materialKindLabel(row.kind)} ${materialAudienceLabel(row.availableFor)} ${row.className ?? ""} ${row.sectionName ?? ""}`
            .toLowerCase()
            .includes(needle),
        )
      : rows.slice()
    ).sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortKey === "type") return materialKindLabel(a.kind).localeCompare(materialKindLabel(b.kind)) * dir;
      if (sortKey === "date") return a.postedDate.localeCompare(b.postedDate) * dir;
      if (sortKey === "available") return materialAudienceLabel(a.availableFor).localeCompare(materialAudienceLabel(b.availableFor)) * dir;
      if (sortKey === "class") return materialClassLabel(a).localeCompare(materialClassLabel(b)) * dir;
      return a.title.localeCompare(b.title) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: typeof sortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  async function downloadItem(row: MaterialRow) {
    setMenuId(null);
    try {
      if (kind === "assignments" || kind === "syllabus") {
        downloadMaterialDetails(row);
        return;
      }
      await openMaterialFile(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not download the file.");
    }
  }

  async function deleteItem(row: MaterialRow) {
    setMenuId(null);
    if (!confirm(`Delete ${row.title}?`)) return;
    setError("");
    try {
      await api(`/learning/materials/${row.id}`, { method: "DELETE" });
      setRows((current) => current.filter((item) => item.id !== row.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the file.");
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [
        [...(showSl ? ["SL"] : []), "Content Title", "Type", "Date", "Available For", classHeading],
        ...filtered.map((row, index) => [
          ...(showSl ? [String(index + 1)] : []),
          row.title,
          materialKindLabel(row.kind),
          materialPrettyDate(row.postedDate),
          materialAudienceLabel(row.availableFor),
          materialClassLabel(row, classHeading === "Class(Section)"),
        ]),
      ],
      format,
      heading.toLowerCase().replaceAll(" ", "-"),
    );
  }

  return (
    <section className="vb-page sec-page uc-page sm-list">
      <div className="aq-top">
        <h1>{heading}</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Study Material</span>
          <span>|</span>
          <strong>{heading}</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="aq-card sec-list">
        <div className="sm-list-head">
          <h2>{heading}</h2>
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
        </div>
        <div className="esk-table-scroll">
          <table className="esk-table aq-table vb-table">
            <thead>
              <tr>
                {showSl ? (
                  <th>
                    <span className="sec-sort">
                      <i className="fa-solid fa-sort-down" /> SL
                    </span>
                  </th>
                ) : null}
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("title")}>
                    <i className={`fa-solid fa-sort-${sortKey === "title" && sortDir === "desc" ? "up" : "down"}`} /> Content Title
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("type")}>
                    <i className={`fa-solid fa-sort-${sortKey === "type" && sortDir === "desc" ? "up" : "down"}`} /> Type
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("date")}>
                    <i className={`fa-solid fa-sort-${sortKey === "date" && sortDir === "desc" ? "up" : "down"}`} /> Date
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("available")}>
                    <i className={`fa-solid fa-sort-${sortKey === "available" && sortDir === "desc" ? "up" : "down"}`} /> Available For
                  </button>
                </th>
                <th>
                  <button className="sec-sort" type="button" onClick={() => toggleSort("class")}>
                    <i className={`fa-solid fa-sort-${sortKey === "class" && sortDir === "desc" ? "up" : "down"}`} /> {classHeading}
                  </button>
                </th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={showSl ? 7 : 6}>&nbsp;</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    {showSl ? <td>{(page - 1) * PAGE_SIZE + index + 1}</td> : null}
                    <td>{row.title}</td>
                    <td>{materialKindLabel(row.kind)}</td>
                    <td>{materialPrettyDate(row.postedDate)}</td>
                    <td>{materialAudienceLabel(row.availableFor)}</td>
                    <td>{materialClassLabel(row, classHeading === "Class(Section)")}</td>
                    <td>
                      <div className="sec-pick">
                        <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                          Select <i className="fa-solid fa-chevron-down" />
                        </button>
                        {menuId === row.id ? (
                          <div className="sec-menu">
                            <button type="button" onClick={() => router.push(`/admin/office/upload-content?id=${row.id}`)}>
                              Edit
                            </button>
                            <button type="button" onClick={() => void downloadItem(row)}>
                              Download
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
          {visible.length === 0 ? <p className="sm-empty-msg">No Data Available In Table</p> : null}
        </div>
        <div className="aq-pager">
          <span>
            Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
            entries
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
      </div>
    </section>
  );
}
