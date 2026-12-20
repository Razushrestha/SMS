export const PAYROLL_MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export function payrollYears() {
  const now = new Date().getFullYear();
  return Array.from({ length: 8 }, (_, index) => String(now - index + 1));
}

export function payrollMonthValue() {
  return String(new Date().getMonth() + 1).padStart(2, "0");
}

export function payrollYearValue() {
  return String(new Date().getFullYear());
}

export function payrollMonthLabel(month: string) {
  const [year, number] = month.split("-");
  const name = PAYROLL_MONTHS.find((item) => item.value === number)?.label ?? number;
  return `${name} ${year}`;
}
