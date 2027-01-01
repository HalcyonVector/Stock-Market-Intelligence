import { heightBySpan, type CardSpec } from "./layout";

/* Natural card heights (px), measured on the live site with real data at a
 * 1440px-wide window (a span of 4 is ~380px wide, 7 is ~690px). Lists use the
 * height of their usual row count; they scroll if their row is shorter. */
const spec = (
  id: string,
  w: number,
  kind: CardSpec["kind"],
  points: Record<number, number>,
  min?: number,
): CardSpec => ({
  id,
  w,
  kind,
  min,
  h: heightBySpan(points),
});

export const CARD_SPECS: Record<string, CardSpec> = {
  briefing: spec("briefing", 4, "text", { 4: 500, 6: 400, 8: 360, 12: 320 }),
  feargreed: spec("feargreed", 4, "fixed", { 4: 350, 12: 340 }),
  cues: spec("cues", 4, "fixed", { 4: 470, 5: 450, 12: 410 }),
  movers: spec("movers", 8, "fixed", { 8: 420, 12: 420 }),
  radar: spec("radar", 4, "list", { 4: 440 }),
  news: spec("news", 4, "list", { 4: 645, 5: 595, 7: 579, 8: 546 }),
  sectors: spec("sectors", 4, "fixed", { 4: 470 }),
  analysts: spec("analysts", 4, "list", { 4: 486 }),
  economic: spec("economic", 4, "list", { 4: 544, 5: 528 }),
  earnings: spec("earnings", 4, "list", { 4: 520 }),
  sentiment: spec("sentiment", 4, "list", { 4: 625, 5: 609, 8: 593 }),
  livefeed: spec("livefeed", 4, "list", { 4: 482 }),
  insider: spec("insider", 4, "list", { 4: 626 }),
};
