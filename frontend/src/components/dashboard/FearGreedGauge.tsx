"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fearGreed, fearGreedLabel } from "@/lib/fearGreed";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";

/** A ruler from fear to greed, with the readings that make up the score hung below it. */
export function FearGreedGauge() {
  const market = useMarket();
  const {
    data: movers,
    dataUpdatedAt,
    isError,
    refetch,
  } = useQuery({ queryKey: ["movers", market], queryFn: () => api.movers(market) });
  const { data: trending } = useQuery({
    queryKey: ["trending", market],
    queryFn: () => api.trending(market),
  });
  const { score, breadth, momentum, sentiment } = fearGreed(movers, trending);
  const parts = [
    { name: "Breadth", value: breadth, hint: "share of today's big movers that rose" },
    { name: "Momentum", value: momentum, hint: "whether the rises or the falls were larger" },
    { name: "Sentiment", value: sentiment, hint: "tone of recent retail posts" },
  ];

  return (
    <BentoCard
      error={isError && !movers}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      title="Fear and greed"
      subtitle="Breadth, momentum and retail sentiment"
    >
      <div
        className="relative mt-8"
        role="img"
        aria-label={`${score} of 100, ${fearGreedLabel(score)}`}
      >
        <div
          className="absolute bottom-full mb-1 flex -translate-x-1/2 flex-col items-center"
          style={{ left: `${Math.max(4, Math.min(96, score))}%` }}
        >
          <span className="font-mono text-3xl font-bold leading-none text-ink-50">{score}</span>
          <span className="mt-1 h-0 w-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-clay-300" />
        </div>
        <div className="h-5 bg-gradient-to-r from-[#e0573a] via-[#8a6450] to-[#55b87a]" />
      </div>
      <div className="mt-1 flex justify-between text-xs text-ink-300">
        <span>Fear</span>
        <span className="text-sm font-semibold text-ink-50">{fearGreedLabel(score)}</span>
        <span>Greed</span>
      </div>
      <dl className="mt-4">
        {parts.map((p) => (
          <div
            key={p.name}
            className="grid grid-cols-[84px_1fr_auto] items-baseline gap-2 border-t border-base-700 py-1.5 text-[13px]"
          >
            <dt className="font-medium">{p.name}</dt>
            <dd className="text-xs text-ink-400">{p.hint}</dd>
            <dd className="font-mono font-semibold">{p.value ?? "no data"}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-ink-400">
        A rough gauge from today&apos;s movers, not a market index.
      </p>
    </BentoCard>
  );
}
