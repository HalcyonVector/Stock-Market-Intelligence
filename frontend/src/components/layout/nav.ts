import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Filter,
  FlaskConical,
  GitCompare,
  Grid3x3,
  LayoutDashboard,
  Newspaper,
  Shield,
  Star,
  Wallet,
} from "lucide-react";

// Grouped so the pages read as four short lists. Labels say what each tool is
// for (e.g. "Strategy Tester" rather than "Backtest").
export const NAV_GROUPS = [
  {
    title: "Markets",
    items: [
      { href: "/", icon: LayoutDashboard, label: "Dashboard" },
      { href: "/heatmap", icon: Grid3x3, label: "Heatmap" },
      { href: "/screener", icon: Filter, label: "Screener" },
      { href: "/research", icon: Newspaper, label: "AI Research" },
      { href: "/study", icon: BarChart3, label: "Market Study" },
    ],
  },
  {
    title: "Analyse",
    items: [
      { href: "/compare", icon: GitCompare, label: "Compare Stocks" },
      { href: "/backtest", icon: FlaskConical, label: "Strategy Tester" },
      { href: "/portfolio", icon: Briefcase, label: "Portfolio Lab" },
    ],
  },
  {
    title: "Track",
    items: [
      { href: "/watchlists", icon: Star, label: "Watchlists" },
      { href: "/alerts", icon: Bell, label: "Alerts" },
      { href: "/paper", icon: Wallet, label: "Paper Trading" },
    ],
  },
  {
    title: "Learn",
    items: [
      { href: "/invest", icon: Shield, label: "Safe Invest" },
      { href: "/learn", icon: BookOpen, label: "Learn the Basics" },
    ],
  },
];

// The phone tab bar. Everything else is in the drawer behind "More".
export const TABS = [
  { href: "/", icon: LayoutDashboard, label: "Home" },
  { href: "/screener", icon: Filter, label: "Screener" },
  { href: "/study", icon: BarChart3, label: "Study" },
  { href: "/watchlists", icon: Star, label: "Watchlist" },
];

export const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);
