"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";

/** "18:33", with the day in front unless it was written today. */
function writtenAt(iso: string) {
  const when = new Date(iso);
  const time = when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (when.toDateString() === new Date().toDateString()) return time;
  return `${time} on ${when.toLocaleDateString([], { weekday: "long" })}`;
}

export function MarketBriefing() {
  const market = useMarket();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["briefing", market],
    queryFn: () => api.briefing(market),
    // When the briefing is still pending (placeholder), poll faster (5s) so
    // the card updates as soon as the AI finishes generating.
    refetchInterval: (query) => (query.state.data?.pending ? 5_000 : 30_000),
  });

  // Phones show the first six lines; the rest is a tap away.
  const [full, setFull] = useState(false);
  const long = (data?.briefing?.length ?? 0) > 280;

  // The server keeps one summary for up to a day, so show when it was written,
  // not when this browser last asked for it.
  const generatedAt =
    data?.briefing && data?.generated_at && !data.pending ? writtenAt(data.generated_at) : null;

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      span="col-span-12 lg:col-span-7"
      className="h-full bg-gradient-to-br from-clay-800 to-base-900"
      title="The market in words"
      subtitle="Written by AI from the movers, sectors and scores"
    >
      <div className="relative flex flex-1 flex-col">
        <div className="flex flex-1 flex-col">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className="h-4 animate-pulse rounded-lg bg-white/[0.04]"
                  style={{ width: `${100 - i * 15}%` }}
                />
              ))}
            </div>
          ) : data?.briefing ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <p
                className={cn(
                  "max-w-[72ch] text-[15px] leading-relaxed text-ink-50",
                  !full && long && "max-lg:line-clamp-6",
                )}
              >
                {data.briefing}
              </p>
              {long && (
                <button
                  onClick={() => setFull((v) => !v)}
                  aria-expanded={full}
                  className="mt-2 text-xs font-medium text-clay-300 hover:text-clay-200 lg:hidden"
                >
                  {full ? "Show less" : "Read more"}
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-3 py-4"
            >
              <span className="text-sm text-ink-200">Writing today&apos;s summary...</span>
            </motion.div>
          )}

          {/* Generated at timestamp */}
          {generatedAt && !isLoading && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.6 }}
              className="mt-auto pt-4 text-xs text-ink-200"
            >
              Written at {generatedAt}
            </motion.p>
          )}
        </div>
      </div>
    </BentoCard>
  );
}
