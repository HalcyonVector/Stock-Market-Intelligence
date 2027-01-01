/** The rough 0 to 100 gauge shown in the strip and on the Fear & Greed card. */
export type FearGreed = {
  score: number;
  breadth: number;
  momentum: number;
  /** Null when there are no real posts to read. */
  sentiment: number | null;
};

const averageSize = (rows: any[]) =>
  rows.reduce((sum, row) => sum + Math.abs(row.change_pct), 0) / (rows.length || 1);

export function fearGreed(movers: any, trending: any): FearGreed {
  let score = 50;
  let breadth = 50;
  let momentum = 50;
  let sentiment: number | null = null;

  if (movers) {
    const gainers: any[] = movers.gainers ?? [];
    const losers: any[] = movers.losers ?? [];
    breadth = Math.round((gainers.length / (gainers.length + losers.length || 1)) * 100);
    momentum = averageSize(gainers) > averageSize(losers) ? 60 : 40;
    score = Math.round(breadth * 0.5 + momentum * 0.3 + 50 * 0.2);
  }
  if (Array.isArray(trending) && trending.length > 0) {
    const average =
      trending.reduce((sum: number, t: any) => sum + (t.sentiment_score ?? 0), 0) / trending.length;
    sentiment = Math.round(50 + average * 50);
    score = Math.round(score * 0.7 + sentiment * 0.3);
  }
  return { score: Math.max(0, Math.min(100, score)), breadth, momentum, sentiment };
}

export function fearGreedLabel(score: number): string {
  if (score >= 75) return "Extreme greed";
  if (score >= 55) return "Greed";
  if (score >= 45) return "Neutral";
  if (score >= 25) return "Fear";
  return "Extreme fear";
}
