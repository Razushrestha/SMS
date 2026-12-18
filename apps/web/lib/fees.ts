export const FEES_PAGE_SIZE = 10;

export function feesMoney(value: string | number) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return amount.toLocaleString("en-US", { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export function previousFeeMonth() {
  const date = new Date();
  date.setMonth(date.getMonth() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function thisFeeMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function defaultDueDate() {
  const date = new Date();
  date.setDate(10);
  if (date.getDate() > 10) date.setMonth(date.getMonth() + 1);
  return date.toISOString().slice(0, 10);
}

export function labelInvoiceStatus(value: string) {
  if (value === "paid") return "Paid";
  if (value === "partial") return "Partial";
  if (value === "cancelled") return "Cancelled";
  return "Unpaid";
}

export function labelBankStatus(value: string) {
  if (value === "approved") return "Approved";
  if (value === "rejected") return "Reject";
  return "Pending";
}
