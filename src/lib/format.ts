const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatYearMonth(ym: string): string {
  if (ym === "present") return "Present";
  const [year, monthStr] = ym.split("-");
  const monthIdx = Number(monthStr) - 1;
  const monthName = MONTHS[monthIdx];
  if (!monthName || !year) return ym;
  return `${monthName} ${year}`;
}

export function formatDateRange(start: string, end: string): string {
  return `${formatYearMonth(start)} – ${formatYearMonth(end)}`;
}
