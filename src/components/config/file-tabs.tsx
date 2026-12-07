"use client";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";

export type FileTab = { id: string; label: string; hint?: string; panel: ReactNode };

// Tabs with automatic activation: arrow keys, Home and End move between files.
export function FileTabs({ tabs, label }: { tabs: FileTab[]; label: string }) {
  const base = useId();
  const [active, setActive] = useState(tabs[0]?.id);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(tabs[next].id);
    const button = e.currentTarget.parentElement?.children[next];
    if (button instanceof HTMLElement) button.focus();
  }

  return (
    <div>
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
        {tabs.map((t, i) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`mono inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 font-medium ${
                selected ? "border-code bg-code text-code-ink" : "border-line bg-surface text-ink hover:border-muted"
              }`}
            >
              {t.label}
              {t.hint && <span className={`font-sans text-xs font-normal ${selected ? "text-code-ink" : "text-muted"}`}>{t.hint}</span>}
            </button>
          );
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`} hidden={t.id !== active} className="mt-5">
          {t.panel}
        </div>
      ))}
    </div>
  );
}
