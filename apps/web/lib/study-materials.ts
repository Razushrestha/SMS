import { api } from "@/lib/api";

export type MaterialKind = "assignments" | "content" | "syllabus" | "download";
export type MaterialAudience = "admin" | "student" | "all_classes";

export type MaterialRow = {
  id: string;
  kind: MaterialKind;
  title: string;
  description: string | null;
  classId: string | null;
  className: string | null;
  sectionId: string | null;
  sectionName: string | null;
  sourceUrl: string | null;
  fileName: string | null;
  availableFor: MaterialAudience;
  postedDate: string;
};

export const MATERIAL_KINDS: { value: MaterialKind; label: string }[] = [
  { value: "assignments", label: "Assignments" },
  { value: "content", label: "Study Material" },
  { value: "syllabus", label: "Syllabus" },
  { value: "download", label: "Other Downloads" },
];

export const MATERIAL_FILE_HINT = "(jpg,png,jpeg,pdf,doc,docx,mp4,mp3,txt are allowed for upload)";
export const MATERIAL_MAX_BYTES = 200 * 1024;
const FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "video/mp4",
  "audio/mpeg",
  "audio/mp3",
  "text/plain",
];

export function materialKindLabel(kind: string) {
  return MATERIAL_KINDS.find((item) => item.value === kind)?.label ?? kind;
}

export function materialAudienceLabel(value: string) {
  if (value === "student") return "Student";
  if (value === "all_classes") return "All Classes";
  return "All Admins";
}

export function materialAudience(value: string | null | undefined): MaterialAudience {
  if (value === "student" || value === "all_classes") return value;
  return "admin";
}

export function materialPrettyDate(value: string | null) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  const suffix = day % 10 === 1 && day % 100 !== 11 ? "st" : day % 10 === 2 && day % 100 !== 12 ? "nd" : day % 10 === 3 && day % 100 !== 13 ? "rd" : "th";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day}${suffix} ${months[month - 1]}, ${year}`;
}

export function materialClassLabel(row: Pick<MaterialRow, "className" | "sectionName">, tight = false) {
  if (!row.className) return "";
  if (!row.sectionName) return row.className;
  return tight ? `${row.className}(${row.sectionName})` : `${row.className} (${row.sectionName})`;
}

export async function encodeMaterialFile(file: File) {
  if (!FILE_TYPES.includes(file.type) && !/\.(jpe?g|png|pdf|docx?|mp4|mp3|txt)$/i.test(file.name)) {
    return { error: "jpg, png, jpeg, pdf, doc, docx, mp4, mp3, txt are allowed for upload" };
  }
  if (file.size > MATERIAL_MAX_BYTES) return { error: "File must be 200 KB or smaller." };
  const fileData = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(file);
  }).catch(() => "");
  if (!fileData.startsWith("data:")) return { error: "Could not read the file." };
  return { fileName: file.name, fileData };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function safeDownloadName(value: string) {
  return value.replace(/[<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim() || "study-material";
}

export function downloadMaterialDetails(row: MaterialRow) {
  const type = materialKindLabel(row.kind);
  const description = row.description?.trim() || "No description was added for this item.";
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(row.title)}</title>
<style>
  body { font-family: "Segoe UI", Arial, sans-serif; max-width: 720px; margin: 40px auto; color: #1f2937; }
  p.brand { color: #5b2bd6; font-weight: 700; letter-spacing: 0.04em; }
  h1 { font-size: 24px; margin: 8px 0 20px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #ece9f6; vertical-align: top; }
  th { width: 180px; color: #6b7280; font-weight: 600; }
  h2 { font-size: 15px; color: #5b2bd6; margin: 28px 0 8px; }
  .desc { white-space: pre-wrap; line-height: 1.55; }
</style>
</head>
<body>
  <p class="brand">NEPATRONIX SMS</p>
  <h1>${escapeHtml(row.title)}</h1>
  <table>
    <tr><th>Type</th><td>${escapeHtml(type)}</td></tr>
    <tr><th>Date</th><td>${escapeHtml(materialPrettyDate(row.postedDate))}</td></tr>
    <tr><th>Available For</th><td>${escapeHtml(materialAudienceLabel(row.availableFor))}</td></tr>
    <tr><th>Class (Section)</th><td>${escapeHtml(materialClassLabel(row) || "—")}</td></tr>
    ${row.sourceUrl ? `<tr><th>Source URL</th><td>${escapeHtml(row.sourceUrl)}</td></tr>` : ""}
  </table>
  <h2>Details</h2>
  <div class="desc">${escapeHtml(description)}</div>
</body>
</html>`;
  const link = document.createElement("a");
  const blob = new Blob([html], { type: "application/msword;charset=utf-8" });
  link.href = URL.createObjectURL(blob);
  link.download = `${safeDownloadName(row.title)}.doc`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export async function openMaterialFile(row: MaterialRow) {
  if (row.sourceUrl && !row.fileName) {
    window.open(row.sourceUrl, "_blank", "noopener,noreferrer");
    return;
  }
  const file = await api<{ name: string | null; data: string }>(`/learning/materials/${row.id}/file`);
  const link = document.createElement("a");
  link.href = file.data;
  link.download = file.name || row.title;
  link.click();
}

export function materialCsv(rows: string[][], format: "copy" | "excel" | "csv", filename: string) {
  const csv = rows.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(",")).join("\n");
  if (format === "copy") {
    void navigator.clipboard.writeText(csv);
    return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: format === "excel" ? "application/vnd.ms-excel" : "text/csv" }));
  link.download = `${filename}.${format === "excel" ? "xls" : "csv"}`;
  link.click();
}
