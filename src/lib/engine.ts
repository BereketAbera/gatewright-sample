// The layered Nginx config (lab/nginx/layered.conf), written again as plain TypeScript so a page
// can explain any request step by step. It decides nothing in production: Nginx does. The tests
// hold the two together: every request in lab/results/fixtures.json, which records what Nginx
// really answered, must get the same answer here, and every number below must appear in the config.

export type LabRequest = { host: string; path: string; userAgent: string; ip: string; cookie?: string };
export type TrafficClass = "customer" | "crawler" | "automation" | "hostile";
export type StepId = "probe" | "unknown-file" | "fake-crawler" | "static" | "hostname" | "limits" | "cache" | "render-budget" | "app";
export type Step = {
  id: StepId;
  title: string;
  result: "passed" | "decided" | "not-reached";
  detail: string;
  /** The line of layered.conf that does this. */
  config: string;
};
export type Decision = {
  status: 200 | 403 | 404 | 444;
  trafficClass: TrafficClass;
  decidedBy: StepId;
  steps: Step[];
  /** Counted against the per-address limits. Verified crawlers and refused requests are not. */
  rateLimited: boolean;
  /** May be answered from the page cache, and may fill it. Signed-in visitors and API routes never do either. */
  cacheable: boolean;
  /** Counted against the site's anonymous render budget when it is a cache miss. */
  budgeted: boolean;
  summary: string;
};

export const rules = {
  hostnames: { "www.olive-ember.example": "olive-ember", "shop.harbour-cycle.example": "harbour-cycle", "fernhill-yoga.example": "fernhill-yoga" } as Record<string, string>,
  // A sample of two published crawler ranges; production generates the full list daily.
  crawlerRanges: [
    { cidr: "66.249.64.0/19", name: "Googlebot" },
    { cidr: "157.55.39.0/24", name: "Bingbot" },
  ],
  crawlerNames: /(googlebot|bingbot)/i,
  // Both are tested against the path alone, never the query string.
  probeExtension: /\.(php|asp|aspx|jsp|cgi)$/i,
  probePath: /\/(\.env|\.git|wp-login|wp-admin|xmlrpc|phpmyadmin|cgi-bin)(\/|\.|$)/i,
  // URLs that cannot be a page: a dotfile, or a file ending, unless it is under a prefix the app
  // owns or is one of the files the app serves.
  appPrefixes: /^\/(_next|api|\.well-known)\//,
  appFiles: /^\/(robots\.txt|sitemap\.xml|favicon\.ico|icon\.svg|manifest\.webmanifest|og\.png)$/,
  dotPath: /\/\./,
  fileEnding: /\.[a-z0-9]{2,5}$/i,
  notFoundCacheSeconds: 60,
  sessionCookie: /(session|auth|token)[^=;]*=/i,
  perClient: { rate: 2, burst: 8 },   // pages: one address on one customer's site
  perAddress: { rate: 3, burst: 12 }, // pages: one address across every site
  perNav: { rate: 15, burst: 30 },    // in-app navigation data: one address across every site
  renders: { rate: 30, burst: 30 },   // anonymous cache misses, per customer site
  members: { rate: 60, burst: 60 },   // cookie-carrying requests, per customer site
  everyone: { rate: 200, burst: 200 }, // every render, the whole app
  cacheSeconds: 15,
} as const;

const toInt = (ip: string) => {
  const p = ip.trim().split(".").map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0;
};

export function inRange(ip: string, cidr: string) {
  const [base, bits] = cidr.split("/");
  const a = toInt(ip), b = toInt(base);
  if (a === null || b === null) return false;
  const mask = Number(bits) === 0 ? 0 : (~0 << (32 - Number(bits))) >>> 0;
  return (a & mask) === (b & mask);
}

export const verifiedCrawler = (ip: string) => rules.crawlerRanges.find((r) => inRange(ip, r.cidr)) ?? null;

const order: { id: StepId; title: string; config: string }[] = [
  { id: "probe",         title: "Is this a path no customer site has?",        config: "if ($probe_action = close) { return 444; }" },
  { id: "unknown-file",  title: "Does it look like a file the app does not have?", config: "if ($unknown_file) { return 404; }" },
  { id: "fake-crawler",  title: "Does it claim to be a search crawler?",       config: "if ($fake_crawler) { return 403; }" },
  { id: "static",        title: "Is it a build asset?",                        config: "location /_next/static/ { ... }" },
  { id: "hostname",      title: "Is the hostname one of our customers?",       config: 'if ($tenant = "") { return 404; }' },
  { id: "limits",        title: "Per-address limits",                          config: "limit_req zone=perclient burst=8 nodelay; limit_req zone=peraddr burst=12 nodelay;" },
  { id: "cache",         title: "Page cache",                                  config: "proxy_cache pages; proxy_cache_valid 200 15s; proxy_cache_bypass $signed_in $http_x_middleware_prefetch;" },
  { id: "render-budget", title: "Render budgets",                              config: "limit_req zone=renders burst=30 nodelay; limit_req zone=members burst=60 nodelay; limit_req zone=everyone burst=200 nodelay;" },
  { id: "app",           title: "The Next.js app",                             config: "proxy_pass http://app;" },
];

/** What the layered config does with one request that is inside every rate limit. */
export function decide(req: LabRequest): Decision {
  const crawler = verifiedCrawler(req.ip);
  const claims = rules.crawlerNames.test(req.userAgent);
  const signedIn = rules.sessionCookie.test(req.cookie ?? "");
  const tenant = rules.hostnames[req.host.toLowerCase()] ?? "";
  const uri = req.path.split("?")[0]; // rules read the path; the query string never decides
  const isStatic = uri.startsWith("/_next/static/");
  const isApi = uri.startsWith("/api/");
  const details: Partial<Record<StepId, string>> = {};
  let status: Decision["status"] = 200;
  let decidedBy: StepId = "app";
  let trafficClass: TrafficClass = crawler && claims ? "crawler" : "customer";
  let summary = "";

  const probe = rules.probeExtension.test(uri) || rules.probePath.test(uri);
  const unknownFile = !rules.appPrefixes.test(uri) && !rules.appFiles.test(uri) && (rules.dotPath.test(uri) || rules.fileEnding.test(uri));
  if (probe && crawler) {
    status = 404; decidedBy = "probe";
    details.probe = `Yes, but ${req.ip} is a verified ${crawler.name} address, most likely following an old link. It gets a plain 404, so the search engine drops the address and the crawl is not cut off.`;
    summary = "Not found. A verified crawler asking for a probe path is told the page does not exist, and nothing more.";
  } else if (probe) {
    status = 444; decidedBy = "probe"; trafficClass = "hostile";
    details.probe = "Yes. The connection is closed without a reply, before any limit is counted and before the app is asked for anything.";
    summary = "Closed without a reply. One request to a path like this is enough to know what it is.";
  } else {
    details.probe = "No.";
    details["unknown-file"] = unknownFile
      ? "Yes. Pages on this platform have no file ending, and this is not one of the files the app serves. Nginx answers 404 itself and the app is never asked. No ban: an old link to an image lands here too."
      : "No.";
    if (unknownFile) {
      status = 404; decidedBy = "unknown-file";
      summary = "Not found, answered by Nginx. The app is never asked, so a flood of made-up file names costs it nothing.";
    } else if (claims && !crawler) {
      status = 403; decidedBy = "fake-crawler"; trafficClass = "automation";
      details["fake-crawler"] = `Yes, by its user agent, but ${req.ip} is not in a published crawler range. Refused.`;
      summary = "Refused. It uses a search crawler's name from an address that crawler does not use.";
    } else {
      details["fake-crawler"] = claims
        ? `Yes, and ${req.ip} is inside ${crawler!.cidr}, a published ${crawler!.name} range. Verified.`
        : "No. It is treated as a visitor.";
      if (isStatic) {
        decidedBy = "static";
        details.static = "Yes. Fingerprinted files are cached for 30 days and never rate limited.";
        summary = "Served as a build asset, from the cache after the first request.";
      } else {
        details.static = "No, it is a page.";
        if (!tenant) {
          status = 404; decidedBy = "hostname";
          details.hostname = `No. ${req.host} is not a customer hostname, so the app is never asked.`;
          summary = "Not found. The hostname does not belong to a customer.";
        } else {
          details.hostname = `Yes: ${tenant}.`;
          details.limits = crawler
            ? "Not counted. Verified crawlers have no per-address limit, so a crawl is never throttled."
            : `Counted: ${rules.perClient.rate} pages a second on this site (burst ${rules.perClient.burst}) and ${rules.perAddress.rate} a second across all sites (burst ${rules.perAddress.burst}). Over either, the answer is 429. They are loose on purpose: an office of real people can share one address. The small data requests Next.js makes as links come into view have their own allowance (${rules.perNav.rate} a second), so a link-heavy page does not use up a reader's pages.`;
          details.cache = signedIn
            ? "Skipped. A request with a session cookie never gets a cached page and never fills the cache."
            : isApi
              ? "Skipped. API routes have a location of their own with no cache."
              : `Looked up by hostname, path and the parameters pages read (page and q); others such as ?ref= or ?utm_source= are ignored. A copy up to ${rules.cacheSeconds} seconds old is served without asking the app. If the app answers 404, that answer is kept for a minute, so a made-up page name costs one render and not one per request.`;
          const whole = `The whole app is never asked for more than ${rules.everyone.rate} renders a second.`;
          details["render-budget"] = crawler
            ? `Not counted against a site's budget. ${whole}`
            : signedIn
              ? `Counted against this site's budget for cookie-carrying requests (${rules.members.rate} a second), not the anonymous one. Nginx cannot tell a real session from a made-up cookie, so a cookie moves the request to a second budget instead of past the ceiling. ${whole}`
              : `Only on a cache miss: at most ${rules.renders.rate} renders a second for this site (burst ${rules.renders.burst}). Over it, the last good copy is served if there is one, else 503 with Retry-After. ${whole}`;
          details.app = "Renders the page when nothing above answered first.";
          summary = signedIn
            ? "Passed to the app every time: signed-in pages are personal, so they are never cached."
            : crawler
              ? "Served, from the cache when a fresh copy exists. Never throttled."
              : "Served, from the cache when a fresh copy exists.";
        }
      }
    }
  }

  const decidedAt = order.findIndex((o) => o.id === decidedBy);
  const steps: Step[] = order
    .filter((o) => !(o.id === "static" && !isStatic && decidedAt < 3)) // keep the list short when refused early
    .map((o) => {
      const i = order.findIndex((x) => x.id === o.id);
      const result: Step["result"] = i < decidedAt ? "passed" : i === decidedAt ? "decided" : "not-reached";
      return { ...o, result, detail: result === "not-reached" ? "Not reached." : details[o.id] ?? "" };
    });
  const served = status === 200;
  const page = served && !isStatic;
  return {
    status, trafficClass, decidedBy, steps, summary,
    rateLimited: page && !crawler,
    cacheable: served && (isStatic || (!signedIn && !isApi)),
    budgeted: page && !signedIn && !crawler,
  };
}

/**
 * Nginx's limit_req arithmetic with `nodelay`. Each key has a counter that drains at `rate` a
 * second; a request adds one to it, and a request that would take any counter past its `burst` is
 * refused and adds to none of them. `arrivalsMs` are request times in milliseconds, in order.
 */
export function limitReq(limits: readonly { rate: number; burst: number }[], arrivalsMs: number[]) {
  const state = limits.map(() => ({ excess: 0, last: null as number | null }));
  return arrivalsMs.map((t) => {
    const next = state.map((s, i) => (s.last === null ? 0 : Math.max(0, s.excess - (limits[i].rate * (t - s.last)) / 1000 + 1)));
    if (next.some((n, i) => n > limits[i].burst)) return false;
    state.forEach((s, i) => { s.excess = next[i]; s.last = t; });
    return true;
  });
}

/** One address sending `perSecond` page requests a second to one site for `seconds`. */
export function steadyRate(perSecond: number, seconds: number) {
  const sent = Math.max(0, Math.floor(perSecond * seconds));
  const arrivals = Array.from({ length: sent }, (_, i) => (i * 1000) / perSecond);
  const passed = limitReq([rules.perClient, rules.perAddress], arrivals).filter(Boolean).length;
  return { sent, passed, limited: sent - passed };
}
