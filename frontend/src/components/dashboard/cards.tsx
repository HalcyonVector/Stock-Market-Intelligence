import { MarketBriefing } from "./MarketBriefing";
import { FearGreedGauge } from "./FearGreedGauge";
import { MoversList } from "./MoversList";
import { OpportunityRadar } from "./OpportunityRadar";
import { SectorHeatmap } from "./SectorHeatmap";
import { SentimentTrends } from "./SentimentTrends";
import { LiveFeed } from "./LiveFeed";
import { NewsCarousel } from "./NewsCarousel";
import { TopAnalystsPicks } from "./TopAnalystsPicks";
import { EconomicCalendar } from "./EconomicCalendar";
import { InsiderActivity } from "./InsiderActivity";
import { EarningsCalendar } from "./EarningsCalendar";
import { GlobalCues } from "./GlobalCues";

export const CARDS = [
  { id: "movers", label: "Market Movers", C: MoversList },
  { id: "radar", label: "Highest Scores", C: OpportunityRadar },
  { id: "sectors", label: "Sectors Today", C: SectorHeatmap },
  { id: "feargreed", label: "Fear and Greed", C: FearGreedGauge },
  { id: "cues", label: "Global Cues", C: GlobalCues },
  { id: "briefing", label: "AI Briefing", C: MarketBriefing },
  { id: "news", label: "News", C: NewsCarousel },
  { id: "analysts", label: "Analyst Consensus", C: TopAnalystsPicks },
  { id: "economic", label: "Economic Calendar", C: EconomicCalendar },
  { id: "earnings", label: "Upcoming Earnings", C: EarningsCalendar },
  { id: "sentiment", label: "Retail Sentiment", C: SentimentTrends },
  { id: "livefeed", label: "Unusual Activity", C: LiveFeed },
  { id: "insider", label: "Insider Activity", C: InsiderActivity },
] as const;

export type CardId = (typeof CARDS)[number]["id"];

// Shown by default under the charts. Everything else is one click away under
// Customize.
export const DEFAULT_SHOWN: CardId[] = [
  "movers",
  "radar",
  "sectors",
  "feargreed",
  "cues",
  "briefing",
  "news",
  "analysts",
  "economic",
  "earnings",
  "insider",
];

export const SHOWN_KEY = "si_dashboard_cards";
export const ORDER_KEY = "si_dashboard_order";
export const DEFAULT_ORDER: CardId[] = CARDS.map((c) => c.id);

/** Saved order, with any card added since appended in its default place. */
export function loadOrder(): CardId[] {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    if (raw) {
      const known = new Set<string>(DEFAULT_ORDER);
      const saved = (JSON.parse(raw) as string[]).filter((id): id is CardId => known.has(id));
      return [...saved, ...DEFAULT_ORDER.filter((id) => !saved.includes(id))];
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_ORDER;
}
const LEGACY_HIDDEN_KEY = "si_hidden_cards";

export function loadShown(): Set<CardId> {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    if (raw) return new Set(JSON.parse(raw));
    // Someone who customised the old dashboard keeps their choice.
    const legacy = localStorage.getItem(LEGACY_HIDDEN_KEY);
    if (legacy) {
      const hidden = new Set<string>(JSON.parse(legacy));
      return new Set(
        CARDS.map((c) => c.id).filter(
          (id) => !hidden.has(id) && id !== "cues" && id !== "earnings",
        ),
      );
    }
  } catch {
    /* ignore */
  }
  return new Set(DEFAULT_SHOWN);
}
