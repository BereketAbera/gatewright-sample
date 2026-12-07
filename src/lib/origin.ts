// What the app does for one tenant page in the test: wait for a slot, then "fetch data" for 50 ms.
// The app handles 16 pages at a time. This stands in for the cost of a real server-rendered page,
// so that a flood shows up as waiting, the way it does in production.
type Lab = { rendered: Record<string, number>; total: number; active: number; queue: (() => void)[]; maxQueue: number };
const g = globalThis as unknown as { __lab?: Lab };
export const lab: Lab = (g.__lab ??= { rendered: {}, total: 0, active: 0, queue: [], maxQueue: 0 });

export const CAPACITY = 16;
export const PAGE_MS = 50;

export async function renderCost(cls: string) {
  if (lab.active >= CAPACITY) {
    await new Promise<void>((resolve) => { lab.queue.push(resolve); lab.maxQueue = Math.max(lab.maxQueue, lab.queue.length); });
  }
  lab.active++;
  try {
    await new Promise((r) => setTimeout(r, PAGE_MS));
    lab.total++;
    lab.rendered[cls] = (lab.rendered[cls] ?? 0) + 1;
  } finally {
    lab.active--;
    lab.queue.shift()?.();
  }
}

export function resetLab() { lab.rendered = {}; lab.total = 0; lab.maxQueue = 0; }
