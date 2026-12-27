"use client";

/** The feature cards. */
import { useRef } from "react";
import { useInView, motion } from "framer-motion";
import {
  BarChart3,
  Briefcase,
  Brain,
  LineChart,
  Filter,
  FlaskConical,
  Cpu,
  Shield,
  GitCompare,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Feature card ────────────────────────────────────────────────── */
export const FEATURES = [
  {
    icon: BarChart3,
    title: "AI Dashboard",
    desc: "Market overview with a fear/greed gauge, sector rotation, global cues, analyst consensus and an AI briefing",
    color: "from-crimson-500/20 to-crimson-600/5",
    glow: "shadow-crimson-500/10",
  },
  {
    icon: Briefcase,
    title: "Portfolio Optimizer",
    desc: "Mean-variance optimization, Monte Carlo simulation, efficient frontier, stress testing, and rebalancing",
    color: "from-blue-500/20 to-blue-600/5",
    glow: "shadow-blue-500/10",
  },
  {
    icon: Brain,
    title: "AI Deep Research",
    desc: "LLM-written stock analysis that combines technicals, fundamentals, sentiment and news",
    color: "from-purple-500/20 to-purple-600/5",
    glow: "shadow-purple-500/10",
  },
  {
    icon: LineChart,
    title: "Technical Indicators",
    desc: "RSI, MACD, Bollinger Bands, Stochastic, ATR, OBV with interactive multi-timeframe charts",
    color: "from-emerald-500/20 to-emerald-600/5",
    glow: "shadow-emerald-500/10",
  },
  {
    icon: Filter,
    title: "Smart Screener",
    desc: "Filter the tracked US and Indian stocks by change, RSI, volume ratio, P/E and market cap, with presets",
    color: "from-amber-500/20 to-amber-600/5",
    glow: "shadow-amber-500/10",
  },
  {
    icon: FlaskConical,
    title: "Strategy Backtester",
    desc: "Test RSI, MACD, SMA, Bollinger strategies with equity curves, trade logs, Sharpe ratio, and alpha",
    color: "from-pink-500/20 to-pink-600/5",
    glow: "shadow-pink-500/10",
  },
  {
    icon: Cpu,
    title: "ML Price Forecast",
    desc: "SARIMA seasonal time-series model with 80%/95% confidence intervals (linear + Holt ensemble fallback)",
    color: "from-cyan-500/20 to-cyan-600/5",
    glow: "shadow-cyan-500/10",
  },
  {
    icon: Shield,
    title: "Safe Invest Guide",
    desc: "Zero-loss instruments (PPF, FD, NPS, KVP), SIP calculator, goal planner, and AI advisor for beginners",
    color: "from-green-500/20 to-green-600/5",
    glow: "shadow-green-500/10",
  },
  {
    icon: GitCompare,
    title: "Stock Comparison",
    desc: "Side-by-side analysis of up to 6 stocks: normalized price overlay, technicals, and fundamentals",
    color: "from-orange-500/20 to-orange-600/5",
    glow: "shadow-orange-500/10",
  },
];

export function FeatureCard({ feature, index }: { feature: (typeof FEATURES)[0]; index: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-50px" });
  const Icon = feature.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40, scale: 0.95 }}
      animate={inView ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{ duration: 0.6, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-white/[0.06] p-5 sm:p-6",
        "bg-gradient-to-br backdrop-blur-xl transition-all duration-500",
        "hover:border-white/[0.12] hover:shadow-2xl",
        feature.color,
        feature.glow,
      )}
    >
      {/* Hover glow effect */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

      <div className="relative z-10">
        <div className="mb-4 inline-flex rounded-xl bg-white/[0.06] p-3 ring-1 ring-white/[0.08]">
          <Icon size={22} className="text-white/80" />
        </div>
        <h3 className="text-lg font-semibold text-white/90">{feature.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-white/40">{feature.desc}</p>
      </div>
    </motion.div>
  );
}
