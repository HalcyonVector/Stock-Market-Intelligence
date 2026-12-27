/** What is left of a return after tax. */

/* ── 1. After tax & inflation ────────────────────────────────────── */
// How the return is taxed (India new regime FY2026-27; US federal). Simplified
// on purpose; the page says so.
export type TaxKind =
  "exempt" | "slab" | "equity" | "nps" | "us_interest" | "us_ltcg" | "us_exempt";
export const TAX_KIND: Record<string, TaxKind> = {
  ppf: "exempt",
  ssy: "exempt",
  epf: "exempt",
  vpf: "exempt",
  sgb: "exempt",
  nps: "nps",
  elss: "equity",
  index_fund: "equity",
  arbitrage_fund: "equity",
  multi_asset_fund: "equity",
  municipal_bond: "us_exempt",
  sp500_etf: "us_ltcg",
  hysa: "us_interest",
  treasury: "us_interest",
  money_market: "us_interest",
  bond_etf: "us_interest",
  cd: "us_interest",
  brokered_cd: "us_interest",
  corporate_bond_etf: "us_interest",
  ibond: "us_interest",
  eebond: "us_interest",
  tips: "us_interest",
};
export const TAX_LABEL: Record<TaxKind, string> = {
  exempt: "Tax-free",
  slab: "Taxed at your slab",
  equity: "12.5% LTCG above ₹1.25L",
  nps: "60% tax-free at exit",
  us_interest: "Taxed as income",
  us_ltcg: "Long-term capital gains",
  us_exempt: "Federal tax-free",
};

export function afterTax(
  kind: TaxKind,
  ratePct: number,
  years: number,
  amount: number,
  slab: number,
  usLtcg: number,
) {
  const r = ratePct / 100;
  const t = slab / 100;
  const grow = (rr: number) => amount * Math.pow(1 + rr, years);
  let fv: number;
  switch (kind) {
    case "exempt":
    case "us_exempt":
      fv = grow(r);
      break;
    case "slab":
    case "us_interest":
      fv = grow(r * (1 - t));
      break; // interest taxed every year
    case "nps": {
      const gross = grow(r);
      fv = gross - (gross - amount) * 0.4 * t; // 40% annuity part taxed later; approximation
      break;
    }
    case "equity": {
      const gross = grow(r);
      const gain = gross - amount;
      fv = gross - (years >= 1 ? Math.max(0, gain - 125000) * 0.125 : gain * 0.2);
      break;
    }
    case "us_ltcg": {
      const gross = grow(r);
      fv = gross - (gross - amount) * (years >= 1 ? usLtcg : t);
      break;
    }
  }
  const annual = years > 0 ? Math.pow(fv / amount, 1 / years) - 1 : 0;
  return { fv, annual: annual * 100 };
}
