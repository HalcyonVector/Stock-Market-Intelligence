import { cn } from "@/lib/utils";

/** One headline figure of the rebalancing result. */
export function SummaryCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: any;
  color: string;
}) {
  const colors: Record<string, string> = {
    emerald: "text-emerald-400 bg-emerald-500/15",
    amber: "text-amber-400 bg-amber-500/15",
    red: "text-red-400 bg-red-500/15",
    blue: "text-blue-400 bg-blue-500/15",
    purple: "text-purple-400 bg-purple-500/15",
  };
  const [text, bg] = (colors[color] || colors.blue).split(" ");
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
      <Icon size={18} className={cn("mx-auto", text)} />
      <p className="mt-1.5 text-lg font-bold text-ink-100">{value}</p>
      <p className="text-[10px] text-ink-500">{label}</p>
    </div>
  );
}
