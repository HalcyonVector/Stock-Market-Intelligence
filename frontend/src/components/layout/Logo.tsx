import Link from "next/link";

/** The wordmark, or its initials where the collapsed menu has no room for it. */
export function Logo({ short = false }: { short?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="StockIntel home"
      className="text-xl font-extrabold tracking-tight text-clay-400"
    >
      {short ? "SI" : "StockIntel"}
    </Link>
  );
}
