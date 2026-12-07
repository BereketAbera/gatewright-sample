// Shapes and helpers for the recorded replay results in lab/results/*.json.
// Every field is optional on purpose: a class or a field may be missing from one of the files.

export type ClassResult = {
  clients?: number;
  sent?: number;
  status?: Record<string, number>;
  servedFromCache?: number;
  reachedApp?: number;
  p50ms?: number | null;
  p95ms?: number | null;
  maxMs?: number | null;
};

export type Run = {
  name?: string;
  seconds?: number;
  app?: { rendered?: number; byClass?: Record<string, number>; longestQueue?: number; answeredAgainAfterMs?: number };
  classes?: Record<string, ClassResult | undefined>;
};

export type Kind = "customer" | "crawler" | "automation" | "hostile";

export type TrafficClass = { id: string; label: string; kind: Kind; asks: (clients: string) => string };

// Color says one thing on this site: the kind of traffic.
export const TRAFFIC: TrafficClass[] = [
  { id: "customer", label: "Customers, not signed in", kind: "customer", asks: () => "Browsers reading a site's main pages." },
  { id: "member", label: "Customers, signed in", kind: "customer", asks: () => "Browsers with a session cookie on account pages." },
  { id: "crawler", label: "Verified search crawlers", kind: "crawler", asks: () => "Googlebot from an address inside Google's published range." },
  { id: "fake", label: "Fake search crawlers", kind: "automation", asks: () => "Googlebot's user agent from other addresses, walking catalog pages." },
  { id: "scanner", label: "Vulnerability scanners", kind: "hostile", asks: () => "Requests for /wp-login.php, /.env, /.git/config and similar." },
  { id: "flood", label: "404 flood", kind: "hostile", asks: () => "URLs that do not exist, such as /sitemap.rss and /sftp-config.json or a made-up page name, with a browser's user agent and a new address for every request. About 840 a minute, as in the brief." },
  { id: "swarm", label: "Scraper swarm", kind: "automation", asks: (clients) => `${clients} addresses, each asking for a different catalog page every time with a random query string.` },
];

const nf = new Intl.NumberFormat("en-US");
export const NO_DATA = "no data";

export function count(n: number | null | undefined): string {
  return typeof n === "number" && Number.isFinite(n) ? nf.format(n) : NO_DATA;
}

// Latency is recorded in whole milliseconds, so 0 means it rounded down.
export function ms(n: number | null | undefined): string {
  if (typeof n !== "number" || !Number.isFinite(n)) return NO_DATA;
  return n < 1 ? "under 1 ms" : `${nf.format(n)} ms`;
}

export function seconds(msValue: number | null | undefined): string {
  if (typeof msValue !== "number" || !Number.isFinite(msValue)) return NO_DATA;
  const s = msValue / 1000;
  return msValue > 0 && s < 0.05 ? "under 0.1 s" : `${s.toFixed(1)} s`;
}

export type Outcome = { sent: number; counted: number; served: number; refused: number; noReply: number; other: number };

// 200 is served. 403, 404, 429, 503 (a site's render budget is spent) and a closed connection are Nginx refusing on purpose.
// "timeout" is no reply within 5 s. Anything else (a redirect, a 5xx) is kept apart as "other".
const REFUSED = new Set(["403", "404", "429", "503", "closed"]);

export function outcome(c: ClassResult | undefined): Outcome {
  const o = { served: 0, refused: 0, noReply: 0, other: 0 };
  for (const [code, n] of Object.entries(c?.status ?? {})) {
    if (typeof n !== "number") continue;
    if (code === "200") o.served += n;
    else if (REFUSED.has(code)) o.refused += n;
    else if (code === "timeout") o.noReply += n;
    else o.other += n;
  }
  const counted = o.served + o.refused + o.noReply + o.other;
  return { ...o, counted, sent: typeof c?.sent === "number" ? c.sent : counted };
}

// Share of sent requests that were served, rounded down so that 99.96% never reads as 100%.
export function servedShare(o: Outcome): string {
  if (o.sent <= 0) return NO_DATA;
  const pct = Math.floor((o.served / o.sent) * 1000) / 10;
  return `${pct % 1 === 0 ? pct.toFixed(0) : pct.toFixed(1)}%`;
}

export function outcomeText(o: Outcome): string {
  if (o.sent <= 0) return NO_DATA;
  const parts = [`${count(o.served)} of ${count(o.sent)} served`];
  if (o.refused) parts.push(`${count(o.refused)} refused`);
  if (o.noReply) parts.push(`${count(o.noReply)} no reply`);
  if (o.other) parts.push(`${count(o.other)} other`);
  return parts.join(" · ");
}

const STATUS_LABEL: Record<string, string> = {
  "200": "200 served",
  "308": "308 redirect",
  "403": "403 refused",
  "404": "404 not found",
  "429": "429 over the address limit",
  "503": "503 site budget spent",
  closed: "connection closed (444)",
  timeout: "no reply in 5 s",
};

export function statusBreakdown(c: ClassResult | undefined): { label: string; n: number }[] {
  const rank = (code: string) => (code === "timeout" ? 1000 : code === "closed" ? 999 : Number(code) || 998);
  return Object.entries(c?.status ?? {})
    .filter(([, n]) => typeof n === "number" && n > 0)
    .sort(([a], [b]) => rank(a) - rank(b))
    .map(([code, n]) => ({ label: STATUS_LABEL[code] ?? code, n }));
}
