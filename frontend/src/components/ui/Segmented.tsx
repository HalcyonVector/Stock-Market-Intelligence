"use client";
import { cn } from "@/lib/utils";

type Option<T> = { id: T; label: string; title?: string };

/** A small row of joined buttons for picking one view. The chosen one is filled. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onPick,
  className,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onPick: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "flex shrink-0 divide-x divide-base-700 overflow-hidden rounded border border-base-700 bg-base-950 text-[13px]",
        className,
      )}
    >
      {options.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          title={o.title}
          onClick={() => onPick(o.id)}
          className={cn(
            "flex-1 whitespace-nowrap px-2.5 py-1 focus-visible:outline-offset-[-2px]",
            value === o.id
              ? "bg-clay-600 font-semibold text-ink-50"
              : "text-ink-300 hover:bg-base-700 hover:text-ink-50",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
