"use client";
import { MARKETS, useMarket, useSetMarket } from "@/lib/market";
import { Segmented } from "./Segmented";

/** Global / US / India. `compact` is the version in the phone header. */
export function MarketSwitch({ compact = false }: { compact?: boolean }) {
  const market = useMarket();
  const setMarket = useSetMarket();
  return (
    <Segmented
      label="Market"
      options={MARKETS}
      value={market}
      onPick={setMarket}
      className={compact ? "[&>button]:py-2" : undefined}
    />
  );
}
