import type { Metadata } from "next";
import Link from "next/link";
import baselineJson from "../../../lab/results/baseline.json";
import layeredJson from "../../../lab/results/layered.json";
import { CAPACITY, PAGE_MS } from "@/lib/origin";
import { OutcomeBar, OutcomeLegend } from "@/components/test/outcome-bar";
import { TRAFFIC, count, ms, seconds, outcome, outcomeText, servedShare, statusBreakdown, type ClassResult, type Run } from "@/components/test/data";

export const metadata: Metadata = { title: "The test" };

// The recorded results. Nothing on this page is typed in by hand: every figure comes from these two files.
const baseline = baselineJson as unknown as Run;
const layered = layeredJson as unknown as Run;
// Row headers sit inside .table, whose th rule is written for column headers.
const ROW_TH = "p-3! text-left! text-[.9375rem]! font-normal! normal-case! tracking-normal! text-ink! align-top!";
const RUNS = [
  { id: "baseline", label: "Baseline", run: baseline },
  { id: "layered", label: "Layered", run: layered },
];

function replayLength(): string {
  const a = baseline.seconds, b = layered.seconds;
  if (typeof a === "number" && typeof b === "number" && a !== b) return `${count(a)}-second and ${count(b)}-second`;
  const s = a ?? b;
  return typeof s === "number" ? `${count(s)}-second` : "recorded";
}

function RunRow({ label, c }: { label: string; c: ClassResult | undefined }) {
  const o = outcome(c);
  const codes = statusBreakdown(c);
  return (
    <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
      <div className="flex items-baseline justify-between gap-3 sm:block">
        <div className="text-sm font-semibold">{label}</div>
        <div className="small num whitespace-nowrap sm:mt-0.5">{o.sent > 0 ? `${servedShare(o)} served` : "no data"}</div>
      </div>
      <div className="min-w-0">
        <OutcomeBar o={o} />
        <p className="num mt-2 text-sm font-medium">{outcomeText(o)}</p>
        {codes.length > 0 && (
          <p className="small num mt-0.5">
            Replies: {codes.map((s) => `${s.label} × ${count(s.n)}`).join(", ")}
          </p>
        )}
        <dl className="small num mt-2 flex flex-wrap gap-x-4 gap-y-0.5">
          {[
            ["Reached the app", count(c?.reachedApp)],
            ["Answered from cache", count(c?.servedFromCache)],
            ["p50", ms(c?.p50ms)],
            ["p95", ms(c?.p95ms)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="inline">{k}: </dt>
              <dd className="inline font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

export default function TestPage() {
  const length = replayLength();
  const perSecond = Math.round((CAPACITY * 1000) / PAGE_MS);
  const runSeconds = baseline.seconds ?? layered.seconds;

  return (
    <div className="flex flex-col gap-14">
      <header>
        <p className="eyebrow">The test</p>
        <h1 className="h1 mt-2 max-w-[22ch]">One burst of mixed traffic, replayed against both configs</h1>
        <p className="lede mt-4">
          I sent the same {length} replay of mixed traffic through the baseline config and then through the layered config.
          Each run was against a freshly started copy of the app, so nothing carried over from one to the other.
        </p>
      </header>

      <section aria-labelledby="sent">
        <h2 id="sent" className="h2">What was sent</h2>
        <p className="prose mt-2 text-muted">
          Customers and search crawlers are on the sites from the start. The fake crawlers, scanners, 404 flood and scraper swarm arrive {(layeredJson as { leadInSeconds?: number }).leadInSeconds ?? 0} seconds later and stay for {layered.seconds} seconds, the way a burst lands on sites already in use. The request counts differ by a few between the runs because each client starts at a random moment.
        </p>
        <div className="card scroll-x mt-5 p-0" role="region" aria-label="What was sent, table" tabIndex={0}>
          <table className="table min-w-[44rem]">
            <caption className="sr-only">The kinds of traffic in the replay, with clients and requests sent in each run</caption>
            <thead>
              <tr>
                <th scope="col">Traffic</th>
                <th scope="col" className="r">Clients</th>
                <th scope="col" className="r">Sent, baseline</th>
                <th scope="col" className="r">Sent, layered</th>
                <th scope="col">What they ask for</th>
              </tr>
            </thead>
            <tbody>
              {TRAFFIC.map((t, i) => {
                const b = baseline.classes?.[t.id], l = layered.classes?.[t.id];
                const clients = count(b?.clients ?? l?.clients);
                return (
                  <tr key={t.id}>
                    <th scope="row" className={`${ROW_TH} ${i === TRAFFIC.length - 1 ? "border-b-0!" : ""}`}>
                      <span className={`chip chip-${t.kind}`}>{t.label}</span>
                    </th>
                    <td className="r num">{clients}</td>
                    <td className="r num">{count(b?.sent)}</td>
                    <td className="r num">{count(l?.sent)}</td>
                    <td className="text-muted">{t.asks(clients)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="happened">
        <h2 id="happened" className="h2">What happened to each kind of traffic</h2>
        <div className="prose mt-2 text-muted">
          <p>
            Each bar is every request that kind of traffic sent in one run, split by how it ended. The counts are written out under each bar.
          </p>
          <p>
            &ldquo;Reached the app&rdquo; is the number of pages the app built for that traffic. The app finishes a page even when the
            requester has stopped waiting, so this can be higher than the number served. p50 and p95 are the times within which half,
            and 95 in 100, of the served requests came back.
          </p>
        </div>
        <div className="card mt-5">
          <OutcomeLegend />
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {TRAFFIC.map((t) => {
            const clients = baseline.classes?.[t.id]?.clients ?? layered.classes?.[t.id]?.clients;
            return (
              <section key={t.id} aria-labelledby={`class-${t.id}`} className="card min-w-0">
                <h3 id={`class-${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className={`chip chip-${t.kind}`}>{t.label}</span>
                  <span className="small num font-normal">{typeof clients === "number" ? `${count(clients)} clients` : "no data"}</span>
                </h3>
                <div className="mt-4 flex flex-col gap-5">
                  {RUNS.map((r, i) => (
                    <div key={r.id} className={i > 0 ? "rule pt-5" : undefined}>
                      <RunRow label={r.label} c={r.run.classes?.[t.id]} />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="app">
        <h2 id="app" className="h2">What the app saw</h2>
        <div className="card scroll-x mt-5 max-w-3xl p-0" role="region" aria-label="What the app saw, table" tabIndex={0}>
          <table className="table min-w-[30rem]">
            <caption className="sr-only">The app during each run: pages rendered, longest queue and time to answer again</caption>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col" className="r">Baseline</th>
                <th scope="col" className="r">Layered</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Pages rendered", b: count(baseline.app?.rendered), l: count(layered.app?.rendered) },
                { label: "Longest queue of waiting renders", b: count(baseline.app?.longestQueue), l: count(layered.app?.longestQueue) },
                { label: "Time until the app answered a new request after the replay stopped", b: seconds(baseline.app?.answeredAgainAfterMs), l: seconds(layered.app?.answeredAgainAfterMs) },
              ].map((row, i, rows) => (
                <tr key={row.label}>
                  <th scope="row" className={`${ROW_TH} ${i === rows.length - 1 ? "border-b-0!" : ""}`}>{row.label}</th>
                  <td className="r num font-medium">{row.b}</td>
                  <td className="r num font-medium">{row.l}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="prose small mt-3">
          The test app builds {count(CAPACITY)} pages at a time and each takes {count(PAGE_MS)} ms, about {count(perSecond)} pages a second.
          It stands in for a real server-rendered page.
        </p>
      </section>

      <section aria-labelledby="limits">
        <h2 id="limits" className="h2">What this test does not show</h2>
        <ul className="prose mt-4 list-disc space-y-2.5 pl-5">
          <li>It ran on one laptop, with the replay, Nginx and the app sharing the machine. Read the two columns against each other, not as production numbers.</li>
          <li>The app is a stand-in with a fixed cost per page. A real app&rsquo;s cost varies by page and by tenant.</li>
          <li>
            The replay plays Cloudflare&rsquo;s part by sending the visitor&rsquo;s address in <code className="code-inline">CF-Connecting-IP</code> from
            127.0.0.1. Cloudflare&rsquo;s own rules were not part of the run.
          </li>
          <li>
            CrowdSec, the ban after five 404s and the browser challenge from the baseline were not reproduced; they act beside Nginx.{" "}
            <Link href="/config" className="link">The config page</Link> shows the CrowdSec scenario I would add, marked as not run.
          </li>
          <li>
            In the baseline the 404 flood shows as refused, because the answer was a 404. Those 404s came from the app after it had done a
            page&rsquo;s work, which is the cost the brief describes: read &ldquo;Reached the app&rdquo; for that row. In the layered run
            the file-looking names never reach the app. Made-up page names without a file ending still do, once a minute each at most, and
            they draw on the site&rsquo;s render budget; making that 404 cheap inside the app is in <Link href="/plan" className="link">the plan</Link>.
          </li>
          <li>
            The scraper swarm still got pages in the layered run. The aim of this layer is that customers and crawlers are served and the
            app stays up, not that scraping drops to zero.
          </li>
          <li>
            The baseline is Nginx alone, so it is harsher than the real platform: CrowdSec would probably have banned some of the scanner
            and swarm addresses partway through the burst.
          </li>
          <li>
            The customers in the replay read 18 popular pages, and those were in the cache when the bots arrived three seconds later. A
            customer opening a page nobody has read lately competes with the swarm for that site&rsquo;s render budget and can get a 503.
            That case is not measured here. The answers to it are the last good copy, a longer cache for public pages, and the app marking
            them cacheable.
          </li>
          <li>
            A request carrying a cookie that looks like a session skips the cache and is counted against a second budget for the same site.
            A made-up cookie cannot get past the ceiling, but it can spend that site&rsquo;s member budget. The lasting fix is a signed
            session that Nginx or the app verifies.
          </li>
          <li>
            The replay sends pages only. The allowance for navigation data, the image route and the budget for cookie-carrying requests are
            in the config and were checked by hand, not under load.
          </li>
        </ul>
      </section>

      <section aria-labelledby="run">
        <h2 id="run" className="h2">Run it yourself</h2>
        <p className="prose mt-2 text-muted">
          It needs nginx on the PATH and Node 22 or newer. The number is the length of the replay in seconds.
        </p>
        <pre className="codepanel mt-4 max-w-3xl p-4" role="region" aria-label="Commands to run the test" tabIndex={0}>
          <code>{`pnpm install\npnpm build\n./lab/run.sh ${typeof runSeconds === "number" ? runSeconds : ""}`.trimEnd()}</code>
        </pre>
        <p className="prose small mt-3">
          Results are written to <code className="code-inline">lab/results/</code> as <code className="code-inline">baseline.json</code> and{" "}
          <code className="code-inline">layered.json</code>. This page reads those two files when the site is built.
        </p>
      </section>
    </div>
  );
}
