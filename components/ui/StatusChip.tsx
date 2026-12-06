import type { Status } from "@/lib/types";

export function StatusChip({ status, text }: { status: Status; text?: string }) {
  if (status === "neutral" && !text) return null;
  const cls =
    status === "on" ? "text-sage-ink" : status === "off" ? "text-rust-ink" : "text-muted";
  const dot = status === "on" ? "bg-sage" : status === "off" ? "bg-rust" : "bg-faint";
  const label = text ?? (status === "on" ? "On target" : "Off target");
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${cls}`}>
      {status === "on" ? (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
          <circle cx="5" cy="5" r="5" className="fill-sage" />
          <path d="M2.8 5.1l1.5 1.5 2.9-3" stroke="#fff" strokeWidth="1.3" fill="none" />
        </svg>
      ) : status === "off" ? (
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
          <circle cx="5" cy="5" r="5" className="fill-rust" />
          <path d="M5 2.4v3.2M5 7.2v.4" stroke="#fff" strokeWidth="1.4" />
        </svg>
      ) : (
        <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
      )}
      {label}
    </span>
  );
}
