export type InvoicePrint = {
  invoiceType: "invoice" | "slip";
  showParent: boolean;
  showCashier: boolean;
  showOffice: boolean;
  signatureParent: string;
  signatureCashier: string;
  signatureOfficer: string;
  showSignatureParent: boolean;
  showSignatureCashier: boolean;
  showSignatureOfficer: boolean;
  copyParent: string;
  copyOffice: string;
  copyCashier: string;
};

export const emptyInvoicePrint: InvoicePrint = {
  invoiceType: "slip",
  showParent: true,
  showCashier: true,
  showOffice: true,
  signatureParent: "Parent/Student",
  signatureCashier: "Casier",
  signatureOfficer: "Officer",
  showSignatureParent: true,
  showSignatureCashier: true,
  showSignatureOfficer: true,
  copyParent: "Parent/Student",
  copyOffice: "Office",
  copyCashier: "Casier",
};

export const invoiceSignatureFields = [
  { text: "signatureParent", show: "showSignatureParent" },
  { text: "signatureCashier", show: "showSignatureCashier" },
  { text: "signatureOfficer", show: "showSignatureOfficer" },
] as const;

export const invoiceCopyFields = [
  { key: "copyParent", show: "showParent", signature: "signatureParent", showSignature: "showSignatureParent" },
  { key: "copyOffice", show: "showOffice", signature: "signatureOfficer", showSignature: "showSignatureOfficer" },
  { key: "copyCashier", show: "showCashier", signature: "signatureCashier", showSignature: "showSignatureCashier" },
] as const;

export function invoiceCopies(settings: InvoicePrint) {
  return invoiceCopyFields
    .filter((field) => settings[field.show])
    .map((field) => ({
      key: field.key,
      label: settings[field.key],
      signature: settings[field.signature],
      showSignature: settings[field.showSignature],
    }));
}
