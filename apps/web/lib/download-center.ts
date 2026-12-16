export type ContentTypeOption = { id: string; name: string; description: string | null };

export type DownloadRow = {
  id: string;
  contentTypeId: string;
  contentTypeName: string;
  youtubeUrl: string | null;
  fileName: string | null;
  fileSize: number | null;
  uploadedByName: string;
  createdAt: string;
};

export const CONTENT_FILE_HINT = "(jpg,png,jpeg,pdf,doc,docx,txt,xlsx,rar,zip are allowed for upload)";
export const DOWNLOAD_MAX_BYTES = 2 * 1024 * 1024;
const CONTENT_TYPES = /\.(jpe?g|png|pdf|docx?|xlsx?|txt|zip|rar)$/i;

export function documentLabel(row: Pick<DownloadRow, "fileName" | "youtubeUrl">) {
  return row.fileName || row.youtubeUrl || "";
}

export function prettyFileSize(bytes: number | null) {
  if (!bytes || bytes < 1) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function encodeDownloadFile(file: File) {
  if (!CONTENT_TYPES.test(file.name)) {
    return { error: "jpg, png, jpeg, pdf, doc, docx, txt, xlsx, rar, zip are allowed for upload" };
  }
  if (file.size > DOWNLOAD_MAX_BYTES) return { error: "File must be 2 MB or smaller." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return {
    fileName: file.name,
    fileSize: file.size,
    fileData: `data:${file.type || "application/octet-stream"};base64,${btoa(binary)}`,
  };
}
