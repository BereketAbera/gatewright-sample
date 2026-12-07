import Link from "next/link";

export const metadata = { title: "The plan" };

const weeks = [
  { when: "Days 1 to 2", title: "Read the logs before changing anything", items: [
    "A week of Nginx access logs around one outage: which hostnames, which paths, how many addresses, how much of it claims to be a crawler.",
    "Whether Nginx sees the visitor's address or Cloudflare's. If the logs show Cloudflare's addresses as the client, every per-address rule so far has been counting Cloudflare. That alone can explain rate limiting that seemed not to work.",
    "The app's slowest routes, and which pages are personal. Agree with the team what “down” means and what number to hold.",
  ] },
  { when: "Days 3 to 5", title: "Sort and count, without refusing anyone yet", items: [
    "The probe pattern, the crawler check and the per-address limits go live log-only: the config's enforce switch off and limit_req_dry_run on. Nginx logs what it would refuse and serves everything.",
    "Compare the would-be refusals with real customers and real crawlers. Adjust the rates to this platform's traffic, not to the sample's.",
    "A log format that records the decision, the cache status and the hostname, so every later question has data behind it.",
  ] },
  { when: "Week 2", title: "Enforce, one layer at a time", items: [
    "Probes and fake crawlers first: they have no false positives to speak of. Then the per-address limits.",
    "The page cache for anonymous pages, then the render budget per customer site, each watched for a day before the next.",
    "CrowdSec: the scenario that bans on the first probe, its search-engine allow-list switched on, and a bait path listed as disallowed in robots.txt, so that a client which ignores the file bans itself.",
    "Limits by network as well as by address, for the networks the logs show a swarm coming from. IPv6 visitors are counted by their /64, since one subscriber holds a whole /64 and can rotate through it.",
    "A pilot of customer domains behind the edge with a few willing customers.",
  ] },
  { when: "Handover", title: "The team runs it without me", items: [
    "A runbook written with the developers: how to change a limit, how to read the dashboard, what to do in the first ten minutes of an incident.",
    "The crawler ranges refreshed by a daily job from the published lists, with an alert if the job fails.",
  ] },
];

const edge = [
  { what: "Custom rules", plan: "5 on Free, 20 on Pro, 100 on Business", use: "Block the probe paths and anything that uses a search crawler's name without being a verified bot. The same two decisions the Nginx config makes, taken before the request reaches the server." },
  { what: "Rate limiting rules", plan: "1 on Free, 2 on Pro, 5 on Business; counted by address only", use: "One coarse rule for the most expensive paths. Free counts over 10 seconds and cannot match on hostname; Pro can." },
  { what: "Super Bot Fight Mode", plan: "Pro and Business", use: "Block traffic Cloudflare rates definitely automated, allow verified bots, and skip it for API paths. The Free plan's Bot Fight Mode cannot be scoped or skipped, so I would leave it off until it has been tried on one hostname." },
  { what: "AI crawler controls and managed robots.txt", plan: "All plans", use: "Turn away declared AI crawlers per the platform's policy. Customers may want a say in this, since it is their content." },
  { what: "Cache rule for public pages", plan: "All plans", use: "HTML is not cached at the edge by default. A rule for anonymous pages moves most reads off the server. To be tested against the headers Next.js sends before it is trusted." },
  { what: "Bot scores, fingerprints, limits keyed by hostname", plan: "Enterprise", use: "Not assumed. If the logs show a swarm that the layers above cannot hold, this is the next thing to price." },
];

const guidance = [
  { source: "NGINX, rate limiting", href: "https://blog.nginx.org/blog/rate-limiting-nginx", says: "Use burst with nodelay for most sites. Exempt known-good clients with an empty key. Try limits with dry run before enforcing.", here: "Followed. Verified crawlers are exempt by an empty key, and the plan starts log-only: dry run for the limits, and a switch that turns the refusals into log lines." },
  { source: "NGINX, caching dynamic pages", href: "https://blog.nginx.org/blog/benefits-of-microcaching-nginx", says: "A very short cache with a lock, stale serving and upstream keepalive absorbs repeated reads.", here: "Followed: 15 seconds, one request refreshes, the rest get the last good copy." },
  { source: "OWASP, denial of service", href: "https://cheatsheetseries.owasp.org/cheatsheets/Denial_of_Service_Cheat_Sheet.html", says: "Rate limits, timeouts on reading a request, size caps, caching, and degrading gracefully.", here: "Followed: request timeouts, a body size cap, stalled connections reset, a short cache, and the last good copy when a budget is spent." },
  { source: "OWASP, bot management", href: "https://cheatsheetseries.owasp.org/cheatsheets/Bot_Management_and_Anti-Automation_Cheat_Sheet.html", says: "Layers, limits by address and by network, a bait path, logging every decision, CAPTCHA as a last resort. It prefers slowing a client to blocking it on one signal.", here: "Mostly followed. One difference: a request for /.env or /wp-login on a platform that serves neither is closed at once, because it is not a weak signal. The pattern runs log-only first to catch a customer path it would hit." },
  { source: "Google, verifying crawlers", href: "https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot", says: "Verify by reverse and forward DNS, or against the published address ranges. A user agent proves nothing.", here: "Followed with the published ranges. The sample holds two of them as a snapshot; production refreshes the full lists daily." },
  { source: "Next.js, self-hosting", href: "https://nextjs.org/docs/app/guides/self-hosting", says: "Put a reverse proxy in front for slow connections, payload limits and rate limiting. A cache must keep what tells a page from navigation data.", here: "Followed. The cache key keeps the rsc header and parameter, so a page and its navigation data never share an entry." },
  { source: "CrowdSec, scenarios", href: "https://docs.crowdsec.net/docs/next/log_processor/scenarios/format", says: "A trigger scenario fires on a single event. The stock probing scenario is a bucket that fills over several requests.", here: "The scenario in this sample is a trigger. Written, not run." },
  { source: "AWS and Google SRE, fairness between tenants", href: "https://sre.google/sre-book/handling-overload/", says: "Give each tenant a quota, shed load cheaply, and send errors only to the tenant that is over.", here: "The render budget per customer site. When it is spent the answer is 503 with Retry-After, or the last good copy." },
];

const watch = [
  { what: "Requests by decision, per hostname", why: "Served, 403, 429, 503 and closed. A site whose refusals jump is under pressure or has a limit set too tight." },
  { what: "Render-budget refusals per customer site", why: "The clearest sign of a swarm. Also the first place a real traffic spike for one customer would show." },
  { what: "Cache hit ratio and upstream response time, 95th percentile", why: "The two numbers that say whether the app is being protected." },
  { what: "Verified crawler requests served", why: "Must not fall when a rule changes. Checked against Search Console's crawl stats each week." },
  { what: "429s sent to signed-in customers", why: "Should be near zero. Each one is a person who was slowed down." },
];

export default function PlanPage() {
  return (
    <div className="space-y-14">
      <header className="space-y-4">
        <p className="eyebrow">The plan</p>
        <h1 className="h1 max-w-[24ch]">From a laptop test to the production platform</h1>
        <p className="lede">
          The test covers what Nginx can do alone. This page is the rest: what goes in front of Nginx, what changes in the app, what to watch, and the order I would do it in.
          Nothing on this page was measured; it is a plan, to be corrected by the platform&apos;s own logs.
        </p>
      </header>

      <section aria-labelledby="edge" className="space-y-5">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="space-y-3">
            <h2 id="edge" className="h2">Customer domains behind the edge</h2>
            <div className="prose">
              <p>
                Cloudflare&apos;s firewall only sees hostnames that pass through the platform&apos;s Cloudflare zone. A customer who points their own domain at the server goes around it, and so does any bot that finds the server&apos;s address.
              </p>
              <p>
                Cloudflare for SaaS closes that gap. Each customer domain becomes a custom hostname on the platform&apos;s zone: the customer adds one CNAME record at whichever DNS provider they already use, Cloudflare issues the certificate, and the zone&apos;s rules apply to their traffic as they do to the platform&apos;s own subdomains.
              </p>
              <p>
                Then the server stops answering anyone else. Cloudflare rates two ways of doing that as its strongest: a Tunnel, or Authenticated Origin Pulls, where Nginx only accepts connections that present Cloudflare&apos;s certificate. Accepting Cloudflare&apos;s published address ranges at the firewall is the simpler minimum. Either way Nginx reads the visitor&apos;s address from <code className="code-inline">CF-Connecting-IP</code>, as the sample&apos;s config does.
              </p>
            </div>
          </div>
          <aside className="card self-start">
            <p className="h3">Custom hostnames, as published</p>
            <ul className="small mt-3 list-disc space-y-2 pl-5">
              <li>100 custom hostnames are included on the Free, Pro and Business plans; more are $0.10 each a month.</li>
              <li>Firewall rules follow the zone&apos;s plan and cover custom hostnames.</li>
              <li>Rules that differ per customer, wildcard hostnames and bare domains without www (apex proxying) are Enterprise features. On other plans a bare domain redirects to www.</li>
            </ul>
            <p className="small mt-3">
              From Cloudflare&apos;s documentation, read on 7 December 2026. To be confirmed against the account&apos;s plan before any decision.
            </p>
          </aside>
        </div>

        <div className="card scroll-x p-0" role="region" aria-label="Cloudflare features by plan, table" tabIndex={0}>
          <table className="table min-w-[720px]">
            <caption className="small px-3 pt-4 text-left">What Cloudflare can take off the server, by plan. Plan prices were not checked.</caption>
            <thead><tr><th scope="col">At the edge</th><th scope="col">Plan</th><th scope="col">How I would use it here</th></tr></thead>
            <tbody>
              {edge.map((e) => (
                <tr key={e.what}><th scope="row" className="w-[26%]">{e.what}</th><td className="w-[22%] text-muted">{e.plan}</td><td>{e.use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="prose small">
          The table is also why the per-site limits in this sample live in Nginx. Below Enterprise, Cloudflare counts rate limits by address only, and a swarm spread over many addresses stays under any such limit. The ceiling per customer site has to sit where the hostname is known and the plan does not matter.
        </p>
      </section>

      <section aria-labelledby="app" className="space-y-4">
        <h2 id="app" className="h2">Five changes in the Next.js app</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { t: "Make a 404 cheap", d: "The brief says the bots ask for URLs that do not exist and nearly all end in 404. If the app looks up the customer and the page before it can say so, a made-up URL costs as much as a real page, and 800 a minute is enough to hurt. Nginx takes the file-looking ones (in the sample). For the rest, the app should decide an unknown page in proxy.ts from a route table held in memory, before any rendering or database call, and send a small static 404 that Nginx may cache." },
            { t: "Mark public pages cacheable", d: "Next.js sends private, no-store on server-rendered pages. The sample tells Nginx to ignore that for anonymous visitors. The better fix is in the app: public pages are rendered so that Next.js marks them cacheable, personal pages stay private, and neither Nginx nor the edge has to guess. The cache key keeps what Next.js needs to tell a page from navigation data, as the sample's does." },
            { t: "A session Nginx can trust", d: "The sample treats any cookie whose name looks like a session as signed in: it skips the cache and is counted against a second budget for the same site. A made-up cookie cannot get past the ceiling, but it can spend that site's member budget. The lasting fix is a signed value Nginx can verify, or a header the app sets after it has verified the session." },
            { t: "Refuse probes in the app too", d: "The sample's proxy.ts refuses the same probe paths before any page code runs. It is the last line, for a request that reaches the app by a route nobody planned for. This site runs it: try /wp-login.php." },
            { t: "Stay on a patched Next.js", d: "Several 2025 and 2026 advisories for self-hosted Next.js were fixed only by upgrading. The sample's Nginx drops the x-middleware-subrequest header, which closes the 2025 middleware bypass at the proxy, but that is a second line, not a substitute. The project's security advisories list the fixed releases; I would check the running version against them in the first week." },
          ].map((c) => (
            <div key={c.t} className="card">
              <p className="h3">{c.t}</p>
              <p className="small mt-2">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="weeks" className="space-y-4">
        <h2 id="weeks" className="h2">The first two weeks</h2>
        <ol className="space-y-4">
          {weeks.map((w) => (
            <li key={w.when} className="card grid gap-x-6 gap-y-2 md:grid-cols-[9rem_minmax(0,1fr)]">
              <p className="eyebrow md:pt-1">{w.when}</p>
              <div>
                <p className="h3">{w.title}</p>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[.9375rem]">
                  {w.items.map((i) => <li key={i}>{i}</li>)}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="watch" className="space-y-4">
        <h2 id="watch" className="h2">What to watch</h2>
        <div className="card scroll-x p-0" role="region" aria-label="What to watch, table" tabIndex={0}>
          <table className="table min-w-[560px]">
            <thead><tr><th scope="col">Measure</th><th scope="col">Why it matters</th></tr></thead>
            <tbody>
              {watch.map((w) => (
                <tr key={w.what}><td className="w-[38%] font-semibold">{w.what}</td><td className="text-muted">{w.why}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="std" className="space-y-4">
        <h2 id="std" className="h2">Checked against published guidance</h2>
        <p className="prose">
          The sample, line by line against what the main sources recommend: where it follows them, and the one place it chooses differently.
        </p>
        <div className="card scroll-x p-0" role="region" aria-label="Published guidance compared with the sample, table" tabIndex={0}>
          <table className="table min-w-[760px]">
            <thead><tr><th scope="col">Source</th><th scope="col">What it recommends</th><th scope="col">In this sample</th></tr></thead>
            <tbody>
              {guidance.map((g) => (
                <tr key={g.source}>
                  <th scope="row" className="w-[22%]"><a className="link inline-flex min-h-6 items-center" href={g.href} rel="noreferrer">{g.source}</a></th>
                  <td className="text-muted">{g.says}</td>
                  <td>{g.here}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="prose small">
          Ruled out on the same reading: a proof-of-work wall in front of every visitor, which is the challenge that was already removed in another form; link tarpits, which can trap real crawlers on customers&apos; domains; and the enterprise bot products, until the cheaper layers have been tried against the logs.
        </p>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card" aria-labelledby="not">
          <h2 id="not" className="h3">What I would not do</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[.9375rem]">
            <li>Challenge every visitor. It was tried, and it cost customers and search traffic.</li>
            <li>Block by country. Customers&apos; customers travel, and scrapers rent addresses anywhere.</li>
            <li>Lean on robots.txt or a list of bot names. Both work only on bots that choose to behave.</li>
            <li>Turn every limit on at once. A wrong limit should be found in a dry run, not by a customer.</li>
          </ul>
        </section>
        <section className="card" aria-labelledby="ask">
          <h2 id="ask" className="h3">What I would ask the team first</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[.9375rem]">
            <li>How many customer hostnames there are, and how many are the customer&apos;s own domain.</li>
            <li>Whether every platform subdomain is proxied through Cloudflare today.</li>
            <li>How a session is stored, and which pages are personal.</li>
            <li>How the app is run: how many Node processes, on what, and what restarts them.</li>
            <li>What an outage looked like in the logs the last time.</li>
          </ul>
        </section>
      </div>

      <section className="card" aria-labelledby="team">
        <h2 id="team" className="h3">How I would work with your developers</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-[.9375rem]">
          <li>Every rule goes in as a pull request with the log lines that justify it, and starts log-only.</li>
          <li>A new customer hostname needs nothing set up by hand. The limits and budgets are keyed by hostname, so they apply from the moment a hostname is added.</li>
          <li>A short runbook: what each answer means (403, 429, 503, a closed connection), how to exempt a customer or an address, and how to switch one layer off.</li>
          <li>A half-hour review of the decisions log each week with whoever is on call, until the numbers are boring.</li>
        </ul>
      </section>

      <section className="card max-w-[80ch]" aria-labelledby="scope">
        <h2 id="scope" className="h3">Where this work ends</h2>
        <p className="small mt-2">
          This is about keeping the platform up under bot traffic without slowing customers or search crawlers. It is not a penetration test of the application. If the logs point to an attempt on a real weakness in the app, I would say so plainly and treat it as its own piece of work.
        </p>
        <p className="small mt-3">
          <Link href="/test" className="link">Back to what was measured</Link>
        </p>
      </section>
    </div>
  );
}
