"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SlidersHorizontal, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { MarketDesk } from "@/components/desk/MarketDesk";
import { CARD_SPECS } from "./cardSpecs";
import { layout } from "./layout";
import {
  CARDS,
  type CardId,
  DEFAULT_SHOWN,
  SHOWN_KEY,
  ORDER_KEY,
  DEFAULT_ORDER,
  loadOrder,
  loadShown,
} from "./cards";
import { SPAN, FoldCell, OrderTile } from "./CardTiles";
import { YourDesk } from "@/components/desk/YourDesk";
import { useMarket } from "@/lib/market";

export function Dashboard() {
  const market = useMarket();
  const [shown, setShown] = useState<Set<CardId>>(new Set(DEFAULT_SHOWN));
  const [order, setOrder] = useState<CardId[]>(DEFAULT_ORDER);
  const [editing, setEditing] = useState(false);
  const [dragId, setDragId] = useState<CardId | null>(null);
  // A ref as well, so pointer moves count before React re-renders.
  const dragRef = useRef<CardId | null>(null);
  const grab = (id: CardId) => {
    dragRef.current = id;
    setDragId(id);
  };

  useEffect(() => {
    setShown(loadShown());
    setOrder(loadOrder());
  }, []);

  // While dragging, move the grabbed tile to wherever the pointer is.
  const dragTo = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest("[data-order-id]");
    const target = el?.getAttribute("data-order-id") as CardId | null;
    const moving = dragRef.current;
    if (!moving || !target || target === moving) return;
    setOrder((prev) => {
      const next = prev.filter((id) => id !== moving);
      next.splice(prev.indexOf(target), 0, moving);
      return next;
    });
  };
  const drop = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragId(null);
    // Save the latest order, including a move still waiting to render.
    setOrder((prev) => {
      try {
        localStorage.setItem(ORDER_KEY, JSON.stringify(prev));
      } catch {
        /* ignore */
      }
      return prev;
    });
  };
  // Follow the pointer on the window: moving a tile in the DOM drops pointer
  // capture, so listeners on the grip would miss the rest of the drag.
  const dragging = dragId !== null;
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => dragTo(e.clientX, e.clientY);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", drop);
    };
    // dragTo and drop only read refs and state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging]);

  const saveOrder = (next: CardId[]) => {
    setOrder(next);
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };
  const move = (id: CardId, d: -1 | 1) => {
    const i = order.indexOf(id),
      j = i + d;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    saveOrder(next);
  };

  const update = (next: Set<CardId>) => {
    setShown(next);
    try {
      localStorage.setItem(SHOWN_KEY, JSON.stringify(Array.from(next)));
    } catch {
      /* ignore */
    }
  };
  const toggle = (id: CardId) => {
    const next = new Set(shown);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    update(next);
  };
  const isDefault =
    shown.size === DEFAULT_SHOWN.length &&
    DEFAULT_SHOWN.every((id) => shown.has(id)) &&
    order.every((id, i) => id === DEFAULT_ORDER[i]);

  const rows = useMemo(
    () => layout(order.filter((id) => shown.has(id)).map((id) => CARD_SPECS[id])),
    [shown, order],
  );
  const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));

  return (
    <div className="dash -mx-4 -my-4 sm:-mx-6 sm:-my-6">
      <h1 className="sr-only">Market dashboard</h1>
      <MarketDesk />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-700 px-4 py-2 sm:px-5">
        <YourDesk market={market} />
        <p className="ml-auto text-xs text-ink-400">Prices are delayed about 15 minutes</p>
        <button
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="flex items-center gap-1.5 rounded border border-base-700 px-3 py-1 text-[13px] text-ink-200 hover:border-clay-400 hover:text-ink-50"
        >
          <SlidersHorizontal size={13} /> Customize
        </button>
      </div>

      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-2 border-b border-base-700 bg-base-950 p-4">
              <div className="grid grid-cols-2 gap-1.5 md:grid-cols-3 xl:grid-cols-5">
                {order.map((id, i) => (
                  <OrderTile
                    key={id}
                    id={id}
                    n={i + 1}
                    label={byId[id].label}
                    on={shown.has(id)}
                    first={i === 0}
                    last={i === order.length - 1}
                    dragging={dragId === id}
                    onToggle={() => toggle(id)}
                    onMove={(d) => move(id, d)}
                    onGrab={() => grab(id)}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 text-xs text-ink-500">
                  Click a name to show or hide it. Drag by the grip
                  <span className="hidden sm:inline"> or use the arrows</span> to change the order.
                  The layout rearranges itself for whatever you pick, and hidden cards stop loading
                  data.
                </p>
                {!isDefault && (
                  <button
                    onClick={() => {
                      update(new Set(DEFAULT_SHOWN));
                      saveOrder(DEFAULT_ORDER);
                    }}
                    className="flex items-center gap-1 text-xs text-ink-500 hover:text-ink-300"
                  >
                    <RotateCcw size={12} /> Reset to default
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {shown.size === 0 && (
        <p className="py-10 text-center text-sm text-ink-400">
          All cards are hidden. Open Customize to pick some.
        </p>
      )}

      {/* One grid per row: each row gets a height that suits what's in it. On
          small screens cards stack at their natural height. Hidden cards
          aren't mounted, so they also stop polling the API. */}
      <div>
        {rows.map((row, ri) => {
          // Rows with a gauge, grid or the briefing grow to fit those exactly
          // (their content varies, e.g. the briefing's length); lists in the
          // row take that height and scroll. Rows of only lists get a set
          // height from their measured contents.
          const solid = row.cards.some((c) => c.spec.kind !== "list");
          return (
            <div
              key={ri}
              data-row-height={row.height}
              style={
                {
                  "--row-h": `${row.height}px`,
                  "--row-min": `${row.minHeight}px`,
                } as React.CSSProperties
              }
              className={cn(
                "dash-row grid grid-cols-12",
                solid ? "dash-row-auto" : "dash-row-fixed",
              )}
            >
              {row.cards.map(({ spec, span }) => {
                const { C } = byId[spec.id];
                return (
                  <FoldCell
                    key={spec.id}
                    id={spec.id}
                    span={span}
                    foldable={spec.kind === "list"}
                    className={cn(
                      "dash-cell col-span-12 min-w-0",
                      SPAN[span],
                      spec.kind === "list" && "dash-scroll",
                      spec.kind === "list" && solid && "dash-contain",
                      spec.kind === "fixed" && "dash-center",
                    )}
                  >
                    <C />
                  </FoldCell>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
