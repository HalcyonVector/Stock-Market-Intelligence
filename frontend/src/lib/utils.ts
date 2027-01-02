import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function pct(n: number) {
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

/** Count with its noun, e.g. counted(1, "stock") -> "1 stock". */
export function counted(n: number, noun: string) {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

export function scoreColor(v: number) {
  if (v >= 70) return "text-emerald-400";
  if (v >= 45) return "text-amber-400";
  return "text-crimson-400";
}

export function changeColor(n: number) {
  return n >= 0 ? "text-emerald-400" : "text-crimson-400";
}

/** Currency symbol for a ticker: NSE/BSE listings trade in rupees. */
export function currencySymbol(symbol?: string) {
  // Accepts a ticker ("TCS.NS") or a currency code from the API ("INR").
  // Tracked NSE stocks have no suffix, so prefer passing the quote's currency.
  return symbol && (symbol === "INR" || /\.(NS|BO)$/i.test(symbol)) ? "₹" : "$";
}

const CURRENCY_SIGNS: Record<string, string> = { INR: "₹", USD: "$" };

/** Amount in a currency given by its code, e.g. amount(7.01, "CNY") -> "CNY 7.01".
 *  No sign while the code is unknown: a bare number beats a wrong currency. */
export function amount(value: number | null | undefined, code?: string | null, digits = 2) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const sign = code ? (CURRENCY_SIGNS[code] ?? `${code} `) : "";
  return `${Number(value) < 0 ? "-" : ""}${sign}${Math.abs(Number(value)).toFixed(digits)}`;
}

/** Digits grouped the way the currency is written, whatever the visitor's browser is set to:
 *  1,00,000 for rupees and 100,000 for dollars. Takes a code ("INR") or a sign ("₹"). */
export function groupDigits(value: number, currency: string, maxDigits = 2) {
  const locale = currency === "INR" || currency === "₹" ? "en-IN" : "en-US";
  return value.toLocaleString(locale, { maximumFractionDigits: maxDigits });
}

/** Like amount(), shortened for company-sized figures: "$5.0T", "₹812.4B", "$640M". */
export function bigAmount(value: number | null | undefined, code?: string | null) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const size = Math.abs(Number(value));
  if (size >= 1e12) return `${amount(value / 1e12, code, 1)}T`;
  if (size >= 1e9) return `${amount(value / 1e9, code, 1)}B`;
  if (size >= 1e6) return `${amount(value / 1e6, code, 0)}M`;
  return amount(value, code, 0);
}

/** Price with the right currency symbol, e.g. money(2950.4, "RELIANCE.NS") -> "₹2950.40". */
export function money(price: number | null | undefined, symbol?: string, digits = 2) {
  if (price == null || Number.isNaN(price)) return "—";
  return `${currencySymbol(symbol)}${price.toFixed(digits)}`;
}

/** "2026-01-05" as "5 Jan", for chart axes. */
export function shortDay(date: string) {
  const day = new Date(`${String(date).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return String(date);
  return day.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
