# Design System

**Identity:** a near-black and red trading screen. A red strip runs under the menu, and charts that fill the width. Colour is kept for meaning.

## Tokens (`frontend/tailwind.config.ts`)

| Token | Use |
|-------|-----|
| `base.950` to `base.700` | Near-black surfaces, and the hairlines between panels |
| `clay` | Brand, open tab, chosen options, buttons (600) and links (300) |
| `ink.50` to `ink.700` | Off-white text, from headings to quiet labels |
| `emerald` | Rising prices only |
| `crimson` | Falling prices and errors only |
| `tide` | Second series in a chart, usually the US against India in gold |
| `amber`, `plum` | Warnings, and a third or fourth chart series |

## Layout

- `layout/TopBar.tsx` lists every page as a tab. Below 1280px it gives way to
  `layout/PhoneNav.tsx`: a header, a tab bar and a drawer. Both read `layout/nav.ts`.
- The dashboard is full width. Panels are separated by hairlines (`.dash`, `.dash-row`), not boxes.
- `dashboard/layout.ts` packs the cards into rows. Their heights are in `dashboard/cardSpecs.ts`,
  and `e2e/dashboard-layout.spec.ts` tests every combination of cards.
- Other pages keep bordered panels (`.glass`) because they hold forms and single results.

## Type

Schibsted Grotesk throughout, with equal-width digits in tables so figures line up. Sentence case;
no letter-spaced capitals. Nothing smaller than 11px.

## Charts

- `desk/` holds the hand-drawn SVG charts: candles, the fan of every stock, the market map and the
  small lines in tables. Recharts draws the rest.
- Labels sit on the chart, next to the line or bar they describe.
- Colour is never the only signal: a signed number goes with every green or red.

## Motion

Short fades when something opens or is reordered. No looping effects. Reduced motion is respected.
