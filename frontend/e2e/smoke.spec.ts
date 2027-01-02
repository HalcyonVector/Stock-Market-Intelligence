import { test, expect, type Page } from "@playwright/test";

// Skip the one-time landing page and collect any uncaught JS errors.
async function open(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => window.localStorage.setItem("si_seen_landing", "1"));
  await page.goto(path);
  return errors;
}

const PAGES: [string, RegExp][] = [
  ["/", /Market/i],
  ["/heatmap", /Heatmap/],
  ["/screener", /Screener/i],
  ["/watchlists", /Watchlists/],
  ["/alerts", /Alerts/],
  ["/paper", /Paper/i],
  ["/portfolio", /Portfolio/i],
  ["/invest", /Safe Invest/],
  ["/learn", /Learn the Basics/],
  ["/study", /Market Study/],
  ["/stock/AAPL", /AAPL/],
];

for (const [path, heading] of PAGES) {
  test(`${path} renders without errors @phone`, async ({ page }) => {
    const errors = await open(page, path);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    await page.waitForLoadState("networkidle").catch(() => {});
    expect(errors, `uncaught errors on ${path}`).toEqual([]);
  });
}

test("no page scrolls sideways on a phone @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone-only check");
  for (const path of [
    "/",
    "/heatmap",
    "/screener",
    "/study",
    "/stock/AAPL",
    "/invest",
    "/learn",
    "/watchlists",
  ]) {
    await open(page, path);
    await page.waitForLoadState("networkidle").catch(() => {});
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${path} is wider than the screen`).toBeLessThanOrEqual(1);
  }
});

test("phone tab bar, More drawer and folded cards @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone-only check");
  await open(page, "/");
  const tabs = page.getByRole("navigation", { name: "Quick" });
  await expect(tabs).toBeVisible();
  // Long list cards fold on a phone and open with "Show all".
  const showAll = page.getByRole("button", { name: /Show all/ }).first();
  await expect(showAll).toBeVisible();
  await showAll.click();
  await expect(page.getByRole("button", { name: /Show less/ }).first()).toBeVisible();
  // Every page is reachable from More.
  await tabs.getByRole("button", { name: "All pages" }).click();
  await page
    .getByRole("dialog", { name: "Navigation" })
    .getByRole("link", { name: "Compare Stocks" })
    .click();
  await expect(page).toHaveURL(/\/compare/);
});

test("create a watchlist and add a stock", async ({ page }) => {
  await open(page, "/watchlists");
  await page.getByPlaceholder(/Watchlist name/).fill("E2E list");
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("button", { name: "Expand" }).first().click();
  const add = page.getByPlaceholder(/Add ticker/);
  await add.fill("AAPL");
  await add.press("Enter");
  await expect(page.getByRole("link", { name: "AAPL", exact: true }).first()).toBeVisible();
});

test("Safe Invest after-tax table and goals", async ({ page }) => {
  await open(page, "/invest");
  await page.getByRole("button", { name: "After Tax & Inflation" }).click();
  await expect(page.getByText("What you actually keep")).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.getByRole("button", { name: "Goals", exact: true }).click();
  await page.getByRole("button", { name: /^Add ₹/ }).click();
  await expect(page.getByText("Emergency fund").first()).toBeVisible();
});

test("search finds a tracked stock", async ({ page }) => {
  await open(page, "/");
  await page.keyboard.press("Control+k");
  await page.getByRole("textbox", { name: "Search stocks" }).fill("infy");
  await expect(page.getByRole("option").filter({ hasText: "INFY" }).first()).toBeVisible();
});

test("device link code round trip", async ({ browser }) => {
  const a = await browser.newPage();
  await open(a, "/watchlists");
  await a.getByPlaceholder(/Watchlist name/).fill("Shared list");
  await a.getByRole("button", { name: "Create" }).click();
  await expect(a.getByText("Shared list")).toBeVisible();
  await a.getByRole("button", { name: "Use on another device" }).first().click();
  await a.getByRole("button", { name: "Make a code" }).click();
  const code = (await a.locator("p.font-mono.text-2xl").textContent())!.trim();

  const ctx = await browser.newContext();
  const b = await ctx.newPage();
  await open(b, `/link?code=${code}`);
  await b.getByRole("button", { name: "Link this device" }).click();
  await expect(b.getByText("Shared list")).toBeVisible();
  await ctx.close();
});

test("broker CSV import parses a Zerodha-style file", async ({ page }) => {
  await open(page, "/portfolio");
  const csv = [
    "Instrument,Qty.,Avg. cost,LTP,Cur. val,P&L",
    "RELIANCE,10,1200.5,1400,14000,1995",
    '"INFY",5,"1,450.00",1500,7500,250',
    "IDEA-EQ,100,8.2,9,900,80",
    "Total,,,,22400,",
  ].join("\n");
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "holdings.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  for (const sym of ["RELIANCE", "INFY", "IDEA"]) {
    await expect(page.locator("td", { hasText: sym }).first()).toBeVisible();
  }
});

test("mutual fund transaction file is read in the browser", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("si_market", "IN"));
  await open(page, "/invest");
  await page.getByRole("radio", { name: "India" }).first().click();
  await page.getByRole("button", { name: "My Mutual Funds" }).click();
  const csv = [
    "Date,Scheme Name,Transaction Type,Amount,Units",
    '05-Jan-2024,Parag Parikh Flexi Cap Fund - Direct Plan - Growth,SIP Purchase,"5,000.00",70.123',
    "05-Feb-2024,Parag Parikh Flexi Cap Fund - Direct Plan - Growth,SIP Purchase,5000,68.917",
    "10-Jun-2024,Parag Parikh Flexi Cap Fund - Direct Plan - Growth,Redemption,3000,40",
  ].join("\n");
  await page
    .locator('input[aria-label="Transaction file"]')
    .setInputFiles({ name: "txns.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(page.getByText("₹10,000").first()).toBeVisible();
  await expect(page.getByText("₹3,000").first()).toBeVisible();
  await expect(page.getByText(/3 transactions since Jan 2024 · 99.04 units/)).toBeVisible();
});

test("dashboard cards can be reordered and the order is kept", async ({ page }) => {
  await open(page, "/");
  const first = () => page.locator("[data-card]").first().getAttribute("data-card");
  await page.locator("[data-card]").first().waitFor();
  await page.getByRole("button", { name: "Customize" }).click();
  // It starts fifth, so four moves bring it to the front.
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Move Global Cues earlier" }).click();
  }
  await expect.poll(first).toBe("cues");
  await page.reload();
  await page.locator("[data-card]").first().waitFor();
  await expect.poll(first).toBe("cues");
});

test("screener lists the stocks that match", async ({ page }) => {
  await open(page, "/screener");
  await page.getByRole("button", { name: "Screen", exact: true }).click();
  // No filters set: every stock comes back (the first run builds the table).
  await expect(page.getByRole("heading", { name: /^[1-9]\d* of \d+ stocks match/ })).toBeVisible({
    timeout: 45_000,
  });
  const all = await page.locator("tbody tr").count();
  await page.getByLabel("Sector").selectOption("Energy");
  await page.getByRole("button", { name: "Screen", exact: true }).click();
  await expect.poll(() => page.locator("tbody tr").count()).toBeLessThan(all);
  await expect(page.locator("tbody tr", { hasText: "XOM" })).toBeVisible();
});

test("a stock can be taken from its page into the other tools", async ({ page }) => {
  await open(page, "/stock/MSFT");
  await page.getByRole("link", { name: "Test a strategy" }).first().click();
  // The tester opens on that stock and runs by itself.
  await expect(page).toHaveURL(/\/backtest\?symbol=MSFT/);
  await expect(page.getByRole("heading", { name: /^MSFT: the strategy/ })).toBeVisible({
    timeout: 45_000,
  });
  await page.getByRole("link", { name: "Set an alert" }).click();
  await expect(page).toHaveURL(/\/alerts\?symbol=MSFT/);
  await expect(page.getByPlaceholder(/AAPL, RELIANCE/)).toHaveValue("MSFT");
});

test("an empty watchlist page offers a ready list", async ({ page }) => {
  await open(page, "/watchlists");
  await page.getByRole("button", { name: "Use this list" }).first().click();
  await expect(page.getByRole("link", { name: "AAPL", exact: true }).first()).toBeVisible();
});
