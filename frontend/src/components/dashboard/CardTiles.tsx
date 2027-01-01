"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
  GripVertical,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { CardId } from "./cards";
import { cn } from "@/lib/utils";
// Tailwind only ships classes it can see in the source, so spans are spelled out.
export const SPAN: Record<number, string> = {
  1: "lg:col-span-1",
  2: "lg:col-span-2",
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  5: "lg:col-span-5",
  6: "lg:col-span-6",
  7: "lg:col-span-7",
  8: "lg:col-span-8",
  9: "lg:col-span-9",
  10: "lg:col-span-10",
  11: "lg:col-span-11",
  12: "lg:col-span-12",
};

/** A dashboard cell. Below lg, a list card folds to about half a screen and
 *  offers "Show all" when its content is longer than that. */
export function FoldCell({
  id,
  span,
  foldable,
  className,
  children,
}: {
  id: string;
  span: number;
  foldable: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const cell = ref.current;
    if (!foldable || !cell) return;
    const check = () => {
      const body = cell.querySelector<HTMLElement>(":scope > section > div:last-child");
      setOverflows(!!body && body.scrollHeight > body.clientHeight + 8);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(cell);
    const mo = new MutationObserver(check);
    mo.observe(cell, { childList: true, subtree: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [foldable, open]);

  const folded = foldable && !open;
  return (
    <div
      ref={ref}
      data-card={id}
      data-span={span}
      className={cn(
        className,
        "relative",
        folded && "dash-fold",
        open && "max-lg:[&>section]:pb-14",
      )}
    >
      {children}
      {foldable && (overflows || open) && (
        <button
          onClick={() => {
            setOpen((v) => !v);
            if (open) ref.current?.scrollIntoView({ block: "nearest" });
          }}
          aria-expanded={open}
          className="absolute inset-x-4 bottom-3 flex items-center justify-center gap-1 rounded-lg bg-base-950/80 py-2 text-xs font-medium text-ink-300 hover:text-ink-100 lg:hidden"
        >
          {open ? (
            <>
              Show less <ChevronUp size={14} />
            </>
          ) : (
            <>
              Show all <ChevronDown size={14} />
            </>
          )}
        </button>
      )}
    </div>
  );
}

/** One tile in the Customize grid. Drag the grip (mouse or touch) onto another
 *  tile, or use the arrows, to move it; clicking the name shows or hides it. */
export function OrderTile({
  id,
  n,
  label,
  on,
  first,
  last,
  dragging,
  onToggle,
  onMove,
  onGrab,
}: {
  id: CardId;
  n: number;
  label: string;
  on: boolean;
  first: boolean;
  last: boolean;
  dragging: boolean;
  onToggle: () => void;
  onMove: (d: -1 | 1) => void;
  onGrab: () => void;
}) {
  return (
    <motion.div
      layout
      transition={{ duration: 0.15 }}
      data-order-id={id}
      className={cn(
        "flex min-w-0 items-center gap-1 rounded-lg border py-1 pl-1 pr-1.5 text-xs",
        on
          ? "border-clay-500/30 bg-clay-600/10 text-ink-100"
          : "border-white/10 bg-base-950/60 text-ink-500",
        dragging && "z-10 ring-1 ring-clay-400/60",
      )}
    >
      <button
        aria-label={`Drag ${label}`}
        onPointerDown={(e) => {
          e.preventDefault();
          onGrab();
        }}
        className="shrink-0 cursor-grab touch-none p-0.5 text-ink-500 hover:text-ink-300 active:cursor-grabbing"
      >
        <GripVertical size={13} />
      </button>
      <span className="w-4 shrink-0 text-right font-mono text-[11px] text-ink-500">{n}</span>
      <button
        onClick={onToggle}
        aria-pressed={on}
        title={on ? "Shown: click to hide" : "Hidden: click to show"}
        aria-label={on ? `Hide ${label}` : `Show ${label}`}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left hover:text-ink-50"
      >
        <span className="truncate">{label}</span>
        {on ? (
          <Eye size={11} className="shrink-0 opacity-60" />
        ) : (
          <EyeOff size={11} className="shrink-0" />
        )}
      </button>
      <button
        onClick={() => onMove(-1)}
        disabled={first}
        aria-label={`Move ${label} earlier`}
        className="hidden shrink-0 rounded p-0.5 text-ink-500 hover:text-ink-200 disabled:opacity-25 sm:block"
      >
        <ChevronLeft size={13} />
      </button>
      <button
        onClick={() => onMove(1)}
        disabled={last}
        aria-label={`Move ${label} later`}
        className="hidden shrink-0 rounded p-0.5 text-ink-500 hover:text-ink-200 disabled:opacity-25 sm:block"
      >
        <ChevronRight size={13} />
      </button>
    </motion.div>
  );
}
