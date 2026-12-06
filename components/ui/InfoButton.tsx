"use client";

import { useEffect, useId, useRef, useState } from "react";
import { getMetric } from "@/lib/metrics";

/** (i) button that opens a metric's definition from lib/metrics.ts. Keyboard: Enter/Space opens, Esc closes. */
export function InfoButton({ metric, align = "left" }: { metric: string; align?: "left" | "right" }) {
  const def = getMetric(metric);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!def) return null;
  return (
    <span ref={ref} className="relative inline-flex">
      <button
        ref={btnRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`What is ${def.label}?`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-full border border-faint font-serif text-[12px] italic leading-none text-muted hover:border-terra hover:text-terra-ink"
      >
        i
      </button>
      {open && (
        <span
          id={id}
          role="dialog"
          aria-label={`${def.label} definition`}
          className={`absolute top-6 z-30 block w-[320px] border border-line bg-panel p-4 text-left normal-case tracking-normal shadow-[0_8px_24px_rgba(28,28,26,0.08)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <span className="display block text-[18px] text-ink">{def.label}</span>
          <span className="mt-2 block text-[13px] leading-relaxed text-ink-2">{def.definition}</span>
          <span className="mt-3 block border-t border-line pt-3 font-mono text-[11.5px] leading-relaxed text-ink-2">{def.formula}</span>
          {(def.targetLabel || def.target !== undefined) && (
            <span className="mt-3 block text-[12px] text-muted">
              Target: <span className="text-ink">{def.targetLabel ?? def.target}</span>
              {def.proposal && <span className="ml-2 eyebrow text-[10px] text-terra-ink">Proposal</span>}
            </span>
          )}
          {def.promise && <span className="mt-1 block text-[12px] text-muted">Customer promise: {def.promise}</span>}
        </span>
      )}
    </span>
  );
}
