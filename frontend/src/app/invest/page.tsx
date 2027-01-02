"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Landmark, Percent, Sliders, Calculator, Layers, Target, Wallet, Bot } from "lucide-react";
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
import { PageHeader } from "@/components/ui/PageHeader";
import { Segmented } from "@/components/ui/Segmented";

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
const COUNTRIES = [
  { id: "IN", label: "India" },
  { id: "US", label: "US" },
] as const;

export default function SafeInvestPage() {
  const [tab, setTab] = useState<Tab>("instruments");
  const [country, setCountry] = useState<"IN" | "US">("IN");
  const cur = country === "IN" ? "₹" : "$";

  return (
    <div className="page">
      {/* Header */}
      <PageHeader about="Low-risk places for your money, what they pay after tax, and plans to get there">
        <Segmented label="Country" options={COUNTRIES} value={country} onPick={setCountry} />
      </PageHeader>

      {/* Tabs */}
      <div className="strip flex overflow-x-auto !p-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-pressed={tab === id}
            className={cn(
              "flex items-center gap-2 whitespace-nowrap border-b-2 border-r border-r-base-700 px-4 py-2.5 text-sm",
              tab === id
                ? "chosen border-b-clay-400"
                : "border-b-transparent text-ink-300 hover:bg-base-800 hover:text-ink-50",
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
            <div className="panels">
              <SIPTab cur={cur} />
              <SipVsLumpSum key={cur} cur={cur} />
            </div>
          )}
          {tab === "ladder" && <LadderTab country={country} cur={cur} />}
          {tab === "goal" && (
            <div className="panels">
              <SavedGoals key={cur} cur={cur} />
              <GoalTab cur={cur} />
            </div>
          )}
          {tab === "funds" &&
            (country === "IN" ? (
              <div className="panels">
                <MutualFundTracker />
                <FundTransactions />
              </div>
            ) : (
              <p className="strip py-10 text-center text-sm text-ink-400">
                Fund tracking uses India&apos;s AMFI NAV data. Switch to India to use it.
              </p>
            ))}
          {tab === "advisor" && <AdvisorTab country={country} cur={cur} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
