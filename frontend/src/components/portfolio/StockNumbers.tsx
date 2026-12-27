"use client";

/** One small number box per stock, for shares owned or target weights. */
export function StockNumbers({
  symbols,
  values,
  onChange,
  label,
  suffix,
  children,
}: {
  symbols: string[];
  values: Record<string, number>;
  onChange: (values: Record<string, number>) => void;
  label: string;
  suffix?: string;
  children?: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-[10px] uppercase text-ink-500">{label}</legend>
      <div className="grid grid-cols-3 gap-2 md:grid-cols-5 lg:grid-cols-8">
        {symbols.map((sym) => (
          <label key={sym} className="rounded-lg border border-white/10 bg-white/5 p-2">
            <span className="block truncate text-[10px] text-ink-500" title={sym}>
              {sym}
            </span>
            <span className="flex items-center gap-1">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder="0"
                value={values[sym] || ""}
                onChange={(e) =>
                  onChange({ ...values, [sym]: Math.max(0, Number(e.target.value)) })
                }
                className="w-full min-w-0 bg-transparent text-sm text-ink-100 outline-none"
              />
              {suffix && <span className="text-[10px] text-ink-500">{suffix}</span>}
            </span>
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  );
}
