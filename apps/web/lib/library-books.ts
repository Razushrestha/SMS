import { materialCsv } from "@/lib/study-materials";

export type LibraryBookForm = {
  title: string;
  categoryId: string;
  subjectId: string;
  bookNo: string;
  isbn: string;
  publisher: string;
  author: string;
  rackNumber: string;
  quantity: string;
  price: string;
  description: string;
};

export type LibraryBookOption = { id: string; name: string };

export type LibraryBookRow = {
  id: string;
  title: string;
  bookNo: string | null;
  isbn: string | null;
  publisher: string | null;
  author: string | null;
  rackNumber: string | null;
  copies: number;
  price: string | null;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  subjectId: string | null;
  subjectName: string | null;
};

export type LibraryBookSort =
  | "sl"
  | "title"
  | "bookNo"
  | "isbn"
  | "category"
  | "publisher"
  | "author"
  | "quantity"
  | "price";

export const LIBRARY_BOOK_PAGE_SIZE = 10;

export function emptyLibraryBookForm(): LibraryBookForm {
  return {
    title: "",
    categoryId: "",
    subjectId: "",
    bookNo: "",
    isbn: "",
    publisher: "",
    author: "",
    rackNumber: "",
    quantity: "",
    price: "",
    description: "",
  };
}

export function libraryBookPayload(form: LibraryBookForm) {
  return {
    title: form.title.trim(),
    categoryId: form.categoryId,
    subjectId: form.subjectId,
    bookNo: form.bookNo.trim(),
    isbn: form.isbn.trim(),
    publisher: form.publisher.trim(),
    author: form.author.trim(),
    rackNumber: form.rackNumber.trim(),
    quantity: form.quantity.trim() ? Number(form.quantity) : 1,
    price: form.price.trim(),
    description: form.description.trim(),
  };
}

export function formFromLibraryBook(row: LibraryBookRow): LibraryBookForm {
  const price = row.price == null || row.price === "" ? "" : String(Number(row.price));
  return {
    title: row.title,
    categoryId: row.categoryId ?? "",
    subjectId: row.subjectId ?? "",
    bookNo: row.bookNo ?? "",
    isbn: row.isbn ?? "",
    publisher: row.publisher ?? "",
    author: row.author ?? "",
    rackNumber: row.rackNumber ?? "",
    quantity: String(row.copies ?? ""),
    price: price === "0" ? "" : price,
    description: row.description ?? "",
  };
}

export function libraryBookPrice(value: string | null) {
  if (value == null || value === "") return "";
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toFixed(2) : value;
}

function sortText(value: string | null) {
  return (value ?? "").toLowerCase();
}

export function searchLibraryBooks(rows: LibraryBookRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) =>
    `${row.title} ${row.bookNo ?? ""} ${row.isbn ?? ""} ${row.categoryName ?? ""} ${row.publisher ?? ""} ${row.author ?? ""} ${row.copies} ${row.price ?? ""} ${row.rackNumber ?? ""} ${row.subjectName ?? ""}`
      .toLowerCase()
      .includes(needle),
  );
}

export function sortLibraryBooks(rows: LibraryBookRow[], sortKey: LibraryBookSort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sortKey === "quantity") return (a.copies - b.copies) * dir;
    if (sortKey === "price") return (Number(a.price ?? 0) - Number(b.price ?? 0)) * dir;
    if (sortKey === "bookNo") return sortText(a.bookNo).localeCompare(sortText(b.bookNo)) * dir;
    if (sortKey === "isbn") return sortText(a.isbn).localeCompare(sortText(b.isbn)) * dir;
    if (sortKey === "category") return sortText(a.categoryName).localeCompare(sortText(b.categoryName)) * dir;
    if (sortKey === "publisher") return sortText(a.publisher).localeCompare(sortText(b.publisher)) * dir;
    if (sortKey === "author") return sortText(a.author).localeCompare(sortText(b.author)) * dir;
    if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
    return sortText(a.title).localeCompare(sortText(b.title)) * dir;
  });
}

export type LibraryCategoryRow = { id: string; name: string };
export type LibraryCategorySort = "sl" | "title";
export const LIBRARY_CATEGORY_PAGE_SIZE = 10;

export function searchLibraryCategories(rows: LibraryCategoryRow[], quick: string) {
  const needle = quick.trim().toLowerCase();
  if (!needle) return rows.slice();
  return rows.filter((row) => row.name.toLowerCase().includes(needle));
}

export function sortLibraryCategories(rows: LibraryCategoryRow[], sortKey: LibraryCategorySort, sortDir: "asc" | "desc") {
  const dir = sortDir === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sortKey === "sl") return a.id.localeCompare(b.id) * dir;
    return a.name.localeCompare(b.name, undefined, { numeric: true }) * dir;
  });
}

export function exportLibraryCategories(rows: LibraryCategoryRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [["SL", "Category Title"], ...rows.map((row, index) => [String(index + 1), row.name])],
    format,
    filename,
  );
}

export function exportLibraryBooks(rows: LibraryBookRow[], format: "copy" | "excel" | "csv", filename: string) {
  materialCsv(
    [
      ["SL", "Book Title", "Book No", "ISBN No", "Category", "Publisher Name", "Author Name", "Quantity", "Price"],
      ...rows.map((row, index) => [
        String(index + 1),
        row.title,
        row.bookNo ?? "",
        row.isbn ?? "",
        row.categoryName ?? "",
        row.publisher ?? "",
        row.author ?? "",
        String(row.copies),
        libraryBookPrice(row.price),
      ]),
    ],
    format,
    filename,
  );
}
