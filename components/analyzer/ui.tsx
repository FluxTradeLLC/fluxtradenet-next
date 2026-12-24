import type { ReactNode } from "react";

export const cardClass = "glass-card rounded-2xl p-5 sm:p-7";
export const inputClass =
  "w-full rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm text-white placeholder:text-muted focus:border-flux-green focus:outline-none focus:ring-2 focus:ring-flux-green/40";

export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-white">
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-2 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning"; children: ReactNode }) {
  return (
    <div
      className={`rounded-xl border px-4 py-3 text-sm ${
        tone === "warning" ? "border-amber-400/40 bg-amber-400/10 text-amber-100" : "border-border bg-surface text-muted"
      }`}
    >
      {children}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-white">{value}</dd>
    </div>
  );
}
