"use client";

/** The saved goals list. */
import { useState, useEffect } from "react";
import { Plus, Target, Trash2 } from "lucide-react";
import { BentoCard } from "@/components/ui/BentoCard";
import { GOALS_KEY, type Goal, loadGoals, monthsUntil, requiredMonthly } from "./saved-goals";
import { NumField, fmtMoney } from "./ToolFields";

export function SavedGoals({ cur }: { cur: string }) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [draft, setDraft] = useState({ name: "", target: 0, saved: 0, deadline: "", rate: 7 });
  const [expenses, setExpenses] = useState(cur === "₹" ? 20000 : 2000);

  useEffect(() => {
    setGoals(loadGoals());
  }, []);
  const save = (next: Goal[]) => {
    setGoals(next);
    try {
      window.localStorage.setItem(GOALS_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };

  const defaultDeadline = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const add = (g: Omit<Goal, "id" | "cur">) => {
    if (!g.name.trim() || g.target <= 0) return;
    save([...goals, { ...g, id: Math.random().toString(36).slice(2, 10), cur }]);
    setDraft({ name: "", target: 0, saved: 0, deadline: "", rate: 7 });
  };
  const mine = goals.filter((g) => g.cur === cur);

  return (
    <BentoCard span="" title="My goals" subtitle="Saved in this browser only. Nothing is uploaded.">
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-xs font-medium text-emerald-300">Start with an emergency fund</p>
            <p className="mt-1 text-[11px] text-ink-400">
              Most guides suggest 6 months of expenses, kept somewhere you can withdraw any day.
            </p>
            <div className="mt-2 flex items-end gap-2">
              <div className="flex-1">
                <NumField
                  label="Monthly expenses"
                  value={expenses}
                  onChange={setExpenses}
                  suffix={cur}
                />
              </div>
              <button
                onClick={() =>
                  add({
                    name: "Emergency fund",
                    target: expenses * 6,
                    saved: 0,
                    deadline: defaultDeadline(),
                    rate: 6.5,
                  })
                }
                className="rounded-lg bg-emerald-500/20 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/30"
              >
                Add {fmtMoney(expenses * 6, cur)}
              </button>
            </div>
          </div>
          <div className="space-y-2 rounded-xl border border-white/10 p-3">
            <label className="block">
              <span className="text-xs text-ink-400">Goal name</span>
              <input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value.slice(0, 40) })}
                placeholder="New laptop, trip, bike…"
                className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-emerald-500/40"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <NumField
                label="Target"
                value={draft.target}
                onChange={(v) => setDraft({ ...draft, target: v })}
                suffix={cur}
              />
              <NumField
                label="Already saved"
                value={draft.saved}
                onChange={(v) => setDraft({ ...draft, saved: v })}
                suffix={cur}
              />
              <label className="block">
                <span className="text-xs text-ink-400">By (month)</span>
                <input
                  type="month"
                  value={draft.deadline || defaultDeadline()}
                  onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none"
                />
              </label>
              <NumField
                label="Expected return"
                value={draft.rate}
                onChange={(v) => setDraft({ ...draft, rate: v })}
                step={0.5}
                suffix="%"
              />
            </div>
            <button
              onClick={() => add({ ...draft, deadline: draft.deadline || defaultDeadline() })}
              disabled={!draft.name.trim() || draft.target <= 0}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 py-2 text-sm font-medium text-ink-100 hover:bg-white/15 disabled:opacity-40"
            >
              <Plus size={14} /> Save goal
            </button>
          </div>
        </div>

        <div className="space-y-2 lg:col-span-3">
          {!mine.length && (
            <div className="grid h-full min-h-[160px] place-items-center rounded-xl border border-dashed border-white/10 p-6 text-center">
              <div>
                <Target size={22} className="mx-auto text-ink-500" />
                <p className="mt-2 text-sm text-ink-400">No goals yet</p>
                <p className="text-xs text-ink-500">
                  Add one on the left and track how much to put away each month.
                </p>
              </div>
            </div>
          )}
          {mine.map((g) => {
            const months = monthsUntil(g.deadline);
            const need = requiredMonthly(g.target, g.saved, months, g.rate);
            const pct = Math.min(100, (g.saved / g.target) * 100);
            return (
              <div key={g.id} className="rounded-xl bg-white/5 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-100">{g.name}</p>
                    <p className="text-[11px] text-ink-500">
                      {fmtMoney(g.saved, cur)} of {fmtMoney(g.target, cur)} · {months} months left
                    </p>
                  </div>
                  <button
                    onClick={() => save(goals.filter((x) => x.id !== g.id))}
                    aria-label={`Delete goal ${g.name}`}
                    className="rounded p-1 text-ink-500 hover:text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="mt-2 h-2 rounded-full bg-white/5">
                  <div
                    className="h-2 rounded-full bg-emerald-500/70 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-ink-300">
                    {need > 0 ? (
                      <>
                        Put away{" "}
                        <span className="font-semibold text-emerald-400">
                          {fmtMoney(need, cur)}/month
                        </span>{" "}
                        at {g.rate}%
                      </>
                    ) : (
                      <span className="font-semibold text-emerald-400">
                        On track: target reached
                      </span>
                    )}
                  </p>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-ink-500">Saved:</span>
                    <input
                      type="number"
                      value={g.saved}
                      min={0}
                      aria-label={`Amount saved for ${g.name}`}
                      onChange={(e) =>
                        save(
                          goals.map((x) =>
                            x.id === g.id
                              ? { ...x, saved: Math.max(0, Number(e.target.value) || 0) }
                              : x,
                          ),
                        )
                      }
                      className="w-24 rounded border border-white/10 bg-white/5 px-2 py-1 text-xs outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </BentoCard>
  );
}
