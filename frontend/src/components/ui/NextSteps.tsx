import Link from "next/link";

type Step = "compare" | "test" | "portfolio" | "alert" | "paper";

const list = (symbols: string[], max: number) =>
  symbols.slice(0, max).map(encodeURIComponent).join(",");

/** How each tool opens on the stocks in hand, and how many it can take. */
const STEPS: Record<Step, { min: number; label: string; href: (s: string[]) => string }> = {
  compare: { min: 2, label: "Compare", href: (s) => `/compare?s=${list(s, 6)}` },
  test: { min: 1, label: "Test a strategy", href: (s) => `/backtest?symbol=${list(s, 1)}` },
  portfolio: { min: 3, label: "Build a portfolio", href: (s) => `/portfolio?s=${list(s, 15)}` },
  alert: { min: 1, label: "Set an alert", href: (s) => `/alerts?symbol=${list(s, 1)}` },
  paper: { min: 1, label: "Paper trade", href: (s) => `/paper?symbol=${list(s, 1)}` },
};

/** Links that carry the stocks on this page into the other tools. */
export function NextSteps({ symbols, steps }: { symbols: string[]; steps: Step[] }) {
  return steps
    .filter((id) => symbols.length >= STEPS[id].min)
    .map((id) => (
      <Link key={id} href={STEPS[id].href(symbols)} className="btn">
        {STEPS[id].label}
      </Link>
    ));
}
