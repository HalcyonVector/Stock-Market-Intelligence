/** Money formatting and the labels and colours for risk and liquidity. */

/* ── Helpers ─────────────────────────────────────────────────────── */
export const fmt = (n: number, cur: string) =>
  cur === "₹"
    ? `₹${n >= 1e7 ? (n / 1e7).toFixed(2) + " Cr" : n >= 1e5 ? (n / 1e5).toFixed(2) + " L" : n.toLocaleString("en-IN")}`
    : `$${n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n.toLocaleString("en-US")}`;

export const RISK_COLORS: Record<string, string> = {
  zero: "text-emerald-400",
  very_low: "text-green-400",
  low: "text-lime-400",
  low_to_medium: "text-yellow-400",
  medium: "text-orange-400",
};
export const RISK_BG: Record<string, string> = {
  zero: "bg-emerald-500/10 border-emerald-500/20",
  very_low: "bg-green-500/10 border-green-500/20",
  low: "bg-lime-500/10 border-lime-500/20",
  low_to_medium: "bg-yellow-500/10 border-yellow-500/20",
  medium: "bg-orange-500/10 border-orange-500/20",
};
export const RISK_LABELS: Record<string, string> = {
  zero: "Zero Risk",
  very_low: "Very Low",
  low: "Low Risk",
  low_to_medium: "Low-Med",
  medium: "Medium",
};
export const LIQUIDITY_LABELS: Record<string, string> = {
  very_high: "Anytime",
  high: "Easy exit",
  medium: "Some notice",
  low: "Locked-in",
  very_low: "Long lock-in",
};
export const LIQUIDITY_COLORS: Record<string, string> = {
  very_high: "text-blue-400",
  high: "text-cyan-400",
  medium: "text-yellow-400",
  low: "text-orange-400",
  very_low: "text-red-400",
};
