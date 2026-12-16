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
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return {
    fileName: file.name,
    fileData: `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`,
  };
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
