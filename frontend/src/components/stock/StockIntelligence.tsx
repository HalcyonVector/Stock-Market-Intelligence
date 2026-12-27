"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ExternalLink, TrendingUp, TrendingDown } from "lucide-react";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";
import { PriceChart } from "./PriceChart";
import { WhyMovingCard } from "./WhyMovingCard";
import { TechnicalIndicators } from "./TechnicalIndicators";
import { FundamentalsCard } from "./FundamentalsCard";
import { DeepResearch } from "./DeepResearch";
import { PriceForecast } from "./PriceForecast";
import { StockActions } from "./StockActions";
import { SourceBadge } from "@/components/ui/SourceBadge";
import { RiskProfile } from "./RiskProfile";
import { Term } from "@/components/ui/Term";
import { pct, changeColor, cn, money, currencySymbol } from "@/lib/utils";

export function StockIntelligence({ symbol }: { symbol: string }) {
  const market = useMarket();
  const { data } = useQuery({ queryKey: ["stock", symbol], queryFn: () => api.stock(symbol) });
  const { data: movers } = useQuery({
    queryKey: ["movers", market],
    queryFn: () => api.movers(market),
  });
  const q = data?.quote;
  const p = data?.profile;

  // Related stocks: same sector from the (edge-cached) heatmap snapshot when we
  // can find one; otherwise fall back to today's movers.
  const { data: heatmap } = useQuery({
    queryKey: ["heatmap"],
    queryFn: api.heatmap,
    staleTime: 30 * 60 * 1000,
  });
  const sectors: Record<string, any[]> = heatmap?.sectors ?? {};
  const sectorName =
    Object.keys(sectors).find((k) => sectors[k].some((s: any) => s.symbol === symbol)) ??
    Object.keys(sectors).find(
      (k) => p?.sector && k.toLowerCase() === String(p.sector).toLowerCase(),
    );
  const sectorPeers = sectorName ? sectors[sectorName].filter((s: any) => s.symbol !== symbol) : [];
  const moverPeers = [...(movers?.gainers ?? []), ...(movers?.losers ?? [])].filter(
    (s: any) => s.symbol !== symbol,
  );
  const peers = (sectorPeers.length ? sectorPeers : moverPeers).slice(0, 6);
  const peersTitle = sectorPeers.length ? `Related · ${sectorName}` : "Today's Movers";

  const volRatio = q?.volume && q?.avg_volume ? (q.volume / q.avg_volume).toFixed(2) : null;

  return (
    <div className="space-y-4">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-100 transition"
      >
        <ArrowLeft size={14} /> Dashboard
      </Link>

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-5 backdrop-blur-xl">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-3xl font-bold">{symbol}</h1>
            {q && (
              <span
                className={cn(
                  "flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-mono",
                  q.change_pct >= 0
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "bg-crimson-600/10 text-crimson-400",
                )}
              >
                {q.change_pct >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {pct(q.change_pct)}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-ink-500">
            {[p?.name, p?.sector, p?.industry].filter(Boolean).join(" · ")}
          </p>
          <div className="mt-3">
            <StockActions symbol={symbol} />
          </div>
          <UpcomingEvents symbol={symbol} />
        </div>
        {q && (
          <div className="text-right">
            <p className="font-mono text-3xl font-bold">
              {q.currency} {q.price?.toFixed(2)}
            </p>
            {q.source === "mock" && (
              <p className="mt-1 flex items-center justify-end gap-1.5 text-[11px] text-sky-300/90">
                <SourceBadge source="mock" /> Live data unavailable
              </p>
            )}
            {q.source === "delayed" && (
              <p className="text-[11px] text-amber-300/80">
                Delayed intraday price · as of{" "}
                {new Date(q.ts).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
            )}
            {/* Daily-history quotes carry a midnight-UTC bar date instead of a live timestamp */}
            {q.source !== "mock" && q.ts && String(q.ts).includes("T00:00:00") && (
              <p className="text-[11px] text-amber-300/80">
                End-of-day close ·{" "}
                {new Date(q.ts).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  timeZone: "UTC",
                })}
              </p>
            )}
            <p className="text-xs text-ink-500">
              Change:{" "}
              <span className={changeColor(q.change)}>
                {q.change >= 0 ? "+" : ""}
                {q.change?.toFixed(2)}
              </span>
              {volRatio && (
                <span className="ml-2">
                  Vol:{" "}
                  <span
                    className={cn(
                      "font-mono",
                      parseFloat(volRatio) > 1.5 ? "text-crimson-400" : "text-ink-300",
                    )}
                  >
                    {volRatio}x
                  </span>
                </span>
              )}
            </p>
          </div>
        )}
      </div>

      <div className="bento">
        {/* Price chart */}
        <BentoCard span="col-span-12 lg:col-span-8" title="Price & Volume (90d)">
          <PriceChart symbol={symbol} currency={q?.currency} />
        </BentoCard>

        {/* Key metrics */}
        <BentoCard span="col-span-12 lg:col-span-4" title="Key Metrics">
          <dl className="space-y-1.5 text-xs">
            <Row k="Market" v={p?.market} />
            <Row k="Sector" v={p?.sector} />
            <Row k="Industry" v={p?.industry} />
            <Row
              k="Market Cap"
              v={
                q?.market_cap
                  ? `${currencySymbol(symbol)}${(Number(q.market_cap) / 1e9).toFixed(1)}B`
                  : "—"
              }
            />
            <Row k="Volume" v={q?.volume?.toLocaleString()} />
            <Row k="Avg Volume" v={q?.avg_volume?.toLocaleString()} />
          </dl>
        </BentoCard>

        {/* AI explanation */}
        <WhyMovingCard symbol={symbol} />

        {/* News */}
        <BentoCard span="col-span-12 lg:col-span-4" title="Recent News">
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {data && !data.news?.length && (
              <p className="p-2 text-xs text-ink-500">No recent headlines found for this stock.</p>
            )}
            {(data?.news ?? []).slice(0, 8).map((n: any, i: number) => (
              <a
                key={i}
                href={n.url}
                target="_blank"
                rel="noreferrer"
                className="group block rounded-lg p-2 transition hover:bg-white/5"
              >
                <p className="text-xs text-ink-100 group-hover:text-crimson-300 transition line-clamp-2">
                  {n.headline}
                  <ExternalLink
                    size={10}
                    className="ml-1 inline opacity-0 group-hover:opacity-100"
                  />
                </p>
                <p className="mt-0.5 text-[10px] text-ink-500">{n.source}</p>
              </a>
            ))}
          </div>
        </BentoCard>

        {/* Risk vs benchmark and sector */}
        <RiskProfile symbol={symbol} />

        {/* Technical indicators */}
        <TechnicalIndicators symbol={symbol} />

        {/* Fundamentals */}
        <FundamentalsCard symbol={symbol} />

        {/* ML Price Forecast */}
        <PriceForecast symbol={symbol} />

        {/* AI Deep Research */}
        <DeepResearch symbol={symbol} />

        {/* Peers */}
        <BentoCard span="col-span-12" title={peersTitle}>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 xl:grid-cols-6">
            {peers.map((peer: any) => (
              <Link
                key={peer.symbol}
                href={`/stock/${peer.symbol}`}
                className="rounded-xl border border-white/5 bg-black/20 p-3 transition hover:border-crimson-500/20"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-medium">{peer.symbol}</span>
                  <span className={cn("text-xs font-mono", changeColor(peer.change_pct))}>
                    {pct(peer.change_pct)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-500">
                  {money(peer.price, peer.currency ?? peer.symbol)}
                </p>
              </Link>
            ))}
          </div>
        </BentoCard>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: any }) {
  return (
    <div className="flex justify-between border-b border-white/[0.03] pb-1">
      <dt className="text-ink-500">
        <Term>{k}</Term>
      </dt>
      <dd className="font-mono text-ink-100">{v ?? "—"}</dd>
    </div>
  );
}

/** Next earnings / ex-dividend / dividend dates for this stock (synced daily). */
function UpcomingEvents({ symbol }: { symbol: string }) {
  const { data } = useQuery({
    queryKey: ["events", symbol],
    queryFn: () => api.events([symbol], 120),
    staleTime: 60 * 60_000,
  });
  const events: any[] = data?.events ?? [];
  if (!events.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {events.map((e) => (
        <span
          key={e.type}
          className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-ink-300"
          title={e.eps_estimate != null ? `EPS estimate ${e.eps_estimate}` : undefined}
        >
          {e.label}{" "}
          {e.days_until === 0
            ? "today"
            : e.days_until === 1
              ? "tomorrow"
              : `in ${e.days_until} days`}
          <span className="ml-1 text-ink-500">
            (
            {new Date(e.date + "T00:00:00").toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
            })}
            )
          </span>
        </span>
      ))}
    </div>
  );
}
