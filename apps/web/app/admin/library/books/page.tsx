"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import {
  LIBRARY_BOOK_PAGE_SIZE,
  exportLibraryBooks,
  libraryBookPrice,
  searchLibraryBooks,
  sortLibraryBooks,
  type LibraryBookRow,
  type LibraryBookSort,
} from "@/lib/library-books";

export default function BookListPage() {
  const router = useRouter();
  const [rows, setRows] = useState<LibraryBookRow[]>([]);
  const [error, setError] = useState("");
  const [quick, setQuick] = useState("");
  const [page, setPage] = useState(1);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<LibraryBookSort>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  async function load() {
    setRows(await api<LibraryBookRow[]>("/library/books"));
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, []);

  const filtered = useMemo(
    () => sortLibraryBooks(searchLibraryBooks(rows, quick), sortKey, sortDir),
    [rows, quick, sortKey, sortDir],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / LIBRARY_BOOK_PAGE_SIZE));
  const visible = filtered.slice((page - 1) * LIBRARY_BOOK_PAGE_SIZE, page * LIBRARY_BOOK_PAGE_SIZE);

  function toggleSort(key: LibraryBookSort) {
    if (sortKey === key) setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function sortHead(key: LibraryBookSort, label: string) {
    return (
      <button className="sec-sort" type="button" onClick={() => toggleSort(key)}>
        {label} <i className={`fa-solid fa-sort-${sortKey === key && sortDir === "asc" ? "up" : "down"}`} />
      </button>
    );
  }

  async function remove(id: string) {
    setMenuId(null);
    if (!confirm("Are you sure to Delete?")) return;
    try {
      await api(`/library/books/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the book.");
    }
  }

  return (
    <section className="vb-page sec-page lb-page">
      <div className="aq-top">
        <h1>Book List</h1>
        <nav className="aq-crumb">
          <Link href="/admin">Dashboard</Link>
          <span>|</span>
          <span>Library</span>
          <span>|</span>
          <strong>Book List</strong>
        </nav>
      </div>
      {error ? <p className="esk-login-error">{error}</p> : null}
      <div className="vb-list aq-card sec-list sm-list ms-list lb-list">
        <Link className="os-fab" href="/admin" title="Dashboard">
          <i className="fa-solid fa-house" />
        </Link>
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
            <button type="button" title="Copy" onClick={() => exportLibraryBooks(filtered, "copy", "book-list")}>
              <i className="fa-light fa-copy" />
            </button>
            <button type="button" title="Excel" onClick={() => exportLibraryBooks(filtered, "excel", "book-list")}>
              <i className="fa-light fa-file-excel" />
            </button>
            <button type="button" title="CSV" onClick={() => exportLibraryBooks(filtered, "csv", "book-list")}>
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
                <th>{sortHead("sl", "SL")}</th>
                <th>{sortHead("title", "Book Title")}</th>
                <th>{sortHead("bookNo", "Book No")}</th>
                <th>{sortHead("isbn", "ISBN No")}</th>
                <th>{sortHead("category", "Category")}</th>
                <th>{sortHead("publisher", "Publisher Name")}</th>
                <th>{sortHead("author", "Author Name")}</th>
                <th>{sortHead("quantity", "Quantity")}</th>
                <th>{sortHead("price", "Price")}</th>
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
                  <td colSpan={10}>No Data Available In Table</td>
                </tr>
              ) : (
                visible.map((row, index) => (
                  <tr className={menuId === row.id ? "is-open" : undefined} key={row.id}>
                    <td>{(page - 1) * LIBRARY_BOOK_PAGE_SIZE + index + 1}</td>
                    <td>{row.title}</td>
                    <td>{row.bookNo || ""}</td>
                    <td>{row.isbn || ""}</td>
                    <td>{row.categoryName || ""}</td>
                    <td>{row.publisher || ""}</td>
                    <td>{row.author || ""}</td>
                    <td>{row.copies}</td>
                    <td>{libraryBookPrice(row.price)}</td>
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
                            <button type="button" onClick={() => router.push(`/admin/library/books/new?id=${row.id}`)}>
                              Edit
                            </button>
                            <button type="button" onClick={() => void remove(row.id)}>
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
            Showing {filtered.length === 0 ? 0 : (page - 1) * LIBRARY_BOOK_PAGE_SIZE + 1} to{" "}
            {Math.min(page * LIBRARY_BOOK_PAGE_SIZE, filtered.length)} of {filtered.length} entries
          </span>
          <div>
            <button type="button" disabled={page <= 1} onClick={() => setPage((n) => n - 1)} aria-label="Previous">
              ‹
            </button>
            <button type="button" disabled={page >= pages} onClick={() => setPage((n) => n + 1)} aria-label="Next">
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
