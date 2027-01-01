"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

function formatValue(v: number | null | undefined): string {
  if (v == null) return "n/a";
  if (v >= 1_000_000) return "$" + (v / 1_000_000).toFixed(1) + "M";
  if (v >= 1_000) return "$" + (v / 1_000).toFixed(0) + "K";
  return "$" + v.toFixed(0);
}

function formatShares(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

export function InsiderActivity() {
  const { data, isLoading, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["insider-activity"],
    queryFn: () => api.insiderActivity(),
    staleTime: 10 * 60 * 1000,
  });

  const items = (data ?? []).slice(0, 12);

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      span="col-span-12 lg:col-span-4"
      title="Insider trades"
      subtitle="US insider filings (SEC Form 4), last 90 days"
    >
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-9 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs leading-relaxed text-ink-500">
          No insider filings found for the stocks checked so far. The list fills in over a few hours
          as each tracked US stock is checked; Indian companies don&apos;t file Form 4.
        </p>
      ) : (
        <div>
          {items.map((t: any, i: number) => {
            const kind: string = t.kind ?? t.transaction_type;
            const isBuy = kind === "Buy";
            const isSell = kind === "Sell";
            return (
              <motion.div
                key={`${t.symbol}-${t.name}-${i}`}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
              >
                <Link
                  href={`/stock/${t.symbol}`}
                  className="group flex items-center gap-2 border-t border-base-700 py-1.5"
                >
                  {/* Symbol */}
                  <span className="font-mono text-[12px] font-bold text-ink-100 min-w-[50px] group-hover:text-clay-300 transition-colors">
                    {t.symbol}
                  </span>

                  {/* Name + title */}
                  <div className="flex-1 min-w-0">
                    <span className="block truncate text-[11px] text-ink-300">{t.name}</span>
                    <span className="block truncate text-[11px] text-ink-500">
                      {t.label ?? kind}
                      {t.date
                        ? `, ${new Date(t.date + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" })}`
                        : ""}
                      {t.sample ? ", sample" : ""}
                    </span>
                  </div>

                  {/* Shares */}
                  <span className="text-[11px] font-mono text-ink-500 min-w-[32px] text-right">
                    {formatShares(t.shares ?? 0)}
                  </span>

                  {/* Value pill */}
                  <span
                    className={cn(
                      "flex-shrink-0 text-[13px] font-semibold",
                      isBuy ? "text-emerald-400" : isSell ? "text-crimson-400" : "text-ink-400",
                    )}
                    title={
                      t.value == null
                        ? "No price on this filing (grants and exercises often have none)"
                        : undefined
                    }
                  >
                    {formatValue(t.value ?? 0)}
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </BentoCard>
  );
}
