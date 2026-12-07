import Image from "next/image";
import Link from "next/link";
import { baseline, layered, ms, pct, reached, servedShare } from "@/lib/results";

const people = ["customer", "member"];
const unwanted = ["scanner", "fake", "flood"];

const tried = [
  { what: "Nginx rate limiting for known bots", gap: "A list of names catches only the bots that give their name. Scrapers send a browser's user agent.", change: "Limit by behavior: per address on each site, and per address across all sites. No list to keep up.", where: "Tested" },
  { what: "Denying requests ending in .php", gap: "Right idea, too narrow. Probes also ask for /.env, /.git/, /wp-login and /vendor/. And each denial still costs a reply.", change: "One pattern for paths no customer site has. The connection is closed on the first request, with no reply.", where: "Tested" },
  { what: "CrowdSec with default services", gap: "The defaults are written for any server. The stock probing scenario waits for about ten different failing paths from one address before it bans, and the ban reaches Nginx on the next poll.", change: "One custom scenario that bans an address on its first probe, so the ban covers everything it does next.", where: "Written, not run" },
  { what: "Ban after five 404s in a minute", gap: "A minute is one problem. The other is that the flood comes from many addresses, so most of them never reach five 404s, and each 404 has already cost the app a page's work.", change: "No window and no counting by address. A file-looking URL the app does not serve gets Nginx's own 404 and never reaches the app; a probe path is closed on request one; a made-up page name is answered from a one-minute cache of the app's 404.", where: "Tested" },
  { what: "A bot challenge in front of the app", gap: "A challenge for everyone costs customers a click and stops crawlers, so search traffic falls.", change: "Nobody is challenged. Search crawlers are verified by address and never limited; fakes using their name are refused.", where: "Tested" },
  { what: "Cloudflare's basic firewall", gap: "It protects only the hostnames that pass through the Cloudflare zone. A customer's own domain pointed at the server goes around it.", change: "Customer domains go through the platform's zone as custom hostnames, so one rule set covers all of them.", where: "Plan" },
];

export default function Overview() {
  const before = servedShare(baseline, people), after = servedShare(layered, people);
  const numbers = [
    { label: "Customer requests that got a page", before: pct(before), after: pct(after), note: `of about ${(baseline.classes.customer.sent + (baseline.classes.member?.sent ?? 0)).toLocaleString("en-US")} sent in each run` },
    { label: "Customer wait, 95th percentile", before: ms(baseline.classes.customer.p95ms), after: ms(layered.classes.customer.p95ms), note: "for the requests that were answered" },
    { label: "Scanner, fake-crawler and 404-flood requests that reached the app", before: reached(baseline, unwanted).toLocaleString("en-US"), after: reached(layered, unwanted).toLocaleString("en-US"), note: `of about ${unwanted.reduce((n, c) => n + (baseline.classes[c]?.sent ?? 0), 0).toLocaleString("en-US")} sent in each run. The ones that still arrive are made-up page names with no file ending` },
  ];
  return (
    <div className="space-y-14">
      <section className="space-y-5">
        <p className="eyebrow">Bot defense sample · Next.js behind Nginx, many customer hostnames</p>
        <h1 className="h1 max-w-[22ch]">Sort the traffic first. Then the limits can be strict.</h1>
        <p className="lede">
          A white-label platform serves many customer sites from one Next.js app behind Nginx, and bots keep taking it down.
          I set up the Nginx-side measures from the brief and replayed a mixed burst of traffic at them, then ran the
          same burst through a layered config. Both configs, the replay script and the results are here.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/test" className="btn btn-primary">See the test</Link>
          <Link href="/inspect" className="btn">Inspect a request</Link>
        </div>
      </section>

      <section aria-labelledby="numbers" className="space-y-4">
        <h2 id="numbers" className="h2">The same {layered.seconds}-second burst, before and after</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {numbers.map((n) => (
            <div key={n.label} className="card">
              <p className="h3">{n.label}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <dt className="small">Baseline</dt>
                  <dd className="num text-2xl font-semibold tracking-tight text-muted">{n.before}</dd>
                </div>
                <div className="border-l border-line pl-3">
                  <dt className="small">Layered</dt>
                  <dd className="num text-2xl font-semibold tracking-tight text-accent">{n.after}</dd>
                </div>
              </dl>
              <p className="small mt-3">{n.note}</p>
            </div>
          ))}
        </div>
        <p className="small max-w-[75ch]">
          Measured on one laptop against a stand-in app that builds 16 pages at a time. Read the two columns against each other,
          not as production figures. <Link href="/test" className="link">How the test was run, and what it does not show.</Link>
        </p>
      </section>

      <section aria-labelledby="flow" className="space-y-4">
        <h2 id="flow" className="h2">Five kinds of traffic, three places to stop them</h2>
        <p className="prose">
          Each measure in the brief treats all traffic alike, so each had to be loose enough for customers and was too loose for bots.
          Customers, search crawlers and everything else need opposite treatment. Once a request is sorted, the rule for its kind can be exact.
        </p>
        <p className="prose">
          The flood the brief describes, URLs that do not exist such as <code className="code-inline">/sitemap.rss</code> and{" "}
          <code className="code-inline">/sftp-config.json</code> from many addresses, takes the scanners&apos; route in this picture: Nginx
          answers it and the app is not asked. It is its own row in <Link href="/test" className="link">the test</Link>.
        </p>
        <figure className="card overflow-x-auto p-3 sm:p-5" role="group" aria-label="Traffic flow diagram" tabIndex={0}>
          <Image src="/flow.svg" alt="Diagram. Customers pass the edge and Nginx and are served by the app. Verified search crawlers are answered from Nginx's cache, and the app only refreshes pages. Fake crawlers are refused at Nginx with 403. Scanners are refused at Nginx on their first request. A scraper swarm is limited at the edge, answered 429 at Nginx, and only a capped share reaches the app."
            width={1040} height={452} className="h-auto w-full min-w-[640px]" priority unoptimized />
          <figcaption className="small mt-3">
            <span className="sm:hidden">Scroll sideways to see the whole diagram. </span>
            The Nginx and app columns are what the test ran. The edge column is the next step and was not part of the test: see <Link href="/plan" className="link">the plan</Link>.
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="tried" className="space-y-4">
        <h2 id="tried" className="h2">What was tried, and what changes</h2>
        <div className="card scroll-x p-0" role="region" aria-label="What was tried and what changes, table" tabIndex={0}>
          <table className="table min-w-[760px]">
            <thead>
              <tr><th scope="col">Already tried</th><th scope="col">Why it fell short</th><th scope="col">What changes</th><th scope="col">In this sample</th></tr>
            </thead>
            <tbody>
              {tried.map((t) => (
                <tr key={t.what}>
                  <th scope="row" className="w-[20%]">{t.what}</th>
                  <td className="text-muted">{t.gap}</td>
                  <td>{t.change}</td>
                  <td className="whitespace-nowrap"><span className="badge">{t.where}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="inside" className="space-y-4">
        <h2 id="inside" className="h2">What is in the sample</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { href: "/test", title: "The test", text: "The traffic that was sent, what each config did with it, what the app saw, and the limits of a laptop test." },
            { href: "/inspect", title: "Inspect a request", text: "Type a hostname, path, user agent and address. See each rule the request meets, in order, and the one that decides it." },
            { href: "/config", title: "The config", text: "The Nginx files as they ran, with notes beside the lines that matter, and the replay script." },
            { href: "/plan", title: "The plan", text: "Customer domains behind the edge, what to watch, the first two weeks, and what I would want to learn from the logs first." },
          ].map((c) => (
            <Link key={c.href} href={c.href} className="card block hover:border-muted">
              <p className="h3 text-accent">{c.title}</p>
              <p className="small mt-1.5">{c.text}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
