"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Landmark,
  Briefcase,
  TrendingUp,
  BarChart3,
  ShoppingCart,
  Factory,
  Home,
  CalendarDays,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

const IMPACT_STYLES = {
  high: "text-crimson-300",
  medium: "text-amber-300",
  low: "text-ink-400",
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  monetary_policy: Landmark,
  employment: Briefcase,
  inflation: TrendingUp,
  growth: BarChart3,
  consumer: ShoppingCart,
  manufacturing: Factory,
  housing: Home,
};

function CategoryIcon({ category }: { category: string }) {
  const Icon = CATEGORY_ICONS[category] ?? CalendarDays;
  return <Icon size={12} className="shrink-0 text-ink-500" aria-hidden />;
}

export function EconomicCalendar() {
  const { data, isLoading, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["economicCalendar"],
    queryFn: () => api.economicCalendar(),
    staleTime: 60 * 60 * 1000,
  });

  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const events = data?.events ?? [];

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      span="col-span-12 lg:col-span-4"
      title="Economic Calendar"
      subtitle={
        data?.baseline_sp500_move != null
          ? `US releases, next 60 days, S&P moves ±${data.baseline_sp500_move}% on a typical day`
          : "US data releases and Fed meetings ahead"
      }
    >
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <p className="text-xs text-ink-500 py-8 text-center">No upcoming events</p>
      ) : (
        <div className="">
          {events.map((e: any, i: number) => {
            const impact =
              IMPACT_STYLES[e.impact as keyof typeof IMPACT_STYLES] || IMPACT_STYLES.low;
            const isExpanded = expandedIdx === i;

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: i * 0.04 }}
                onClick={() => setExpandedIdx(isExpanded ? null : i)}
                className="group cursor-pointer"
              >
                <div
                  className={cn(
                    "relative overflow-hidden",
                    "hover:bg-white/[0.04]",
                    isExpanded && "bg-white/[0.03]",
                  )}
                >
                  <div className="border-t border-base-700 py-2">
                    {/* Top row: name + impact + countdown */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <CategoryIcon category={e.category} />
                        <span className="text-xs text-ink-100 font-medium truncate">{e.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className={cn("text-xs", impact)}>{e.impact} impact</span>
                        <span
                          className={cn(
                            "font-mono text-[11px] font-bold",
                            e.days_until <= 2
                              ? "text-crimson-400"
                              : e.days_until <= 7
                                ? "text-amber-400"
                                : "text-ink-500",
                          )}
                        >
                          {e.days_until === 0
                            ? "Today"
                            : e.days_until === 1
                              ? "1d"
                              : `${e.days_until}d`}
                        </span>
                      </div>
                    </div>

                    {/* Date, and how the S&P actually moved on past release days */}
                    <p className="mt-0.5 font-mono text-[11px] text-ink-500">
                      {new Date(e.date ?? e.estimated_date).toLocaleDateString(undefined, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        timeZone: "UTC",
                      })}
                      {e.estimated && (
                        <span
                          className="text-amber-300/80"
                          title="No official schedule available; approximate date"
                        >
                          , estimated
                        </span>
                      )}
                      {e.avg_sp500_move != null && (
                        <span
                          title={`Mean absolute S&P 500 (SPY) daily move on the last ${e.sample_days} release days`}
                        >
                          , S&P usually moves ±
                          <span
                            className={cn(
                              data?.baseline_sp500_move != null &&
                                e.avg_sp500_move > data.baseline_sp500_move * 1.15
                                ? "text-amber-300"
                                : "text-ink-300",
                            )}
                          >
                            {e.avg_sp500_move}%
                          </span>
                        </span>
                      )}
                    </p>

                    {/* Expandable description */}
                    <AnimatePresence>
                      {isExpanded && e.description && (
                        <motion.p
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="text-[11px] text-ink-500 mt-1 leading-relaxed overflow-hidden"
                        >
                          {e.description}
                          {e.date_source && (
                            <span className="mt-0.5 block text-ink-600">Date: {e.date_source}</span>
                          )}
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
      {data?.missing_releases && (
        <p className="mt-auto pt-2 text-[11px] text-ink-500">
          Showing Fed meetings only. CPI, jobs, GDP and other release dates appear once the server
          has a free FRED API key.
        </p>
      )}
    </BentoCard>
  );
}
