/** Goals kept in the browser, and what each needs per month. */

/* ── 4. Saved goals (this browser only) ──────────────────────────── */
export type Goal = {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline: string;
  rate: number;
  cur: string;
};
export const GOALS_KEY = "si_goals";

export function loadGoals(): Goal[] {
  try {
    return JSON.parse(window.localStorage.getItem(GOALS_KEY) || "[]");
  } catch {
    return [];
  }
}

export function monthsUntil(deadline: string): number {
  const [y, m] = deadline.split("-").map(Number);
  const now = new Date();
  return Math.max(1, (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth()));
}

/** Monthly amount needed to reach `target` from `saved` in `months` at `rate`%/yr. */
export function requiredMonthly(target: number, saved: number, months: number, rate: number) {
  const r = rate / 100 / 12;
  const fvSaved = saved * Math.pow(1 + r, months);
  const gap = target - fvSaved;
  if (gap <= 0) return 0;
  if (r === 0) return gap / months;
  return gap / (((Math.pow(1 + r, months) - 1) / r) * (1 + r));
}
