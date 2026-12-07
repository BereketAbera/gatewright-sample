// Replays one mixed burst of traffic against an Nginx config and records what happened.
//   node lab/replay.mjs <name> <port> [seconds]
// It plays the part of Cloudflare: every request comes from 127.0.0.1 and carries the visitor's
// address in CF-Connecting-IP, which the configs trust from that one address only.
import http from "node:http";
import fs from "node:fs";

const [name, port, secs = "20"] = process.argv.slice(2);
const DURATION = Number(secs) * 1000;
// People and search crawlers are already on the sites when the bots arrive: the bots start this much later.
const LEAD_IN = 3000;
const APP = "http://127.0.0.1:3900";
// One connection pool per traffic class, so a class that is kept waiting cannot hold up the others.
const pool = { customer: 400, member: 100, crawler: 60, fake: 300, scanner: 300, flood: 300, swarm: 2400 };
const agents = Object.fromEntries(Object.entries(pool).map(([k, n]) => [k, new http.Agent({ keepAlive: true, maxSockets: n })]));

const hosts = ["www.olive-ember.example", "shop.harbour-cycle.example", "fernhill-yoga.example"];
const pages = ["/", "/menu", "/about", "/contact", "/offers", "/booking"];
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const probes = ["/wp-login.php", "/.env", "/xmlrpc.php", "/vendor/phpunit/phpunit/src/Util/PHP/eval-stdin.php", "/.git/config", "/wp-admin/setup-config.php", "/index.php?s=/Index/think", "/phpmyadmin/"];
// The flood from the brief: URLs that do not exist, asked for with a browser's user agent from a
// new address almost every time. The first three names are the brief's own.
const junk = ["/sitemap.rss", "/sftp-config.json", "/sitemap_agentic_discovery.xml", "/config.json", "/backup.zip", "/db.sql", "/.DS_Store", "/docker-compose.yml", "/credentials.json", "/settings.yaml", "/dump.tar.gz", "/id_rsa.pub", "/server-status.html", "/feed.atom", "/.aws/credentials", "/app.config.js"];
const madeUp = () => `/${Math.random().toString(36).slice(2, 10)}`;
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (n) => Math.floor(Math.random() * n);

// Each class: who sends, how fast, and what they ask for. Addresses are from documentation ranges,
// except the verified crawler, which uses an address inside Google's published crawler range.
const classes = {
  customer:  { clients: 60,  perClient: 0.7, ua: BROWSER,   ip: (i) => `203.0.113.${1 + i}`,          path: () => pick(pages) },
  member:    { clients: 15,  perClient: 0.5, ua: BROWSER,   ip: (i) => `203.0.113.${100 + i}`,        path: () => pick(["/account", "/orders", "/booking"]), cookie: (i) => `session=member-${i}` },
  crawler:   { clients: 3,   perClient: 2,   ua: GOOGLEBOT, ip: (i) => `66.249.66.${1 + i}`,          path: () => pick(pages) },
  fake:      { bot: true, clients: 12,  perClient: 2.5, ua: GOOGLEBOT, ip: (i) => `192.0.2.${10 + i}`,           path: () => `/catalog/item-${rnd(3000)}` },
  scanner:   { bot: true, clients: 25,  perClient: 2,   ua: "Mozilla/5.0 zgrab/0.x", ip: (i) => `198.51.100.${1 + i}`, path: () => pick(probes) },
  // 28 senders at one request every two seconds: 14 a second, 840 a minute. About 7 in 10 ask for a
  // file-looking name, the rest for a made-up page name. `rotate` gives every request its own address.
  flood:     { bot: true, rotate: true, clients: 28, perClient: 0.5, ua: BROWSER, ip: () => `100.72.${rnd(250)}.${1 + rnd(250)}`, path: () => (Math.random() < 0.7 ? pick(junk) : madeUp()) },
  swarm:     { bot: true, clients: 80,  perClient: 5,   ua: BROWSER,   ip: (i) => `100.64.${Math.floor(i / 250)}.${1 + (i % 250)}`, path: () => `/catalog/item-${rnd(3000)}?ref=${rnd(1e6)}` },
};

const out = {};
for (const c of Object.keys(classes)) out[c] = { sent: 0, status: {}, cacheHit: 0, lat: [] };

function send(cls, ip, ua, path, cookie) {
  const o = out[cls];
  o.sent++;
  const t0 = performance.now();
  return new Promise((resolve) => {
    const done = (code, hit) => {
      o.status[code] = (o.status[code] ?? 0) + 1;
      if (hit) o.cacheHit++;
      if (code === 200) o.lat.push(performance.now() - t0);
      resolve();
    };
    const headers = { Host: pick(hosts), "User-Agent": ua, "CF-Connecting-IP": ip, "X-Lab-Class": cls, Accept: "text/html" };
    if (cookie) headers.Cookie = cookie;
    const req = http.request({ host: "127.0.0.1", port, path, agent: agents[cls], timeout: 5000, headers },
      (res) => { res.resume(); res.on("end", () => done(res.statusCode, /HIT|STALE|UPDATING/.test(res.headers["x-cache"] ?? ""))); });
    req.on("timeout", () => { req.destroy(new Error("timeout")); });
    req.on("error", (e) => done(e.message === "timeout" ? "timeout" : "closed"));
    req.end();
  });
}

const stats = async (method = "GET") => (await fetch(`${APP}/api/lab/stats`, { method })).json();

await stats("DELETE");
const started = Date.now();
const pending = [];
const timers = [];
for (const [cls, c] of Object.entries(classes)) {
  for (let i = 0; i < c.clients; i++) {
    const fixed = c.ip(i);
    const ipNow = () => (c.rotate ? c.ip(i) : fixed);
    const cookie = c.cookie?.(i);
    const every = 1000 / c.perClient;
    const tick = () => { if (Date.now() - started < LEAD_IN + DURATION) pending.push(send(cls, ipNow(), c.ua, c.path(), cookie)); };
    setTimeout(() => { tick(); timers.push(setInterval(tick, every)); }, (c.bot ? LEAD_IN : 0) + Math.random() * every);
  }
}
await new Promise((r) => setTimeout(r, LEAD_IN + DURATION + 200));
timers.forEach(clearInterval);
await Promise.all(pending);
await new Promise((r) => setTimeout(r, 800)); // let the app finish what it accepted
// After a flood the app may not accept a connection at all for a while. Keep asking, and record
// how long it took to answer again once the traffic had stopped.
const stoppedAt = Date.now();
let app = null;
for (let i = 0; i < 90 && !app; i++) {
  try { app = await Promise.race([stats(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 2000))]); }
  catch { await new Promise((r) => setTimeout(r, 1000)); }
}
if (!app) throw new Error("the app did not answer within 90 tries after the replay");
const recoveredAfterMs = Date.now() - stoppedAt;

const q = (a, p) => (a.length ? Math.round(a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]) : null);
const result = { name, seconds: DURATION / 1000, leadInSeconds: LEAD_IN / 1000, app: { rendered: app.total, byClass: app.rendered, longestQueue: app.maxQueue, answeredAgainAfterMs: recoveredAfterMs }, classes: {} };
for (const [cls, o] of Object.entries(out)) {
  result.classes[cls] = { clients: classes[cls].clients, sent: o.sent, status: o.status, servedFromCache: o.cacheHit,
    reachedApp: app.rendered[cls] ?? 0, p50ms: q(o.lat, 0.5), p95ms: q(o.lat, 0.95), maxMs: q(o.lat, 1) };
}
fs.mkdirSync("lab/results", { recursive: true });
fs.writeFileSync(`lab/results/${name}.json`, JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result));
Object.values(agents).forEach((a) => a.destroy());
