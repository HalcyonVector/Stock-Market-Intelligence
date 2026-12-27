"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Landmark,
  Percent,
  Sliders,
  Calculator,
  Layers,
  Target,
  Wallet,
  Bot,
  Shield,
  IndianRupee,
  DollarSign,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  RealReturnsTab,
  SipVsLumpSum,
  LadderTab,
  SavedGoals,
} from "@/components/invest/SafeInvestTools";
import { MutualFundTracker } from "@/components/invest/MutualFundTracker";
import { FundTransactions } from "@/components/invest/FundTransactions";
import { InstrumentsTab } from "./InstrumentsTab";
import { AllocationTab } from "./AllocationTab";
import { SIPTab } from "./SIPTab";
import { GoalTab } from "./GoalTab";
import { AdvisorTab } from "./AdvisorTab";

const TABS = [
  { id: "instruments", label: "Where to Invest", icon: Landmark },
  { id: "real", label: "After Tax & Inflation", icon: Percent },
  { id: "allocate", label: "Allocation Builder", icon: Sliders },
  { id: "sip", label: "SIP Calculator", icon: Calculator },
  { id: "ladder", label: "Deposit Ladder", icon: Layers },
  { id: "goal", label: "Goals", icon: Target },
  { id: "funds", label: "My Mutual Funds", icon: Wallet },
  { id: "advisor", label: "AI Advisor", icon: Bot },
] as const;

type Tab = (typeof TABS)[number]["id"];

/* ── Page ─────────────────────────────────────────────────────────── */
export default function SafeInvestPage() {
  const [tab, setTab] = useState<Tab>("instruments");
  const [country, setCountry] = useState<"IN" | "US">("IN");
  const cur = country === "IN" ? "₹" : "$";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Shield size={22} />
            </span>
            Safe Investment Guide
          </h1>
          <p className="mt-1 text-sm text-ink-400">
            Zero-loss instruments, SIP planning, and AI-powered advice for beginners
          </p>
        </div>
        {/* Country toggle */}
        <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1">
          {(["IN", "US"] as const).map((c) => (
            <button
              key={c}
              onClick={() => setCountry(c)}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition",
                country === c
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "text-ink-400 hover:text-ink-200",
              )}
            >
              {c === "IN" ? <IndianRupee size={14} /> : <DollarSign size={14} />}
              {c === "IN" ? "India" : "US"}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition",
              tab === id
                ? "bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.15)]"
                : "bg-white/5 text-ink-400 hover:bg-white/8 hover:text-ink-200",
            )}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2 }}
        >
          {tab === "instruments" && <InstrumentsTab country={country} cur={cur} />}
          {tab === "real" && <RealReturnsTab country={country} cur={cur} />}
          {tab === "allocate" && <AllocationTab country={country} cur={cur} />}
          {tab === "sip" && (
            <div className="space-y-4">
              <SIPTab cur={cur} />
              <SipVsLumpSum key={cur} cur={cur} />
            </div>
          )}
          {tab === "ladder" && <LadderTab country={country} cur={cur} />}
          {tab === "goal" && (
            <div className="space-y-4">
              <SavedGoals key={cur} cur={cur} />
              <GoalTab cur={cur} />
            </div>
          )}
          {tab === "funds" &&
            (country === "IN" ? (
              <div className="space-y-4">
                <MutualFundTracker />
                <FundTransactions />
              </div>
            ) : (
              <p className="rounded-xl border border-white/10 p-6 text-center text-sm text-ink-400">
                Fund tracking uses India&apos;s AMFI NAV data. Switch to India to use it.
              </p>
            ))}
          {tab === "advisor" && <AdvisorTab country={country} cur={cur} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
