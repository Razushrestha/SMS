import { materialCsv } from "@/lib/study-materials";
import type { LibraryMemberRow } from "@/lib/library-members";

export type LibraryIssueRow = {
  id: string;
  bookId: string;
  bookTitle: string;
  bookNo: string | null;
  isbn: string | null;
  author: string | null;
  subjectId: string | null;
  subjectName: string | null;
  memberId: string;
  memberName: string;
  issuedOn: string;
  dueOn: string | null;
  returnedOn: string | null;
};

export type LibraryIssueBook = { id: string; title: string; bookNo: string | null; copies: number; available?: number };
export type LibraryIssueSort = "title" | "bookNo" | "issuedOn" | "dueOn" | "status";
export type AllIssuedSort = "title" | "bookNo" | "isbn" | "memberName" | "author" | "subject" | "issuedOn" | "dueOn" | "status";

export type AllIssuedCriteria = { bookId: string; bookNo: string; subjectId: string };

export const emptyAllIssuedCriteria = (): AllIssuedCriteria => ({ bookId: "", bookNo: "", subjectId: "" });

export const LIBRARY_ISSUE_PAGE_SIZE = 10;

export function libraryIssueStatus(row: Pick<LibraryIssueRow, "returnedOn">) {
  return row.returnedOn ? "Returned" : "Issued";
}

export function exportIssueMembers(rows: LibraryMemberRow[], format: "copy" | "excel" | "csv") {
  materialCsv(
    [
      ["Member ID", "Full Name", "Member Type", "Phone", "Email"],
      ...rows.map((row) => [row.memberNo ?? "", row.name, row.kind, row.mobile ?? "", row.email ?? ""]),
    ],
    format,
    "issue-books",
  );
}

export function searchIssuedBooks(rows: LibraryIssueRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.bookTitle} ${row.bookNo ?? ""} ${row.issuedOn} ${row.dueOn ?? ""} ${libraryIssueStatus(row)}`.toLowerCase().includes(needle),
  );
}

export function sortIssuedBooks(rows: LibraryIssueRow[], sortKey: LibraryIssueSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  const text = (value: string | null) => (value ?? "").toLowerCase();
  return rows.slice().sort((a, b) => {
    if (sortKey === "bookNo") return text(a.bookNo).localeCompare(text(b.bookNo), undefined, { numeric: true }) * dir;
    if (sortKey === "issuedOn") return (a.issuedOn || "").localeCompare(b.issuedOn || "") * dir;
    if (sortKey === "dueOn") return (a.dueOn || "").localeCompare(b.dueOn || "") * dir;
    if (sortKey === "status") return libraryIssueStatus(a).localeCompare(libraryIssueStatus(b)) * dir;
    return text(a.bookTitle).localeCompare(text(b.bookTitle)) * dir;
  });
}

export function exportIssuedBooks(rows: LibraryIssueRow[], format: "copy" | "excel" | "csv") {
  materialCsv(
    [
      ["Book Title", "Book Number", "Issue Date", "Return Date", "Status"],
      ...rows.map((row) => [row.bookTitle, row.bookNo ?? "", row.issuedOn, row.dueOn ?? "", libraryIssueStatus(row)]),
    ],
    format,
    "issued-books",
  );
}

export function libraryBookOptionLabel(row: LibraryIssueBook) {
  const name = row.bookNo ? `${row.bookNo} — ${row.title}` : row.title;
  if (row.available == null) return name;
  return `${name} (${row.available} available)`;
}

export function issuableLibraryBooks(rows: LibraryIssueBook[], selectedId = "") {
  return rows.filter((row) => row.id === selectedId || (row.available ?? row.copies) > 0);
}

export function filterAllIssuedBooks(rows: LibraryIssueRow[], criteria: AllIssuedCriteria) {
  const bookNo = criteria.bookNo.trim().toLowerCase();
  return rows.filter((row) => {
    if (criteria.bookId && row.bookId !== criteria.bookId) return false;
    if (bookNo && !(row.bookNo ?? "").toLowerCase().includes(bookNo)) return false;
    if (criteria.subjectId && row.subjectId !== criteria.subjectId) return false;
    return true;
  });
}

export function searchAllIssuedBooks(rows: LibraryIssueRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.bookTitle} ${row.bookNo ?? ""} ${row.isbn ?? ""} ${row.memberName} ${row.author ?? ""} ${row.subjectName ?? ""} ${row.issuedOn} ${row.dueOn ?? ""} ${libraryIssueStatus(row)}`
      .toLowerCase()
      .includes(needle),
  );
}

export function sortAllIssuedBooks(rows: LibraryIssueRow[], sortKey: AllIssuedSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  const text = (value: string | null | undefined) => (value ?? "").toLowerCase();
  return rows.slice().sort((a, b) => {
    if (sortKey === "bookNo") return text(a.bookNo).localeCompare(text(b.bookNo), undefined, { numeric: true }) * dir;
    if (sortKey === "isbn") return text(a.isbn).localeCompare(text(b.isbn)) * dir;
    if (sortKey === "memberName") return text(a.memberName).localeCompare(text(b.memberName)) * dir;
    if (sortKey === "author") return text(a.author).localeCompare(text(b.author)) * dir;
    if (sortKey === "subject") return text(a.subjectName).localeCompare(text(b.subjectName)) * dir;
    if (sortKey === "issuedOn") return (a.issuedOn || "").localeCompare(b.issuedOn || "") * dir;
    if (sortKey === "dueOn") return (a.dueOn || "").localeCompare(b.dueOn || "") * dir;
    if (sortKey === "status") return libraryIssueStatus(a).localeCompare(libraryIssueStatus(b)) * dir;
    return text(a.bookTitle).localeCompare(text(b.bookTitle)) * dir;
  });
}

export function exportAllIssuedBooks(rows: LibraryIssueRow[], format: "copy" | "excel" | "csv") {
  materialCsv(
    [
      ["Book Title", "Book No", "ISBN No", "Member Name", "Author", "Subject", "Issue Date", "Return Date", "Status"],
      ...rows.map((row) => [
        row.bookTitle,
        row.bookNo ?? "",
        row.isbn ?? "",
        row.memberName,
        row.author ?? "",
        row.subjectName ?? "",
        row.issuedOn,
        row.dueOn ?? "",
        libraryIssueStatus(row),
      ]),
    ],
    format,
    "all-issued-books",
  );
}
