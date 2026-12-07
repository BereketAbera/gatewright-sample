// Sends a fixed set of single requests to the layered config and records what Nginx answered.
// The sample's rule engine (src/lib/engine.ts) is tested against this file: for every request
// here it must reach the same answer Nginx gave.
//   node lab/fixtures.mjs <port>
import http from "node:http";
import fs from "node:fs";

const port = process.argv[2];
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const BINGBOT = "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)";

const requests = [
  { id: "customer-page",        host: "www.olive-ember.example",    path: "/menu",                 ua: BROWSER,   ip: "203.0.113.201" },
  { id: "customer-query",       host: "shop.harbour-cycle.example", path: "/offers?utm=mail",      ua: BROWSER,   ip: "203.0.113.202" },
  { id: "customer-signed-in",   host: "fernhill-yoga.example",      path: "/booking",              ua: BROWSER,   ip: "203.0.113.203", cookie: "session=abc123" },
  { id: "verified-googlebot",   host: "www.olive-ember.example",    path: "/about",                ua: GOOGLEBOT, ip: "66.249.66.77" },
  { id: "verified-bingbot",     host: "fernhill-yoga.example",      path: "/",                     ua: BINGBOT,   ip: "157.55.39.12" },
  { id: "fake-googlebot",       host: "www.olive-ember.example",    path: "/about",                ua: GOOGLEBOT, ip: "192.0.2.201" },
  { id: "fake-bingbot",         host: "shop.harbour-cycle.example", path: "/",                     ua: BINGBOT,   ip: "192.0.2.202" },
  { id: "probe-wp-login",       host: "www.olive-ember.example",    path: "/wp-login.php",         ua: BROWSER,   ip: "198.51.100.201" },
  { id: "probe-env",            host: "fernhill-yoga.example",      path: "/.env",                 ua: BROWSER,   ip: "198.51.100.202" },
  { id: "probe-git",            host: "shop.harbour-cycle.example", path: "/.git/config",          ua: BROWSER,   ip: "198.51.100.203" },
  { id: "probe-php-query",      host: "www.olive-ember.example",    path: "/index.php?s=/Index",   ua: BROWSER,   ip: "198.51.100.204" },
  { id: "probe-by-googlebot",   host: "www.olive-ember.example",    path: "/xmlrpc.php",           ua: GOOGLEBOT, ip: "66.249.66.78" },
  { id: "unknown-hostname",     host: "not-a-customer.example",     path: "/",                     ua: BROWSER,   ip: "203.0.113.204" },
  { id: "php-in-a-word",        host: "www.olive-ember.example",    path: "/menu/phpless-pasta",   ua: BROWSER,   ip: "203.0.113.205" },
  { id: "probe-name-in-a-title", host: "www.olive-ember.example",   path: "/blog/wp-login-tips",   ua: BROWSER,   ip: "203.0.113.206" },
  { id: "vendor-page",          host: "shop.harbour-cycle.example", path: "/vendor/acme",          ua: BROWSER,   ip: "203.0.113.207" },
  { id: "customer-auth-cookie", host: "fernhill-yoga.example",      path: "/account",              ua: BROWSER,   ip: "203.0.113.208", cookie: "theme=dark; __Secure-auth.token=xyz" },
  { id: "probe-word-in-a-search",   host: "www.olive-ember.example", path: "/search?q=contact.php", ua: BROWSER,  ip: "203.0.113.209" },
  { id: "probe-path-in-a-redirect", host: "www.olive-ember.example", path: "/login?next=/wp-admin/", ua: BROWSER, ip: "203.0.113.210" },
  { id: "flood-sitemap-rss",    host: "www.olive-ember.example",    path: "/sitemap.rss",          ua: BROWSER,   ip: "203.0.113.213" },
  { id: "flood-sftp-config",    host: "fernhill-yoga.example",      path: "/sftp-config.json",     ua: BROWSER,   ip: "203.0.113.214" },
  { id: "flood-agentic-sitemap", host: "shop.harbour-cycle.example", path: "/sitemap_agentic_discovery.xml", ua: BROWSER, ip: "203.0.113.215" },
  { id: "robots-file",          host: "www.olive-ember.example",    path: "/robots.txt",           ua: BROWSER,   ip: "203.0.113.216" },
  { id: "api-route",            host: "www.olive-ember.example",    path: "/api/contact",          ua: BROWSER,   ip: "203.0.113.212" },
  { id: "old-wordpress-image-path", host: "shop.harbour-cycle.example", path: "/wp-content/uploads/logo.png", ua: BROWSER, ip: "203.0.113.211" },
];

function one(r) {
  return new Promise((resolve) => {
    const headers = { Host: r.host, "User-Agent": r.ua, "CF-Connecting-IP": r.ip, "X-Lab-Class": "fixture" };
    if (r.cookie) headers.Cookie = r.cookie;
    const req = http.request({ host: "127.0.0.1", port, path: r.path, headers, timeout: 5000 }, (res) => {
      res.resume(); res.on("end", () => resolve({ status: res.statusCode, cache: res.headers["x-cache"] ?? null }));
    });
    req.on("error", () => resolve({ status: 444, cache: null })); // closed without a reply
    req.end();
  });
}

const singles = [];
for (const r of requests) singles.push({ ...r, got: await one(r) });

// A burst: 20 requests at once from one new address to one hostname. The limit is 2 a second with a
// burst of 8, so Nginx should let 9 through (the first, plus the burst) and answer 429 to the rest.
const burstReq = { host: "www.olive-ember.example", path: "/menu", ua: BROWSER, ip: "203.0.113.250" };
const burst = await Promise.all(Array.from({ length: 20 }, () => one(burstReq)));
const passed = burst.filter((b) => b.status === 200).length;
// The same address on another customer's hostname has its own allowance.
const otherHost = await one({ ...burstReq, host: "fernhill-yoga.example" });

// The cache key: the same page twice, then page two, then a tracking parameter. Page two must be
// its own entry; the tracking parameter must not make one.
const keyReq = { host: "www.olive-ember.example", ua: BROWSER, ip: "203.0.113.251" };
const keyPath = `/blog/journal-${Date.now()}`;
const first = await one({ ...keyReq, path: keyPath });
const again = await one({ ...keyReq, path: keyPath });
const pageTwo = await one({ ...keyReq, path: `${keyPath}?page=2` });
const tracking = await one({ ...keyReq, path: `${keyPath}?utm_source=mail` });
// A page name that does not exist: the app answers 404 once, and Nginx keeps that answer.
const noPage = `/no-such-page-${Date.now()}`;
const miss = await one({ ...keyReq, ip: "203.0.113.252", path: noPage });
const kept = await one({ ...keyReq, ip: "203.0.113.252", path: noPage });
const madeUpPage = { status: miss.status, first: miss.cache, again: kept.cache };
const cacheKey = { first: first.cache, again: again.cache, pageTwo: pageTwo.cache, tracking: tracking.cache };

fs.mkdirSync("lab/results", { recursive: true });
fs.writeFileSync("lab/results/fixtures.json", JSON.stringify({ singles, cacheKey, madeUpPage, burst: { sent: 20, passed, limited: burst.filter((b) => b.status === 429).length, otherHostStatus: otherHost.status } }, null, 2) + "\n");
console.log(`fixtures: ${singles.map((s) => s.id + "=" + s.got.status).join(" ")} | cache key ${JSON.stringify(cacheKey)} | made-up page ${JSON.stringify(madeUpPage)} | burst passed ${passed}/20, other host ${otherHost.status}`);
