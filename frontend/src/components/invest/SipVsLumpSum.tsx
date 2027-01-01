"use client";

/** Monthly investing against a lump sum. */
import { useState, useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Line,
} from "recharts";
import { BentoCard } from "@/components/ui/BentoCard";
import { NumField, fmtMoney } from "./ToolFields";

/* ── 3. SIP vs lump sum ──────────────────────────────────────────── */
export function SipVsLumpSum({ cur }: { cur: string }) {
  const [amount, setAmount] = useState(cur === "₹" ? 120000 : 12000);
  const [rate, setRate] = useState(10);
  const [years, setYears] = useState(5);
  const [spread, setSpread] = useState(12);
  const [park, setPark] = useState(cur === "₹" ? 3 : 4);

  const { series, lump, sip } = useMemo(() => {
    const mr = Math.pow(1 + rate / 100, 1 / 12) - 1;
    const pr = Math.pow(1 + park / 100, 1 / 12) - 1;
    const months = years * 12;
    const n = Math.min(spread, months);
    const inst = amount / n;
    let L = amount,
      invested = 0,
      parked = amount;
    const out: { month: number; lump: number; sip: number }[] = [
      { month: 0, lump: amount, sip: amount },
    ];
    for (let m = 1; m <= months; m++) {
      L *= 1 + mr;
      if (m <= n) {
        parked -= inst;
        invested += inst;
      }
      invested *= 1 + mr;
      parked = parked > 1e-6 ? parked * (1 + pr) : 0;
      if (m % 3 === 0 || m === months)
        out.push({ month: m, lump: Math.round(L), sip: Math.round(invested + parked) });
    }
    return { series: out, lump: L, sip: invested + parked };
  }, [amount, rate, years, spread, park]);

  const diff = lump - sip;
  return (
    <BentoCard
      span=""
      title="Got a lump sum? Invest it all now, or spread it out?"
      subtitle="Same money either way; the spread-out part waits in a savings account"
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3">
          <NumField
            label="Amount you have"
            value={amount}
            onChange={setAmount}
            step={cur === "₹" ? 10000 : 1000}
            suffix={cur}
          />
          <NumField
            label="Expected return"
            value={rate}
            onChange={setRate}
            step={0.5}
            suffix="% / yr"
          />
          <NumField
            label="Years"
            value={years}
            onChange={(v) => setYears(Math.min(40, Math.max(1, v)))}
            min={1}
          />
          <NumField
            label="Spread over"
            value={spread}
            onChange={(v) => setSpread(Math.min(60, Math.max(1, v)))}
            min={1}
            suffix="months"
          />
          <NumField
            label="Savings rate while waiting"
            value={park}
            onChange={setPark}
            step={0.5}
            suffix="% / yr"
          />
        </div>
        <div className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={series} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis
                dataKey="month"
                tick={{ fill: "#a98468", fontSize: 11 }}
                tickFormatter={(m) => `${Math.round((m / 12) * 10) / 10}y`}
              />
              <YAxis
                tick={{ fill: "#a98468", fontSize: 11 }}
                tickFormatter={(v: number) => fmtMoney(v, cur)}
                width={72}
              />
              <Tooltip
                contentStyle={{
                  background: "#2c170f",
                  border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: 12,
                }}
                formatter={(v: number) => fmtMoney(v, cur)}
                labelFormatter={(m) => `Month ${m}`}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="lump"
                name="All now"
                stroke="#7fdc9b"
                dot={false}
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="sip"
                name={`Spread over ${spread} mo`}
                stroke="#8fc6d6"
                dot={false}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-white/5 p-2">
              <p className="text-[11px] text-ink-500">All now</p>
              <p className="font-semibold text-emerald-400">{fmtMoney(lump, cur)}</p>
            </div>
            <div className="rounded-xl bg-white/5 p-2">
              <p className="text-[11px] text-ink-500">Spread out</p>
              <p className="font-semibold text-tide-400">{fmtMoney(sip, cur)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink-400">
            With a steady {rate}% return, investing at once ends {fmtMoney(Math.abs(diff), cur)}{" "}
            {diff >= 0 ? "ahead" : "behind"}. Real markets don&apos;t rise in a straight line,
            though: spreading out costs a little on average but protects you from putting everything
            in right before a fall. If a drop would make you panic-sell, spreading out is the calmer
            choice.
          </p>
        </div>
      </div>
    </BentoCard>
  );
}
