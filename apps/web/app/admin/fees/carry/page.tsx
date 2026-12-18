"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { SearchSelect } from "@/components/search-select";
import { sectionsForClass, type ClassOption } from "@/lib/academics";
import { api } from "@/lib/api";
import { FEES_PAGE_SIZE as PAGE_SIZE, feesMoney, previousFeeMonth } from "@/lib/fees";
import { materialCsv } from "@/lib/study-materials";

type Row = {
  id: string;
  registrationNo: string;
  name: string;
  className: string;
  classId: string;
  sectionId: string | null;
  owing: string;
};

type SortKey = "student" | "registration" | "owing";

export default function FeesCarryForwardPage() {
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>("student");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const month = previousFeeMonth();

  const sections = useMemo(() => sectionsForClass(classes, classId), [classes, classId]);

  useEffect(() => {
    api<ClassOption[]>("/classes")
      .then(setClasses)
      .catch((err: Error) => setError(err.message));
  }, []);

  async function onSearch(event: FormEvent) {
    event.preventDefault();
    if (!classId) {
      setError("Class is required.");
      return;
    }
    if (!sectionId) {
      setError("Section is required.");
      return;
    }
    setBusy(true);
    setError("");
    setNote("");
    setMenuId(null);
    setPage(1);
    try {
      const query = new URLSearchParams({ classId, sectionId, month });
      setRows(await api<Row[]>(`/fees/carry?${query}`));
    } catch (err) {
      setRows(null);
      setError(err instanceof Error ? err.message : "Could not load carry-forward students.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const list = rows ?? [];
    const needle = quick.trim().toLowerCase();
    const matched = needle
      ? list.filter((row) => `${row.name} ${row.registrationNo} ${row.owing}`.toLowerCase().includes(needle))
      : list.slice();
    const dir = sortDir === "asc" ? 1 : -1;
    return matched.sort((a, b) => {
      if (sortKey === "owing") return (Number(a.owing) - Number(b.owing)) * dir;
      if (sortKey === "registration") return a.registrationNo.localeCompare(b.registrationNo) * dir;
      return a.name.localeCompare(b.name) * dir;
    });
  }, [rows, quick, sortKey, sortDir]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir(key === "owing" ? "desc" : "asc");
    }
  }

  function sortHead(key: SortKey, label: string) {
    const icon = sortKey !== key ? "fa-sort" : sortDir === "asc" ? "fa-sort-up" : "fa-sort-down";
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid ${icon}`} />
      </button>
    );
  }

  async function carryOne(row: Row) {
    setError("");
    try {
      const result = await api<{ targetMonth: string; amount: string }>("/fees/carry", {
        method: "POST",
        body: JSON.stringify({ studentId: row.id, month }),
      });
      setNote(`${row.name}: ${result.amount} carried to ${result.targetMonth}.`);
      setRows((current) => (current ? current.filter((item) => item.id !== row.id) : current));
      setMenuId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not carry this balance forward.");
    }
  }

  async function carryAll() {
    if (!filtered.length) return;
    if (!confirm(`Carry forward ${filtered.length} student balance${filtered.length === 1 ? "" : "s"}?`)) return;
    setBusy(true);
    setError("");
    try {
      for (const row of filtered) {
        await api("/fees/carry", { method: "POST", body: JSON.stringify({ studentId: row.id, month }) });
      }
      setNote(`${filtered.length} balance${filtered.length === 1 ? "" : "s"} carried forward.`);
      setRows([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not carry balances forward.");
    } finally {
      setBusy(false);
    }
  }

  function exportRows(format: "copy" | "excel" | "csv") {
    materialCsv(
      [["Student", "Admission No.", "Owing"], ...filtered.map((row) => [row.name, row.registrationNo, feesMoney(row.owing)])],
      format,
      "fees-carry-forward",
    );
  }

  return (
    <section className="vb-page sec-page ms-page bp-page cf-page">
      <div className="aq-top print:hidden">
        <h1>Fees Carry Forward</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Fees Collection</span>
          <span>|</span>
          <strong>Fees Carry Forward</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error print:hidden">{error}</p> : null}
      {note ? (
        <p className="esk-login-error print:hidden" style={{ color: "var(--esk-purple)" }}>
          {note}
        </p>
      ) : null}

      <form className="sa-card ms-criteria print:hidden" onSubmit={(event) => void onSearch(event)}>
        <div className="sa-toolbar">
          <h2>Select Criteria</h2>
          <Link className="os-fab" href="/admin" title="Dashboard">
            <i className="fa-solid fa-house" />
          </Link>
        </div>
        <div className="ms-filters cf-filters">
          <label className="sa-field">
            <span>
              Select Class <i>*</i>
            </span>
            <SearchSelect
              value={classId}
              onChange={(value) => {
                setClassId(value);
                setSectionId("");
              }}
              options={classes.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select Class"
              heading="Select Class"
            />
          </label>
          <label className="sa-field">
            <span>
              Select Section <i>*</i>
            </span>
            <SearchSelect
              value={sectionId}
              onChange={setSectionId}
              options={sections.map((item) => ({ value: item.id, label: item.name }))}
              placeholder="Select Section"
              heading="Select Section"
            />
          </label>
        </div>
        <div className="ms-search">
          <button className="sa-save" type="submit" disabled={busy}>
            <i className="fa-solid fa-magnifying-glass" /> {busy ? "Searching…" : "Search"}
          </button>
        </div>
      </form>

      {rows ? (
        <div className="vb-list aq-card sec-list sm-list ms-list">
          <div className="sm-list-head print:hidden">
            <h2>Carry Forward List</h2>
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
            {filtered.length ? (
              <button className="clist-add" type="button" onClick={() => void carryAll()} disabled={busy}>
                Carry All
              </button>
            ) : null}
          </div>
          <div className="esk-table-scroll">
            <table className="esk-table aq-table vb-table">
              <thead>
                <tr>
                  <th>{sortHead("student", "Student Name")}</th>
                  <th>{sortHead("registration", "Admission No.")}</th>
                  <th>{sortHead("owing", "Balance")}</th>
                  <th>
                    <span className="sec-sort">
                      Action <i className="fa-solid fa-sort" />
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={4}>&nbsp;</td>
                  </tr>
                ) : (
                  visible.map((row) => (
                    <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.registrationNo}</td>
                      <td>{feesMoney(row.owing)}</td>
                      <td>
                        <div className="sec-pick">
                          <button className="cl-select" type="button" onClick={() => setMenuId((current) => (current === row.id ? null : row.id))}>
                            Select <i className="fa-solid fa-chevron-down" />
                          </button>
                          {menuId === row.id ? (
                            <div className="sec-menu">
                              <button type="button" onClick={() => void carryOne(row)}>
                                Carry Forward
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}{" "}
              entries
            </span>
            <div>
              <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
                ‹
              </button>
              {filtered.length === 0
                ? null
                : Array.from({ length: pages }, (_, index) => index + 1).map((n) => (
                    <button className={n === page ? "is-on" : undefined} key={n} type="button" onClick={() => setPage(n)}>
                      {n}
                    </button>
                  ))}
              <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
                ›
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
