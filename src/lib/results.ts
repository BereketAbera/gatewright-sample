// The recorded test results, and the few figures the pages quote from them. Nothing here is typed in
// by hand: every number comes from the files the replay wrote.
import baselineJson from "../../lab/results/baseline.json";
import layeredJson from "../../lab/results/layered.json";
import fixturesJson from "../../lab/results/fixtures.json";

export type ClassResult = { clients: number; sent: number; status: Record<string, number>; servedFromCache: number; reachedApp: number; p50ms: number | null; p95ms: number | null; maxMs: number | null };
export type Run = { name: string; seconds: number; app: { rendered: number; byClass: Record<string, number>; longestQueue: number; answeredAgainAfterMs?: number }; classes: Record<string, ClassResult> };

export const baseline = baselineJson as unknown as Run;
export const layered = layeredJson as unknown as Run;
/** How many single requests were sent to the real Nginx and recorded for the engine's tests. */
export const recordedRequests = (fixturesJson as { singles: unknown[] }).singles.length;

const served = (r: Run, cls: string) => r.classes[cls]?.status["200"] ?? 0;
const sent = (r: Run, cls: string) => r.classes[cls]?.sent ?? 0;
export const servedShare = (r: Run, classes: string[]) => {
  const s = classes.reduce((n, c) => n + sent(r, c), 0);
  return s ? classes.reduce((n, c) => n + served(r, c), 0) / s : 0;
};
export const reached = (r: Run, classes: string[]) => classes.reduce((n, c) => n + (r.classes[c]?.reachedApp ?? 0), 0);
export const pct = (x: number) => `${(x * 100).toFixed(x > 0.995 && x < 1 ? 1 : 0)}%`;
export const ms = (v: number | null | undefined) => (v == null ? "no data" : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${v} ms`);
