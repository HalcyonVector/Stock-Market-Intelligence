"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";

export function MarketBriefing() {
  const market = useMarket();
  const { data, isLoading, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["briefing", market],
    queryFn: () => api.briefing(market),
    // When the briefing is still pending (placeholder), poll faster (5s) so
    // the card updates as soon as the AI finishes generating.
    refetchInterval: (query) => (query.state.data?.pending ? 5_000 : 30_000),
  });

  // Phones show the first six lines; the rest is a tap away.
  const [full, setFull] = useState(false);
  const long = (data?.briefing?.length ?? 0) > 280;

  // Use the server's timestamp: the old code printed the browser's current
  // time, which looked fresh even when the briefing was hours old.
  const generatedAt =
    data?.briefing && data?.generated_at
      ? new Date(data.generated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : null;

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      span="col-span-12 lg:col-span-7"
      className="h-full bg-gradient-to-br from-[#8d1023] to-[#3a0a12]"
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
              Generated at {generatedAt}
            </motion.p>
          )}
        </div>
      </div>
    </BentoCard>
  );
}
