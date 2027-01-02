import { test, expect } from "@playwright/test";
import { rebaseTo100 } from "../src/lib/rebase";

test("compared prices are joined by date, not by position", () => {
  const us = [
    { ts: "2026-01-01T00:00:00", close: 50 },
    { ts: "2026-01-02T00:00:00", close: 100 },
    { ts: "2026-01-05T00:00:00", close: 110 },
    { ts: "2026-01-06T00:00:00", close: 120 },
  ];
  // Starts a day later and was closed on the 5th.
  const india = [
    { ts: "2026-01-02T00:00:00", close: 200 },
    { ts: "2026-01-06T00:00:00", close: 210 },
  ];
  const points = rebaseTo100([
    { symbol: "US", candles: us },
    { symbol: "IN", candles: india },
  ]);
  expect(points.map((p) => p.t)).toEqual(["2026-01-02", "2026-01-05", "2026-01-06"]);
  expect(points.map((p) => p.US as number).map(Math.round)).toEqual([100, 110, 120]);
  expect(points.map((p) => p.IN)).toEqual([100, null, 105]);
});

test("a stock with no prices does not empty the comparison", () => {
  const points = rebaseTo100([
    { symbol: "A", candles: [{ ts: "2026-01-02", close: 10 }] },
    { symbol: "B", candles: [] },
  ]);
  expect(points).toEqual([{ t: "2026-01-02", A: 100 }]);
});
