import type { ReactNode } from 'react';

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="border-b border-white/5 px-4 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-zinc-400">{title}</h4>
        {right}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, fmt }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between text-xs text-zinc-300">
        <span>{label}</span>
        <span className="font-mono text-zinc-400">{fmt ? fmt(value) : value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="range w-full" />
    </label>
  );
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly T[] | { value: T; label: string }[]; onChange: (v: T) => void }) {
  const opts = (options as readonly (T | { value: T; label: string })[]).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  return (
    <label className="block">
      <div className="mb-1 text-xs text-zinc-300">{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="w-full rounded-md border border-white/10 bg-zinc-900 px-2 py-1.5 text-sm text-zinc-100 outline-none focus:border-white/30">
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Chips<T extends string>({ value, options, onChange, accent, cols = 3 }: { value: T; options: readonly T[] | { value: T; label: string }[]; onChange: (v: T) => void; accent: string; cols?: number }) {
  const opts = (options as readonly (T | { value: T; label: string })[]).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))` }}>
      {opts.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={`truncate rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${on ? 'text-black' : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10'}`}
            style={on ? { background: accent, borderColor: accent } : undefined}
            title={o.label}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ label, value, onChange, accent }: { label: string; value: boolean; onChange: (v: boolean) => void; accent: string }) {
  return (
    <button onClick={() => onChange(!value)} className="flex w-full items-center justify-between text-xs text-zinc-300">
      <span>{label}</span>
      <span className="relative h-5 w-9 rounded-full transition" style={{ background: value ? accent : '#3f3f46' }}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${value ? 'left-[18px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

export function Btn({ children, onClick, accent, primary, disabled, title }: { children: ReactNode; onClick: () => void; accent?: string; primary?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-40 ${primary ? 'text-black hover:brightness-110' : 'border border-white/10 bg-white/5 text-zinc-100 hover:bg-white/10'}`}
      style={primary ? { background: accent } : undefined}
    >
      {children}
    </button>
  );
}

export function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="font-mono text-lg font-bold" style={{ color: accent ?? '#fff' }}>
        {value}
      </div>
    </div>
  );
}

export function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-lg border border-white/5 bg-white/[0.02] px-4 py-3">
      <summary className="cursor-pointer list-none text-sm font-semibold text-zinc-200 marker:hidden">
        <span className="mr-2 inline-block transition group-open:rotate-90">›</span>
        {q}
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-zinc-400">{a}</p>
    </details>
  );
}
