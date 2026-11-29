export type CategoryId =
  | "boende"
  | "mat"
  | "transport"
  | "noje"
  | "halsa"
  | "prenumerationer"
  | "sparande"
  | "ovrigt";

export const CATEGORIES: { id: CategoryId; label: string; color: string }[] = [
  { id: "boende", label: "Boende", color: "var(--chart-1)" },
  { id: "mat", label: "Mat", color: "var(--chart-2)" },
  { id: "transport", label: "Transport", color: "var(--chart-3)" },
  { id: "noje", label: "Nöje", color: "var(--chart-4)" },
  { id: "halsa", label: "Hälsa", color: "var(--chart-5)" },
  { id: "prenumerationer", label: "Prenumerationer", color: "var(--chart-6)" },
  { id: "sparande", label: "Sparande", color: "var(--chart-7)" },
  { id: "ovrigt", label: "Övrigt", color: "var(--chart-8)" },
];

const FALLBACK_CATEGORY = { id: "ovrigt" as CategoryId, label: "Övrigt", color: "var(--chart-8)" };

/** Rows with this category count as extra income instead of an expense. */
export const INCOME_CATEGORY = "inkomst";

const INCOME_CATEGORY_META = {
  id: "ovrigt" as CategoryId,
  label: "Extra inkomst",
  color: "var(--income)",
};

export function categoryOf(id: string): { id: CategoryId; label: string; color: string } {
  if (id === INCOME_CATEGORY) return INCOME_CATEGORY_META;
  return CATEGORIES.find((c) => c.id === id) ?? FALLBACK_CATEGORY;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function parseAmount(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (!value) return 0;
  const cleaned = String(value).replace(/\s/g, "").replace(/kr/gi, "").replace(",", ".");
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

/** Try to split a quick-entry line like "Hyra 8500" into name + amount. */
export function parseQuickEntry(input: string): { name: string; amount: number } | null {
  const match = input.trim().match(/^(.*?)[\s:]*([+-]?[\d\s.,]+)\s*(kr)?$/i);
  if (!match || !match[1]?.trim()) return null;
  const raw = (match[2] ?? "").trim();
  const amount = parseSignedAmount(raw);
  if (!amount) return null;
  return { name: match[1].trim().replace(/[\s:+-]+$/, "").trim() || match[1].trim(), amount };
}

/**
 * Belopp lagras med utgiftstecken: positivt = utgift, negativt = pengar in.
 * Användaren skriver "+1200" för pengar in och "400"/"-400" för en utgift.
 */
export function parseSignedAmount(text: string): number {
  const value = Math.abs(parseAmount(text));
  return text.trim().startsWith("+") ? -value : value;
}

/** Visar lagrat belopp som användaren skrev det: utgift "400", inkomst "+1200". */
export function formatSignedAmount(stored: number): string {
  const n = Number(stored);
  if (!n) return "";
  return n < 0 ? `+${Math.abs(n)}` : String(n);
}

/** Positivt = utgift, negativt = pengar in. Äldre "inkomst"-rader räknas som pengar in. */
export function amountOf(e: { amount: number; category: string }): number {
  return e.category === INCOME_CATEGORY ? -Math.abs(Number(e.amount)) : Number(e.amount);
}

export type PaymentFilter = "all" | "unpaid" | "paid";
type PaymentRow = { amount: number; category: string; is_paid: boolean };

export function matchesPaymentFilter(row: PaymentRow, filter: PaymentFilter): boolean {
  if (filter === "all") return true;
  return amountOf(row) > 0 && row.is_paid === (filter === "paid");
}

/** Income and zero-value draft rows never count as bills. */
export function paymentSummary(rows: PaymentRow[]) {
  return rows.reduce((summary, row) => {
    const amount = amountOf(row);
    if (amount <= 0) return summary;
    summary.count += 1;
    if (row.is_paid) {
      summary.paid += amount;
      summary.paidCount += 1;
    } else summary.unpaid += amount;
    return summary;
  }, { paid: 0, unpaid: 0, count: 0, paidCount: 0 });
}




/** First day of a month as an ISO date string (YYYY-MM-01). */
export function monthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export function currentMonthKey(): string {
  return monthKey(new Date());
}

export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  return monthKey(new Date((y ?? 1970), (m ?? 1) - 1 + delta, 1));
}

export function formatMonthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const label = new Intl.DateTimeFormat("sv-SE", {
    month: "long",
    year: "numeric",
  }).format(new Date((y ?? 1970), (m ?? 1) - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Days remaining in the month (including today) — 0 for past months, full length for future. */
export function daysLeftInMonth(key: string, now = new Date()): number {
  const [y, m] = key.split("-").map(Number);
  const year = y ?? now.getFullYear();
  const month = (m ?? 1) - 1;
  const total = new Date(year, month + 1, 0).getDate();
  const isCurrent = now.getFullYear() === year && now.getMonth() === month;
  if (isCurrent) return total - now.getDate() + 1;
  const isPast = new Date(year, month, 1) < new Date(now.getFullYear(), now.getMonth(), 1);
  return isPast ? 0 : total;
}
