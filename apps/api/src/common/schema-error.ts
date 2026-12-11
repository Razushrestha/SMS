export function schemaUnavailable(error: unknown) {
  const err = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  const code = err?.code ?? err?.cause?.code ?? "";
  const message = `${err?.message ?? ""} ${err?.cause?.message ?? ""}`;
  if (error == null) return false;
  if (code === "42P01") return true;
  if (message.includes("drizzle:Columns")) return true;
  if (/relation ".+" does not exist/i.test(message)) return true;
  if (/Cannot read properties of undefined/i.test(message) && message.includes("getTableColumns")) return true;
  return false;
}

export function tableReady(table: unknown) {
  return table != null && typeof table === "object";
}
