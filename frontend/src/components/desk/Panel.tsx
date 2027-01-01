import { cn } from "@/lib/utils";

/** One area of the trading desk: a heading, a short note and its content. */
export function Panel({
  title,
  note,
  className,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col px-4 py-3.5 sm:px-5", className)}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-bold text-ink-50">{title}</h2>
        {note && <div className="text-xs text-ink-400">{note}</div>}
      </div>
      {children}
    </section>
  );
}

export function PanelEmpty({ loading, what }: { loading: boolean; what: string }) {
  return (
    <p className="flex min-h-[120px] flex-1 items-center justify-center text-sm text-ink-400">
      {loading ? `Loading ${what}...` : `The ${what} could not be loaded right now.`}
    </p>
  );
}
