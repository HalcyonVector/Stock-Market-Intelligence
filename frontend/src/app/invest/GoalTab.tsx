"use client";

/** How much to save for a goal. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { Shield, Plane, Bike, Heart, Home, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmt } from "./invest-format";
import { SliderInput } from "./CalculatorParts";

/* ─── Goal Planner Tab ────────────────────────────────────────────── */
export function GoalTab({ cur }: { cur: string }) {
  const [target, setTarget] = useState(500000);
  const [years, setYears] = useState(5);
  const [rate, setRate] = useState(7);

  const { data } = useQuery({
    queryKey: ["goal", target, years, rate],
    queryFn: () => api.goalPlan(target, years, rate),
    staleTime: Infinity,
  });

  const goals = [
    { label: "Emergency Fund", target: 100000, years: 2, icon: Shield },
    { label: "Vacation", target: 200000, years: 1, icon: Plane },
    { label: "Bike", target: 150000, years: 3, icon: Bike },
    { label: "Wedding", target: 2000000, years: 5, icon: Heart },
    { label: "House Down Payment", target: 1500000, years: 7, icon: Home },
    { label: "Child Education", target: 5000000, years: 15, icon: GraduationCap },
  ];

  return (
    <div className="space-y-4">
      {/* Goal presets */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-6">
        {goals.map((g) => (
          <button
            key={g.label}
            onClick={() => {
              setTarget(g.target);
              setYears(g.years);
            }}
            className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-center transition hover:bg-white/10"
          >
            <g.icon size={18} className="text-emerald-400" aria-hidden />
            <span className="text-xs font-medium text-ink-200">{g.label}</span>
            <span className="text-[10px] text-ink-500">{fmt(g.target, cur)}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BentoCard title="Your Goal">
          <div className="space-y-4">
            <SliderInput
              label="Target Amount"
              value={target}
              min={10000}
              max={10000000}
              step={10000}
              onChange={setTarget}
              format={(v) => fmt(v, cur)}
            />
            <SliderInput
              label="Time Horizon"
              value={years}
              min={1}
              max={30}
              step={1}
              onChange={setYears}
              format={(v) => `${v} years`}
            />
            <SliderInput
              label="Expected Return"
              value={rate}
              min={4}
              max={15}
              step={0.5}
              onChange={setRate}
              format={(v) => `${v}%`}
            />
          </div>
        </BentoCard>

        <BentoCard title="Result">
          {data && (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <div className="text-center">
                <p className="text-sm text-ink-400">
                  To reach {fmt(data.target_amount, cur)} in {data.years} years
                </p>
                <p className="mt-2 text-4xl font-bold text-emerald-400">
                  {fmt(data.monthly_sip_needed, cur)}
                  <span className="text-lg text-ink-400">/month</span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4 text-center w-full">
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[10px] text-ink-500">You Invest</p>
                  <p className="text-sm font-semibold text-blue-400">
                    {fmt(data.total_invested, cur)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <p className="text-[10px] text-ink-500">Market Gives You</p>
                  <p className="text-sm font-semibold text-emerald-400">{fmt(data.gains, cur)}</p>
                </div>
              </div>
              {/* Compare rates */}
              <div className="w-full space-y-1">
                <p className="text-[10px] text-ink-500 uppercase">
                  Monthly SIP needed at different rates
                </p>
                {[6, 8, 10, 12].map((r) => {
                  const mr = r / 100 / 12;
                  const m = data.years * 12;
                  const sip =
                    mr === 0
                      ? data.target_amount / m
                      : (data.target_amount * mr) / (Math.pow(1 + mr, m) - 1);
                  return (
                    <div
                      key={r}
                      className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5"
                    >
                      <span className="text-xs text-ink-400">{r}% return</span>
                      <span
                        className={cn(
                          "text-xs font-medium",
                          r === rate ? "text-emerald-400" : "text-ink-200",
                        )}
                      >
                        {fmt(Math.round(sip), cur)}/mo
                        {r === rate && " ← selected"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </BentoCard>
      </div>
    </div>
  );
}
