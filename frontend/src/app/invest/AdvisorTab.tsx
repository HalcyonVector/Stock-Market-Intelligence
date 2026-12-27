"use client";

/** Ask the advisor. */
import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import {
  Lock,
  Shield,
  Zap,
  TrendingUp,
  ChevronRight,
  Bot,
  Wallet,
  Loader2,
  Send,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { QUICK_QUESTIONS } from "./advisor-questions";

/* ─── AI Advisor Tab ──────────────────────────────────────────────── */
export function AdvisorTab({ country, cur }: { country: string; cur: string }) {
  const [messages, setMessages] = useState<Array<{ role: "user" | "ai"; text: string }>>([]);
  const [input, setInput] = useState("");
  const [profile, setProfile] = useState("ultra_safe");
  const [monthlyBudget, setMonthlyBudget] = useState(1000);
  const [age, setAge] = useState("student");

  const mutation = useMutation({
    mutationFn: (question: string) =>
      api.investAdvise(question, {
        risk_profile: profile,
        monthly_amount: monthlyBudget,
        country,
        age,
      }),
    onSuccess: (data, question) => {
      setMessages((prev) => [...prev, { role: "ai", text: data.answer }]);
    },
  });

  const ask = useCallback(
    (q: string) => {
      if (!q.trim()) return;
      setMessages((prev) => [...prev, { role: "user", text: q }]);
      setInput("");
      mutation.mutate(q);
    },
    [mutation],
  );

  return (
    <div className="grid gap-4 lg:grid-cols-4">
      {/* Config sidebar */}
      <BentoCard title="Your Profile" className="lg:col-span-1">
        <div className="space-y-4">
          <div>
            <label className="text-[10px] text-ink-500 uppercase">I am a...</label>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {["student", "working", "parent", "retiree"].map((a) => (
                <button
                  key={a}
                  onClick={() => setAge(a)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-xs capitalize transition border",
                    age === a
                      ? "bg-emerald-500/15 border-emerald-500/20 text-emerald-300"
                      : "border-white/5 text-ink-400 hover:text-ink-200",
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] text-ink-500 uppercase">Risk tolerance</label>
            <div className="mt-1 space-y-1">
              {[
                { id: "ultra_safe", label: "Zero Loss", icon: Lock },
                { id: "conservative", label: "Minimal Risk", icon: Shield },
                { id: "balanced_safe", label: "Small Risk OK", icon: Zap },
                { id: "growth", label: "Long-term Growth", icon: TrendingUp },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setProfile(id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition border",
                    profile === id
                      ? "bg-emerald-500/15 border-emerald-500/20 text-emerald-300"
                      : "border-white/5 text-ink-400 hover:text-ink-200",
                  )}
                >
                  <Icon size={12} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] text-ink-500 uppercase">Monthly budget</label>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {[500, 1000, 2000, 5000, 10000, 25000].map((b) => (
                <button
                  key={b}
                  onClick={() => setMonthlyBudget(b)}
                  className={cn(
                    "rounded-lg px-2 py-1.5 text-xs transition border",
                    monthlyBudget === b
                      ? "bg-emerald-500/15 border-emerald-500/20 text-emerald-300"
                      : "border-white/5 text-ink-400 hover:text-ink-200",
                  )}
                >
                  {cur}
                  {b >= 1000 ? `${b / 1000}K` : b}
                </button>
              ))}
            </div>
          </div>
        </div>
      </BentoCard>

      {/* Chat */}
      <div className="lg:col-span-3 flex flex-col gap-4">
        {/* Quick questions */}
        {messages.length === 0 && (
          <div className="grid gap-2 md:grid-cols-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                onClick={() => ask(q)}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm text-ink-300 transition hover:bg-white/10 hover:text-ink-100"
              >
                <ChevronRight size={14} className="shrink-0 text-emerald-400" />
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Messages */}
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "rounded-xl p-4 text-sm",
                m.role === "user"
                  ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-200 ml-12"
                  : "bg-white/5 border border-white/10 text-ink-200 mr-4",
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                {m.role === "ai" ? (
                  <Bot size={14} className="text-emerald-400" />
                ) : (
                  <Wallet size={14} />
                )}
                <span className="text-[10px] text-ink-500 uppercase">
                  {m.role === "ai" ? "AI Advisor" : "You"}
                </span>
              </div>
              <div className="whitespace-pre-wrap">{m.text}</div>
            </div>
          ))}
          {mutation.isPending && (
            <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 p-4">
              <Loader2 size={16} className="animate-spin text-emerald-400" />
              <span className="text-sm text-ink-400">Thinking...</span>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && ask(input)}
            placeholder="Ask anything about safe investing..."
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-ink-100 placeholder:text-ink-500 outline-none focus:border-emerald-500/30"
          />
          <button
            onClick={() => ask(input)}
            disabled={mutation.isPending || !input.trim()}
            className="grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/20 text-emerald-400 transition hover:bg-emerald-500/30 disabled:opacity-40"
          >
            <Send size={18} />
          </button>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 rounded-lg bg-yellow-500/5 border border-yellow-500/10 px-3 py-2">
          <AlertTriangle size={12} className="mt-0.5 shrink-0 text-yellow-500" />
          <p className="text-[10px] text-yellow-500/70">
            This is educational guidance, not financial advice. Past returns don&apos;t guarantee
            future results. Always do your own research before investing. Consult a SEBI-registered
            advisor for personalized advice.
          </p>
        </div>
      </div>
    </div>
  );
}
