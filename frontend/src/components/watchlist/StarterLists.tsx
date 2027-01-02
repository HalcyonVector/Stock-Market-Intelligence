"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/components/ui/Toaster";
import { api } from "@/lib/api";

const STARTERS = [
  { name: "US technology", symbols: ["AAPL", "MSFT", "NVDA", "GOOGL", "META"] },
  {
    name: "Indian banks",
    symbols: ["HDFCBANK.NS", "ICICIBANK.NS", "SBIN.NS", "AXISBANK.NS", "KOTAKBANK.NS"],
  },
  { name: "Steady names", symbols: ["JNJ", "PG", "KO", "WMT", "HINDUNILVR.NS"] },
];

/** Shown while there are no watchlists: one click makes a working list. */
export function StarterLists({ onCreated }: { onCreated: (id: number) => void }) {
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: async (starter: (typeof STARTERS)[number]) => {
      const list = await api.createWatchlist(starter.name);
      for (const symbol of starter.symbols) await api.addToWatchlist(list.id, symbol);
      return list.id as number;
    },
    onSuccess: onCreated,
    onError: (e: Error) => toast("Couldn't make that list", { body: e.message, tone: "error" }),
    onSettled: () => qc.invalidateQueries({ queryKey: ["watchlists"] }),
  });

  return (
    <section className="glass p-4 sm:p-5">
      <h2 className="text-base font-bold text-ink-50">Or start from one of these</h2>
      <ul className="mt-2 divide-y divide-base-700">
        {STARTERS.map((s) => (
          <li key={s.name} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-2.5">
            <span className="w-36 font-semibold text-ink-100">{s.name}</span>
            <span className="flex-1 text-sm text-ink-400">{s.symbols.join(", ")}</span>
            <button onClick={() => create.mutate(s)} disabled={create.isPending} className="btn">
              Use this list
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
