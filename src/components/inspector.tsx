"use client";
import { useId, useMemo, useState } from "react";
import { decide, rules, steadyRate, type LabRequest, type TrafficClass } from "@/lib/engine";

const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";

type Preset = { id: string; label: string; req: LabRequest; perSecond: number };
const presets: Preset[] = [
  { id: "customer",  label: "A customer reading a menu",        perSecond: 0.5, req: { host: "www.olive-ember.example", path: "/menu", userAgent: BROWSER, ip: "203.0.113.24", cookie: "" } },
  { id: "member",    label: "A signed-in customer",             perSecond: 0.5, req: { host: "fernhill-yoga.example", path: "/booking", userAgent: BROWSER, ip: "203.0.113.118", cookie: "session=4f1c" } },
  { id: "googlebot", label: "Googlebot, from Google",           perSecond: 4,   req: { host: "shop.harbour-cycle.example", path: "/offers", userAgent: GOOGLEBOT, ip: "66.249.66.12", cookie: "" } },
  { id: "fake",      label: "“Googlebot”, from elsewhere", perSecond: 3, req: { host: "shop.harbour-cycle.example", path: "/catalog/item-88", userAgent: GOOGLEBOT, ip: "192.0.2.44", cookie: "" } },
  { id: "probe",     label: "A scanner looking for WordPress",  perSecond: 2,   req: { host: "www.olive-ember.example", path: "/wp-login.php", userAgent: "Mozilla/5.0 zgrab/0.x", ip: "198.51.100.7", cookie: "" } },
  { id: "flood",     label: "The 404 flood: /sftp-config.json", perSecond: 0.5, req: { host: "fernhill-yoga.example", path: "/sftp-config.json", userAgent: BROWSER, ip: "100.72.14.201", cookie: "" } },
  { id: "scraper",   label: "One address of a scraper swarm",   perSecond: 5,   req: { host: "www.olive-ember.example", path: "/catalog/item-2217?ref=83121", userAgent: BROWSER, ip: "100.64.0.31", cookie: "" } },
  { id: "unknown",   label: "A hostname that is not a customer", perSecond: 1,  req: { host: "old-campaign.example", path: "/", userAgent: BROWSER, ip: "203.0.113.90", cookie: "" } },
];

const classLabel: Record<TrafficClass, string> = { customer: "Visitor", crawler: "Verified search crawler", automation: "Unverified automation", hostile: "Probe" };
const statusText: Record<number, string> = { 200: "200 OK", 403: "403 Forbidden", 404: "404 Not Found", 444: "Connection closed, no reply (Nginx 444)" };

export function Inspector() {
  const [active, setActive] = useState<string | null>("customer");
  const [req, setReq] = useState<LabRequest>(presets[0].req);
  const [perSecond, setPerSecond] = useState(presets[0].perSecond);
  const uid = useId();
  const d = useMemo(() => decide(req), [req]);
  const rps = Math.min(Math.max(perSecond || 0, 0), 50);
  const rate = useMemo(() => steadyRate(rps, 30), [rps]);
  const set = (patch: Partial<LabRequest>) => { setActive(null); setReq((r) => ({ ...r, ...patch })); };
  const field = (key: keyof LabRequest, label: string, hint?: string) => (
    <div>
      <label className="label" htmlFor={`${uid}-${key}`}>{label}</label>
      <input id={`${uid}-${key}`} className="field mono" value={req[key] ?? ""} spellCheck={false} autoCapitalize="none" autoCorrect="off"
        aria-describedby={hint ? `${uid}-${key}-hint` : undefined} onChange={(e) => set({ [key]: e.target.value })} />
      {hint && <p id={`${uid}-${key}-hint`} className="small mt-1">{hint}</p>}
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="space-y-5">
        <fieldset>
          <legend className="label">Start from an example</legend>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button key={p.id} type="button" aria-pressed={active === p.id}
                className={`btn !min-h-9 !px-3 text-sm ${active === p.id ? "!border-accent !bg-accent-tint !text-accent" : ""}`}
                onClick={() => { setActive(p.id); setReq(p.req); setPerSecond(p.perSecond); }}>
                {p.label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="card space-y-4">
          <p className="h3">The request</p>
          {field("host", "Hostname", `Customer sites in the sample: ${Object.keys(rules.hostnames).join(", ")}`)}
          {field("path", "Path")}
          {field("userAgent", "User agent")}
          {field("ip", "Visitor address", "As Cloudflare reports it in CF-Connecting-IP. Googlebot's sample range is 66.249.64.0/19.")}
          {field("cookie", "Cookie", "A cookie whose name contains session, auth or token marks a signed-in visitor.")}
          <div>
            <label className="label" htmlFor={`${uid}-rate`}>Requests a second from this address, kept up for 30 seconds</label>
            <input id={`${uid}-rate`} className="field num max-w-32" type="number" min={0} max={50} step={0.5} value={perSecond}
              onChange={(e) => setPerSecond(Number(e.target.value))} />
          </div>
        </div>
      </div>

      <div className="space-y-5" aria-live="polite">
        <div className="card">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className={`chip chip-${d.trafficClass}`}>{classLabel[d.trafficClass]}</span>
            <span className="mono font-semibold">{statusText[d.status]}</span>
          </div>
          <p className="mt-3 text-lg font-semibold tracking-tight">{d.summary}</p>
          <dl className="small mt-4 grid gap-x-6 gap-y-1 sm:grid-cols-3">
            <div><dt className="inline">Per-address limits: </dt><dd className="inline font-semibold text-ink">{d.rateLimited ? "counted" : "not counted"}</dd></div>
            <div><dt className="inline">Page cache: </dt><dd className="inline font-semibold text-ink">{d.status !== 200 ? "not reached" : d.cacheable ? "used" : "skipped"}</dd></div>
            <div><dt className="inline">Render budget: </dt><dd className="inline font-semibold text-ink">{d.budgeted ? "counted on a miss" : "not counted"}</dd></div>
          </dl>
        </div>

        <div className="card">
          <p className="h3">The rules it meets, in Nginx&apos;s order</p>
          <ol className="mt-4 space-y-0">
            {d.steps.map((s, i) => (
              <li key={s.id} className={`relative grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 pb-5 last:pb-0 ${s.result === "not-reached" ? "opacity-55" : ""}`}>
                {i < d.steps.length - 1 && <span aria-hidden className="absolute left-[.8125rem] top-7 h-[calc(100%-1.75rem)] w-px bg-line" />}
                <span aria-hidden className={`num mt-0.5 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
                  s.result === "decided" ? "border-ink bg-ink text-white" : s.result === "passed" ? "border-accent bg-accent-tint text-accent" : "border-line bg-paper text-muted"}`}>{i + 1}</span>
                <div className="min-w-0">
                  <p className="font-semibold">
                    {s.title}
                    {s.result === "decided" && <span className="badge ml-2 !bg-ink !text-white">decides</span>}
                  </p>
                  <p className="small mt-0.5">{s.detail}</p>
                  {s.result !== "not-reached" && <p className="mt-1.5"><code className="code-inline">{s.config}</code></p>}
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="card">
          <p className="h3">At {rps} {rps === 1 ? "request" : "requests"} a second for 30 seconds</p>
          {d.status !== 200 ? (
            <p className="small mt-2">Every one of the {rate.sent} requests gets the answer above. Refused requests are never counted against a limit, so they cannot use up anyone&apos;s allowance.</p>
          ) : !d.rateLimited ? (
            <p className="small mt-2">All {rate.sent} requests pass. {d.trafficClass === "crawler" ? "A verified crawler has no per-address limit." : "Build assets are not rate limited."}</p>
          ) : (
            <>
              <div className="mt-3 flex h-3 overflow-hidden rounded-full border border-line bg-paper" role="img"
                aria-label={`${rate.passed} of ${rate.sent} requests pass the per-address limits; ${rate.limited} get 429.`}>
                <span className="bg-ink" style={{ width: `${rate.sent ? (rate.passed / rate.sent) * 100 : 0}%` }} />
              </div>
              <p className="small mt-2">
                <span className="num font-semibold text-ink">{rate.passed}</span> of <span className="num">{rate.sent}</span> pass the per-address limits
                {rate.limited > 0 ? <>; <span className="num font-semibold text-ink">{rate.limited}</span> get <span className="mono">429 Too Many Requests</span>.</> : "."}
                {" "}The limit is {rules.perClient.rate} a second on one site with a burst of {rules.perClient.burst}, so a person clicking quickly is never slowed and a loop is held to the rate.
                {d.budgeted && " Requests that pass and miss the cache also count against the site's render budget."}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
