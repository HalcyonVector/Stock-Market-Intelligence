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
      className="text-ink-300 underline-offset-2 hover:text-crimson-300 hover:underline"
    >
      {children}
    </a>
  );
}

/** Compact app footer: what this is, where the data comes from, who built it.
 *  The methods and papers behind the numbers are on the Market Study page. */
export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 px-4 py-3 text-center text-[11px] leading-relaxed text-ink-500 sm:px-6">
      <p>
        US and Indian stocks studied side by side. Educational only, not advice; prices are delayed.
        Data:{" "}
        {DATA.map(([name, href, what], i) => (
          <span key={name}>
            {i > 0 && ", "}
            <Ext href={href} title={what}>
              {name}
            </Ext>
          </span>
        ))}
        .
      </p>
      <p>
        Built by <strong className="text-ink-200">Sagnik</strong> ·{" "}
        <Ext href="https://github.com/HalcyonVector">GitHub @HalcyonVector</Ext> ·{" "}
        <Ext href={REPO}>Repository</Ext> ·{" "}
        <Ext href={`${REPO}/blob/main/LICENSE`}>MIT License</Ext>
      </p>
    </footer>
  );
}
