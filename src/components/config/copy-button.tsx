"use client";
import { useEffect, useRef, useState } from "react";

export function CopyButton({ text, name }: { text: string; name: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function copy() {
    let next: "copied" | "failed" = "copied";
    try { await navigator.clipboard.writeText(text); } catch { next = "failed"; }
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 3000);
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-3">
      <span role="status" aria-live="polite" className="small font-medium">
        {state === "copied" ? "Copied" : state === "failed" ? "Could not copy. Select the text instead." : ""}
      </span>
      <button type="button" className="btn" onClick={copy}>
        Copy<span className="sr-only"> {name}</span>
      </button>
    </span>
  );
}
