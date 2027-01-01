"use client";
import { MARKETS, useMarket, useSetMarket } from "@/lib/market";
import { cn } from "@/lib/utils";

/** Global / US / India. `compact` is the smaller version in the phone header. */
export function MarketSwitch({ compact = false }: { compact?: boolean }) {
  const market = useMarket();
  const setMarket = useSetMarket();
  return (
    <div
      role="radiogroup"
      aria-label="Market"
      className={cn("flex", compact ? "text-xs" : "text-[13px]")}
    >
      {MARKETS.map((m) => (
        <button
          key={m.id}
          role="radio"
          aria-checked={market === m.id}
          title={m.title}
          onClick={() => setMarket(m.id)}
          className={cn(
            "flex-1 whitespace-nowrap border-b-2",
            compact ? "px-2 py-1.5" : "px-2 py-1",
            market === m.id
              ? "border-clay-400 font-semibold text-ink-50"
              : "border-transparent text-ink-400 hover:text-ink-100",
          )}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
