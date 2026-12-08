import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="border-b border-white/[0.06] px-4 py-3.5 last:border-b-0">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h4 className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-zinc-400">{title}</h4>
        {right}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  fmt,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  fmt?: (v: number) => string;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between text-xs text-zinc-300">
        <span>{label}</span>
        <span className="font-mono tabular-nums text-zinc-200">{fmt ? fmt(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="range w-full cursor-pointer"
      />
    </label>
  );
}

export function Chips<T extends string>({
  value,
  options,
  onChange,
  accent,
  cols = 3,
}: {
  value: T;
  options: readonly T[] | { value: T; label: string; sub?: string }[];
  onChange: (v: T) => void;
  accent: string;
  cols?: number;
}) {
  const opts = (options as readonly (T | { value: T; label: string; sub?: string })[]).map((o) =>
    typeof o === 'string' ? { value: o, label: o, sub: undefined } : o,
  );
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {opts.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`truncate rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
              on
                ? 'text-zinc-950 shadow-sm'
                : 'border-white/[0.08] bg-white/[0.025] text-zinc-300 hover:border-white/20 hover:bg-white/[0.06] hover:text-white'
            }`}
            style={on ? { background: accent, borderColor: accent } : undefined}
            title={o.label}
          >
            <span className="block truncate">{o.label}</span>
            {o.sub && (
              <span className={`block truncate font-mono text-[9px] ${on ? 'text-zinc-900/75' : 'text-zinc-500'}`}>
                {o.sub}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  value,
  onChange,
  accent,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  accent: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between gap-2 text-left text-xs text-zinc-300 hover:text-white"
    >
      <span>
        <span className="block">{label}</span>
        {hint && <span className="block text-[10px] text-zinc-500">{hint}</span>}
      </span>
      <span
        className="relative h-5 w-9 shrink-0 rounded-full transition-colors"
        style={{ background: value ? accent : '#3f3f46' }}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            value ? 'left-[18px]' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export function Btn({
  children,
  onClick,
  accent,
  primary,
  danger,
  disabled,
  title,
  className = '',
}: {
  children: ReactNode;
  onClick: () => void;
  accent?: string;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
        primary
          ? 'text-zinc-950 shadow-sm hover:brightness-110 active:scale-[0.98]'
          : danger
            ? 'border border-red-500/30 bg-red-500/15 text-red-300 hover:bg-red-500/25'
            : 'border border-white/10 bg-white/[0.045] text-zinc-100 hover:border-white/20 hover:bg-white/[0.09] active:scale-[0.98]'
      } ${className}`}
      style={primary ? { background: accent } : undefined}
    >
      {children}
    </button>
  );
}

export function Stat({
  label,
  value,
  accent,
  sub,
}: {
  label: string;
  value: string;
  accent?: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
      <div className="truncate text-[9.5px] font-semibold uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="font-mono text-base font-extrabold tabular-nums leading-tight" style={{ color: accent ?? '#f4f4f5' }}>
        {value}
      </div>
      {sub && <div className="truncate font-mono text-[9.5px] text-zinc-500">{sub}</div>}
    </div>
  );
}

export function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 transition hover:border-white/10">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-zinc-200 marker:hidden">
        <ChevronRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-90" />
        <span>{q}</span>
      </summary>
      <p className="mt-2 pl-6 text-sm leading-relaxed text-zinc-400">{a}</p>
    </details>
  );
}
