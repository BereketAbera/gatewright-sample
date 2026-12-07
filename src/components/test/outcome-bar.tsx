import type { Outcome } from "./data";

// Outcome fills stay away from the four traffic colors: ink, a grey-green, a hatch and an outline.
const INK = "#1b2320";
const SURFACE = "#fffdf8";
const FILL = {
  served: { background: INK },
  refused: { background: "#9aa59f" },
  noReply: { background: `repeating-linear-gradient(135deg, ${INK} 0 2px, ${SURFACE} 2px 6px)` },
  other: { background: SURFACE },
} as const;

type Key = keyof typeof FILL;
const ORDER: Key[] = ["served", "refused", "noReply", "other"];

// Decorative: the counts are always written out next to the bar.
export function OutcomeBar({ o }: { o: Outcome }) {
  if (o.counted <= 0) {
    return <div aria-hidden="true" className="h-4 rounded-[3px] border border-dashed" style={{ borderColor: "#5c6862" }} />;
  }
  const parts = ORDER.filter((k) => o[k] > 0);
  return (
    <div aria-hidden="true" className="flex h-4 overflow-hidden rounded-[3px]" style={{ border: `1px solid ${INK}`, background: SURFACE }}>
      {parts.map((k, i) => (
        <div key={k} style={{ ...FILL[k], flex: `${o[k]} 1 0%`, minWidth: 4, borderLeft: i > 0 ? `1px solid ${INK}` : undefined }} />
      ))}
    </div>
  );
}

const LEGEND: { key: Key; label: string; detail: string }[] = [
  { key: "served", label: "Served", detail: "the page came back (200)" },
  { key: "refused", label: "Refused on purpose", detail: "403, 404, 429, 503 with Retry-After, or the connection closed without a reply" },
  { key: "noReply", label: "No reply", detail: "nothing came back within 5 seconds" },
  { key: "other", label: "Other", detail: "any other reply, such as a redirect" },
];

export function OutcomeLegend() {
  return (
    <ul aria-label="How to read the bars" className="small flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap">
      {LEGEND.map((l) => (
        <li key={l.key} className="flex items-start gap-2">
          <span aria-hidden="true" className="mt-[.3rem] h-3 w-6 shrink-0 rounded-[3px]" style={{ ...FILL[l.key], border: `1px solid ${INK}` }} />
          <span><strong className="font-semibold text-ink">{l.label}</strong>: {l.detail}</span>
        </li>
      ))}
    </ul>
  );
}
