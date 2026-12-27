"use client";
import { useRef } from "react";
import { useScroll, motion } from "framer-motion";
import { Sparkles, ArrowRight, ChevronDown, Layers, Activity } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { AnimatedSection, Counter, GlowOrbs, ParticleField } from "./LandingEffects";
import { FEATURES, FeatureCard } from "./LandingFeatures";

/* ── Stats bar ───────────────────────────────────────────────────── */
const STATS = [
  { value: 198, suffix: "", label: "US and Indian stocks" },
  { value: 13, suffix: "", label: "Dashboard cards" },
  { value: 4, suffix: "", label: "Backtest Strategies" },
  { value: 45, suffix: "", label: "Savings Options Compared" },
];

/* ── Tech stack ──────────────────────────────────────────────────── */
const TECH = [
  "Next.js 14",
  "FastAPI",
  "PostgreSQL",
  "Redis",
  "Groq LLM",
  "yfinance",
  "scipy",
  "Recharts",
  "Framer Motion",
  "TailwindCSS",
  "GitHub Actions",
  "Playwright",
];

/* ── Main Landing Page ───────────────────────────────────────────── */
export function LandingPage({ onEnter }: { onEnter: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: containerRef });

  return (
    <div ref={containerRef} className="relative">
      <ParticleField />
      <GlowOrbs />

      {/* ─── Hero Section ──────────────────────────────────────── */}
      <section className="relative z-10 flex min-h-[100svh] flex-col items-center justify-center px-5 py-16 text-center sm:px-6">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-6 inline-flex items-center gap-2 sm:mb-8 rounded-full border border-crimson-500/20 bg-crimson-500/5 px-4 py-1.5 backdrop-blur-sm"
        >
          <Sparkles size={14} className="text-crimson-400" />
          <span className="text-xs font-medium text-crimson-300">
            AI-Powered Market Intelligence
          </span>
        </motion.div>

        {/* Title */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="max-w-4xl text-[2.6rem] font-bold leading-[1.08] tracking-tight sm:text-5xl md:text-7xl"
        >
          <span className="bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent">
            Discover. Analyze.
          </span>
          <br />
          <span className="bg-gradient-to-r from-crimson-400 via-crimson-300 to-pink-400 bg-clip-text text-transparent">
            Invest Smarter.
          </span>
        </motion.h1>

        {/* Subtitle */}
        <motion.p
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-5 max-w-2xl text-base text-white/50 sm:mt-6 sm:text-lg md:text-xl"
        >
          A study of US and Indian stocks you can explore: how the two markets moved over the past
          year, AI research, portfolio and strategy testing, and a safe investment guide.
        </motion.p>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="mt-8 flex w-full max-w-xs flex-col gap-3 sm:mt-10 sm:w-auto sm:max-w-none sm:flex-row sm:gap-4"
        >
          <button
            onClick={onEnter}
            className="group flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-crimson-500/25 transition-all hover:shadow-xl hover:shadow-crimson-500/30 hover:scale-[1.02] active:scale-[0.98] sm:min-w-[200px] sm:px-10 sm:py-4"
          >
            Launch Dashboard
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </button>
          <button
            onClick={() => {
              document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="group flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-8 py-3.5 text-sm font-semibold text-white/70 backdrop-blur-sm transition-all hover:bg-white/10 hover:text-white hover:scale-[1.02] active:scale-[0.98] sm:min-w-[200px] sm:px-10 sm:py-4"
          >
            Explore Features
          </button>
        </motion.div>

        {/* Scroll indicator */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute bottom-6 hidden sm:bottom-10 sm:block"
        >
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="flex flex-col items-center gap-2"
          >
            <span className="text-[10px] uppercase tracking-[0.2em] text-white/20">Scroll</span>
            <ChevronDown size={16} className="text-white/20" />
          </motion.div>
        </motion.div>
      </section>

      {/* ─── Stats Section ─────────────────────────────────────── */}
      <section className="relative z-10 border-y border-white/[0.04] bg-crimson-600/[0.03] py-10 backdrop-blur-sm sm:py-16">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-x-6 gap-y-8 px-6 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-12 md:gap-20">
          {STATS.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, delay: i * 0.15 }}
              className="text-center"
            >
              <p className="text-3xl font-bold text-white md:text-4xl">
                <Counter value={s.value} suffix={s.suffix} />
              </p>
              <p className="mt-1 text-xs text-white/40 sm:text-sm">{s.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ─── Features Section ──────────────────────────────────── */}
      <section id="features" className="relative z-10 px-5 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <AnimatedSection>
            <div className="text-center">
              <motion.span
                initial={{ opacity: 0, scale: 0.8 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, type: "spring" }}
                className="inline-flex items-center gap-2 rounded-full border border-crimson-500/10 bg-crimson-500/[0.04] px-4 py-1.5 text-xs font-medium text-white/40"
              >
                <Layers size={12} />
                Platform Features
              </motion.span>
              <h2 className="mt-6 text-3xl font-bold text-white md:text-4xl">
                Everything you need.{" "}
                <span className="bg-gradient-to-r from-crimson-400 to-crimson-300 bg-clip-text text-transparent">
                  Nothing you don&apos;t.
                </span>
              </h2>
              <p className="mt-4 text-white/30">
                From delayed market data to AI research. Built for learning, not gambling.
              </p>
            </div>
          </AnimatedSection>

          <div className="mt-10 grid gap-3 sm:mt-16 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <FeatureCard key={f.title} feature={f} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ─── Tech Stack Section ────────────────────────────────── */}
      <section className="relative z-10 px-5 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-4xl text-center">
          <AnimatedSection>
            <h2 className="text-2xl font-bold text-white md:text-3xl">
              Built with{" "}
              <span className="bg-gradient-to-r from-crimson-400 to-crimson-300 bg-clip-text text-transparent">
                modern tech
              </span>
            </h2>
          </AnimatedSection>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {TECH.map((t, i) => (
              <motion.span
                key={t}
                initial={{ opacity: 0, scale: 0.8, y: 20 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.06, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ scale: 1.08, borderColor: "rgba(225,29,58,0.3)" }}
                className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-4 py-2 text-sm text-white/50 backdrop-blur-sm transition hover:text-white/70"
              >
                {t}
              </motion.span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA Section ───────────────────────────────────────── */}
      <section className="relative z-10 px-5 py-16 sm:px-6 sm:py-24">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 40 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-crimson-500/10 bg-gradient-to-br from-crimson-600/15 via-crimson-900/5 to-transparent p-8 text-center backdrop-blur-xl sm:p-12"
        >
          <motion.div
            initial={{ scale: 0 }}
            whileInView={{ scale: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
            className="inline-flex rounded-full bg-crimson-500/10 p-4"
          >
            <Activity size={28} className="text-crimson-400" />
          </motion.div>
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mt-6 text-3xl font-bold text-white md:text-4xl"
          >
            Ready to explore?
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5, duration: 0.6 }}
            className="mt-4 text-white/40"
          >
            No sign-up. Open it and start exploring.
          </motion.p>
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.6, duration: 0.5 }}
            onClick={onEnter}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            className="group mt-8 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-10 py-4 text-sm font-semibold text-white shadow-lg shadow-crimson-500/25 transition-shadow hover:shadow-xl hover:shadow-crimson-500/30"
          >
            Enter the Platform
            <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </motion.button>
        </motion.div>
      </section>

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </div>
  );
}
