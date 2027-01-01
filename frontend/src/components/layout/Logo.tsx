import Link from "next/link";

export function Logo() {
  return (
    <Link
      href="/"
      aria-label="StockIntel home"
      className="text-xl font-extrabold tracking-tight text-clay-400"
    >
      StockIntel
    </Link>
  );
}
