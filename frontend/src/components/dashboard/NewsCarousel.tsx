"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

const PER_PAGE = 6;

export function NewsCarousel() {
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["news"],
    queryFn: () => api.news(30),
  });
  const items = data ?? [];
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(items.length / PER_PAGE));
  const visible = items.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      span="col-span-12 lg:col-span-4"
      title="News"
      action={
        items.length > PER_PAGE ? (
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-mono text-ink-500 tabular-nums">
              {page + 1}/{totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                page === 0
                  ? "border-white/5 text-ink-500/30 cursor-not-allowed"
                  : "border-white/10 text-ink-300 hover:border-clay-500/30 hover:text-clay-300",
              )}
            >
              <ChevronLeft size={12} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                page >= totalPages - 1
                  ? "border-white/5 text-ink-500/30 cursor-not-allowed"
                  : "border-white/10 text-ink-300 hover:border-clay-500/30 hover:text-clay-300",
              )}
            >
              <ChevronRight size={12} />
            </button>
          </div>
        ) : null
      }
    >
      {visible.length === 0 ? (
        <p className="text-xs text-ink-500 py-4 text-center">
          {data ? "No headlines right now." : "Loading news feed..."}
        </p>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.2 }}
          >
            {visible.map((item: any, i: number) => (
              <div key={`${item.url}-${i}`}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex gap-3 border-t border-base-700 py-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium leading-snug text-ink-100 transition-colors group-hover:text-clay-300 line-clamp-2">
                      {item.headline}
                      <ExternalLink
                        size={10}
                        className="ml-1 inline-block -translate-y-px opacity-0 transition-opacity group-hover:opacity-70"
                      />
                    </h4>
                    {item.summary && (
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500 line-clamp-1">
                        {item.summary}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-500">
                      <span className="font-medium">{item.source}</span>

                      <span>
                        {new Date(item.published_at).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      {item.symbol && (
                        <>
                          <span className="font-mono font-medium text-clay-300">{item.symbol}</span>
                        </>
                      )}
                    </div>
                  </div>
                </a>
              </div>
            ))}
          </motion.div>
        </AnimatePresence>
      )}
    </BentoCard>
  );
}
