export const timezones = [
  "Asia/Kathmandu",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Colombo",
  "Asia/Dubai",
  "Asia/Qatar",
  "Asia/Riyadh",
  "Asia/Singapore",
  "Asia/Kuala_Lumpur",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "UTC",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Toronto",
  "Australia/Sydney",
];

export const currencies = [
  { code: "USD", name: "Dollars (USD)", symbol: "$" },
  { code: "NPR", name: "Nepalese Rupee (NPR)", symbol: "Rs" },
  { code: "INR", name: "Indian Rupee (INR)", symbol: "₹" },
  { code: "PKR", name: "Pakistani Rupee (PKR)", symbol: "Rs" },
  { code: "BDT", name: "Bangladeshi Taka (BDT)", symbol: "৳" },
  { code: "AED", name: "UAE Dirham (AED)", symbol: "د.إ" },
  { code: "SAR", name: "Saudi Riyal (SAR)", symbol: "﷼" },
  { code: "GBP", name: "Pound Sterling (GBP)", symbol: "£" },
  { code: "EUR", name: "Euro (EUR)", symbol: "€" },
  { code: "AUD", name: "Australian Dollar (AUD)", symbol: "A$" },
  { code: "CAD", name: "Canadian Dollar (CAD)", symbol: "C$" },
];

export function currencyByCode(code: string) {
  return currencies.find((item) => item.code === code);
}
