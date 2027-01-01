const REPO = "https://github.com/HalcyonVector/Stock-Market-Intelligence";

const DATA: [string, string, string][] = [
  ["Yahoo Finance", "https://github.com/ranaroussi/yfinance", "price history"],
  ["Finnhub", "https://finnhub.io/docs/api", "US quotes, news, ratings"],
  ["Twelve Data", "https://twelvedata.com/docs", "backup US history"],
  ["Alpha Vantage", "https://www.alphavantage.co/documentation/", "fallback quotes"],
  ["FRED", "https://fred.stlouisfed.org/docs/api/fred/", "US release calendar"],
  [
    "Federal Reserve",
    "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
    "FOMC dates",
  ],
  ["mfapi.in", "https://www.mfapi.in", "fund NAVs"],
  ["NSE", "https://archives.nseindia.com/content/indices/ind_nifty50list.csv", "Nifty 50 members"],
  ["Wikipedia", "https://en.wikipedia.org/wiki/S%26P_100", "S&P 100 members"],
  ["US Treasury", "https://fiscaldata.treasury.gov", "T-bill rates"],
  ["Groq", "https://console.groq.com/docs", "LLM summaries"],
];

function Ext({
  href,
  title,
  children,
}: {
  href: string;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noopener noreferrer"
      className="text-ink-50 underline decoration-clay-500 underline-offset-4 hover:decoration-clay-300"
    >
      {children}
    </a>
  );
}

/** Compact app footer: what this is, who built it, and where the data comes from.
 *  The methods and papers behind the numbers are on the Market Study page. */
export function SiteFooter() {
  return (
    <footer className="bg-gradient-to-b from-base-700 to-base-950 px-4 pb-5 pt-4 text-sm text-ink-200 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-2">
        <p>
          <strong className="mr-3 text-lg font-extrabold text-clay-400">StockIntel</strong>
          US and Indian stocks, studied side by side. For learning, not advice. Prices are delayed.
        </p>
        <p className="flex flex-wrap gap-x-5 gap-y-1">
          <span>
            Built by <strong className="text-ink-50">Sagnik</strong>
          </span>
          <Ext href="https://github.com/HalcyonVector">GitHub @HalcyonVector</Ext>
          <Ext href={REPO}>Repository</Ext>
          <Ext href={`${REPO}/blob/main/LICENSE`}>MIT License</Ext>
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-ink-50/15 pt-3 text-[13px]">
        <span>Data from</span>
        {DATA.map(([name, href, what]) => (
          <Ext key={name} href={href} title={what}>
            {name}
          </Ext>
        ))}
      </div>
    </footer>
  );
}
