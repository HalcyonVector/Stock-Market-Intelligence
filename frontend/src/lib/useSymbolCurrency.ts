"use client";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Currency code of a ticker being typed, or undefined until it matches a stock. */
export function useSymbolCurrency(symbol: string): "INR" | "USD" | undefined {
  const typed = symbol.trim().toUpperCase();
  const suffixed = /\.(NS|BO)$/.test(typed);

  const [settled, setSettled] = useState(typed);
  useEffect(() => {
    const id = setTimeout(() => setSettled(typed), 250);
    return () => clearTimeout(id);
  }, [typed]);

  const { data: matches } = useQuery<Array<{ symbol: string; market: string }>>({
    queryKey: ["search", settled],
    queryFn: () => api.search(settled),
    enabled: settled.length > 0 && !suffixed,
    staleTime: 60 * 60_000,
  });

  if (suffixed) return "INR";
  if (settled !== typed) return undefined;
  const match = matches?.find((m) => m.symbol === typed);
  if (!match) return undefined;
  return match.market === "IN" ? "INR" : "USD";
}
