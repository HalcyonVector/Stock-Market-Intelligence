"use client";

/** Says when the rates were last checked. */
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

/** Banner on the instruments tab: says when the official rates expire, and
 *  warns once they're past that date. */
export function RatesNotice({ asOf, validUntil }: { asOf?: string; validUntil?: string }) {
  if (!asOf || !validUntil) return null;
  const stale = new Date() > new Date(`${validUntil}T23:59:59+05:30`);
  const until = new Date(`${validUntil}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-xl border px-3 py-2 text-xs",
        stale
          ? "border-amber-500/30 bg-amber-500/10 text-amber-200"
          : "border-white/10 bg-white/5 text-ink-400",
      )}
    >
      <Info size={14} className="mt-0.5 shrink-0" />
      {stale ? (
        <span>
          Government small-savings rates shown are for {asOf} and may have changed since {until}.
          Check the latest quarter&apos;s rates on the India Post or your bank&apos;s site before
          investing.
        </span>
      ) : (
        <span>
          Government small-savings rates are official for {asOf} (valid until {until}). Bank and
          fund rates are market estimates.
        </span>
      )}
    </div>
  );
}
