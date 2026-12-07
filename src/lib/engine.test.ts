import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { decide, inRange, limitReq, rules, steadyRate, verifiedCrawler, type LabRequest } from "./engine";

const root = path.resolve(__dirname, "../..");
const conf = fs.readFileSync(path.join(root, "lab/nginx/layered.conf"), "utf8");
type Fixture = { id: string; host: string; path: string; ua: string; ip: string; cookie?: string; got: { status: number; cache: string | null } };
const fixtures = JSON.parse(fs.readFileSync(path.join(root, "lab/results/fixtures.json"), "utf8")) as {
  singles: Fixture[]; burst: { sent: number; passed: number; limited: number; otherHostStatus: number };
  cacheKey: { first: string; again: string; pageTwo: string; tracking: string };
  madeUpPage: { status: number; first: string; again: string };
};
const asRequest = (f: Fixture): LabRequest => ({ host: f.host, path: f.path, userAgent: f.ua, ip: f.ip, cookie: f.cookie });

// Written out by hand, so a mistake shared by the engine and the fixtures cannot pass unnoticed.
const expected: Record<string, number> = {
  "customer-page": 200, "customer-query": 200, "customer-signed-in": 200, "customer-auth-cookie": 200,
  "verified-googlebot": 200, "verified-bingbot": 200,
  "fake-googlebot": 403, "fake-bingbot": 403,
  "probe-wp-login": 444, "probe-env": 444, "probe-git": 444, "probe-php-query": 444, "probe-by-googlebot": 404,
  "unknown-hostname": 404, "php-in-a-word": 200, "probe-name-in-a-title": 200, "vendor-page": 200,
  "probe-word-in-a-search": 200, "probe-path-in-a-redirect": 200, "old-wordpress-image-path": 404, "api-route": 200,
  "flood-sitemap-rss": 404, "flood-sftp-config": 404, "flood-agentic-sitemap": 404, "robots-file": 200,
};

describe("the engine against what Nginx answered", () => {
  it("covers every recorded request", () => {
    expect(fixtures.singles.map((f) => f.id).sort()).toEqual(Object.keys(expected).sort());
  });
  for (const f of fixtures.singles) {
    it(`${f.id}: Nginx answered ${expected[f.id]}, and so does the engine`, () => {
      expect(f.got.status).toBe(expected[f.id]);
      expect(decide(asRequest(f)).status).toBe(expected[f.id]);
    });
  }
  it("says who skips the page cache, as Nginx's X-Cache header did", () => {
    for (const f of fixtures.singles.filter((x) => x.got.status === 200)) {
      const skipped = f.got.cache === "BYPASS" || f.got.cache === null; // null: a location with no cache
      expect(decide(asRequest(f)).cacheable, f.id).toBe(!skipped);
    }
    expect(fixtures.singles.find((f) => f.id === "customer-signed-in")!.got.cache).toBe("BYPASS");
    expect(fixtures.singles.find((f) => f.id === "customer-auth-cookie")!.got.cache).toBe("BYPASS");
    expect(fixtures.singles.find((f) => f.id === "api-route")!.got.cache).toBeNull();
    expect(fixtures.singles.find((f) => f.id === "customer-page")!.got.cache).not.toBeNull();
  });
  it("Nginx kept page two apart from page one, and ignored a tracking parameter", () => {
    expect(fixtures.cacheKey).toEqual({ first: "MISS", again: "HIT", pageTwo: "MISS", tracking: "HIT" });
  });
  it("Nginx kept the app's 404 for a made-up page name, so the second request cost nothing", () => {
    expect(fixtures.madeUpPage).toEqual({ status: 404, first: "MISS", again: "HIT" });
  });
  it("lets 9 of 20 simultaneous requests through, as Nginx did", () => {
    const passed = limitReq([rules.perClient, rules.perAddress], Array(20).fill(0)).filter(Boolean).length;
    expect(fixtures.burst.passed).toBe(9);
    expect(passed).toBe(9);
    expect(fixtures.burst.otherHostStatus).toBe(200);
  });
});

describe("the engine's numbers are the config's numbers", () => {
  const has = (text: string) => expect(conf.replace(/\s+/g, " "), text).toContain(text);
  it("rates and bursts", () => {
    has("zone=perclient:20m rate=2r/s"); has("limit_req zone=perclient burst=8 nodelay");
    has("zone=peraddr:20m rate=3r/s");   has("limit_req zone=peraddr burst=12 nodelay");
    has("zone=renders:10m rate=30r/s");  has("limit_req zone=renders burst=30 nodelay");
    has("zone=pernav:20m rate=15r/s");   has("limit_req zone=pernav burst=30 nodelay");
    has("zone=members:10m rate=60r/s");  has("limit_req zone=members burst=60 nodelay");
    has("zone=everyone:1m rate=200r/s"); has("limit_req zone=everyone burst=200 nodelay");
    expect(rules.perNav).toEqual({ rate: 15, burst: 30 });
    expect(rules.members).toEqual({ rate: 60, burst: 60 });
    expect(rules.everyone).toEqual({ rate: 200, burst: 200 });
    expect(rules.perClient).toEqual({ rate: 2, burst: 8 });
    expect(rules.perAddress).toEqual({ rate: 3, burst: 12 });
    expect(rules.renders).toEqual({ rate: 30, burst: 30 });
  });
  it("cache time, crawler ranges and probe patterns", () => {
    has("proxy_cache_valid 200 15s"); expect(rules.cacheSeconds).toBe(15);
    for (const r of rules.crawlerRanges) has(r.cidr);
    expect(rules.crawlerRanges.map((r) => r.cidr)).toEqual(["66.249.64.0/19", "157.55.39.0/24"]);
    has("map $uri $probe");
    has("~*\\.(php|asp|aspx|jsp|cgi)$");
    has("~*/(\\.env|\\.git|wp-login|wp-admin|xmlrpc|phpmyadmin|cgi-bin)(/|\\.|$)");
    has('"~*(session|auth|token)[^=;]*="');
    has('proxy_cache_key "$host$uri|$arg_page|$arg_q|$http_rsc|$arg__rsc"');
    has("proxy_ignore_headers Cache-Control Expires;");
    has("location /api/ {"); has("limit_conn conns 20;");
    has("map $uri $not_a_page"); has('"~*\\.[a-z0-9]{2,5}$" 1;'); has("~/\\. 1;");
    has("~^/(_next|api|\\.well-known)/ 0;");
    has("~^/(robots\\.txt|sitemap\\.xml|favicon\\.ico|icon\\.svg|manifest\\.webmanifest|og\\.png)$ 0;");
    has("proxy_cache_valid 404 1m;"); expect(rules.notFoundCacheSeconds).toBe(60);
    has("~*(googlebot|bingbot)");
  });
  it("every step quotes a directive that is in the config", () => {
    const flat = conf.replace(/\s+/g, " ");
    const quoted = decide({ host: "www.olive-ember.example", path: "/menu", userAgent: "x", ip: "203.0.113.9" }).steps.map((s) => s.config);
    for (const q of quoted) for (const part of q.split(";").map((p) => p.trim()).filter((p) => p && !p.includes("..."))) {
      expect(flat, part).toContain(part.replace(/\s+/g, " "));
    }
  });
});

describe("edges", () => {
  const visitor = { host: "www.olive-ember.example", userAgent: "Mozilla/5.0", ip: "203.0.113.9" };
  it("address ranges", () => {
    expect(inRange("66.249.64.0", "66.249.64.0/19")).toBe(true);
    expect(inRange("66.249.95.255", "66.249.64.0/19")).toBe(true);
    expect(inRange("66.249.96.0", "66.249.64.0/19")).toBe(false);
    expect(inRange("157.55.40.1", "157.55.39.0/24")).toBe(false);
    expect(inRange("not-an-address", "66.249.64.0/19")).toBe(false);
    expect(inRange("66.249.64.999", "66.249.64.0/19")).toBe(false);
    expect(verifiedCrawler("192.0.2.1")).toBeNull();
  });
  it("a crawler's address without a crawler's name is an ordinary visitor by class; the limit follows the address", () => {
    const d = decide({ ...visitor, ip: "66.249.66.1", path: "/menu" });
    expect(d.trafficClass).toBe("customer");
    expect(d.rateLimited).toBe(false); // the address decides the limit, as in the config's $client_key
  });
  it("probe patterns do not catch ordinary pages", () => {
    for (const p of ["/menu/phpless-pasta", "/vendors", "/vendor/acme", "/about?next=/menu", "/blog/git-basics", "/blog/wp-login-tips", "/environment", "/shop/wp-admin-themed-mug",
      "/search?q=contact.php", "/login?next=/wp-admin/", "/offers?ref=/.env"]) {
      expect(decide({ ...visitor, path: p }).status, p).toBe(200);
    }
    for (const p of ["/INDEX.PHP", "/a/b/.env.production", "/x.jsp?y=1", "/vendor/phpunit/eval-stdin.php", "/wp-content/plugins/x.php", "/wp-login", "/wp-admin/", "/.git/config", "/xmlrpc?x=1"]) {
      expect(decide({ ...visitor, path: p }).status, p).toBe(444);
    }
  });
  it("file-looking paths the app does not serve get Nginx's own 404; the app's files and pages pass", () => {
    for (const p of ["/sitemap.rss", "/sftp-config.json", "/sitemap_agentic_discovery.xml", "/backup.zip", "/.DS_Store", "/.aws/credentials", "/dump.tar.gz", "/old/logo.png", "/wp-content/uploads/logo.png", "/about.html", "/feed.atom?x=1"]) {
      const d = decide({ ...visitor, path: p });
      expect([d.status, d.decidedBy], p).toEqual([404, "unknown-file"]);
      expect(d.steps.find((s) => s.id === "app")!.result, p).toBe("not-reached");
    }
    for (const p of ["/robots.txt", "/sitemap.xml", "/favicon.ico", "/api/data.json", "/.well-known/security.txt", "/_next/static/chunk.js", "/blog/v1.2", "/blog/node.js-tips", "/menu", "/q?file=x.zip"]) {
      expect(decide({ ...visitor, path: p }).status, p).toBe(200);
    }
    // A probe is still a probe: it is closed, not answered.
    expect(decide({ ...visitor, path: "/.env" }).status).toBe(444);
    expect(decide({ ...visitor, path: "/.git/config" }).status).toBe(444);
  });
  it("a probe from a verified crawler gets 404, not a closed connection, and before the hostname is looked at", () => {
    const d = decide({ host: "nobody.example", path: "/.env", userAgent: "Googlebot", ip: "66.249.66.1" });
    expect([d.status, d.decidedBy]).toEqual([404, "probe"]);
    expect(decide({ host: "nobody.example", path: "/.env", userAgent: "Googlebot", ip: "192.0.2.9" }).status).toBe(444);
  });
  it("any cookie that looks like a session skips the cache; other cookies do not", () => {
    for (const cookie of ["session=abc", "__Secure-next-auth.session-token=x", "auth_token=x", "theme=dark; sid_token=1"]) {
      expect(decide({ ...visitor, path: "/account", cookie }).cacheable, cookie).toBe(false);
    }
    for (const cookie of ["theme=dark", "consent=yes; lang=en", ""]) {
      expect(decide({ ...visitor, path: "/menu", cookie }).cacheable, cookie).toBe(true);
    }
  });
  it("API routes are limited and budgeted but never cached", () => {
    const d = decide({ ...visitor, path: "/api/contact" });
    expect([d.status, d.cacheable, d.rateLimited, d.budgeted]).toEqual([200, false, true, true]);
  });
  it("hostnames are matched without regard to case, and unknown ones never reach the app", () => {
    expect(decide({ ...visitor, host: "WWW.Olive-Ember.example", path: "/" }).status).toBe(200);
    const d = decide({ ...visitor, host: "olive-ember.example", path: "/" });
    expect(d.status).toBe(404);
    expect(d.steps.find((s) => s.id === "app")!.result).toBe("not-reached");
  });
  it("signed-in visitors skip the cache and the anonymous budget, not the per-address limits", () => {
    const d = decide({ ...visitor, path: "/account", cookie: "theme=dark; session=abc" });
    expect([d.cacheable, d.budgeted, d.rateLimited]).toEqual([false, false, true]);
  });
  it("exactly one step decides, and nothing after it is reached", () => {
    for (const path of ["/menu", "/.env", "/_next/static/chunk.js"]) {
      const steps = decide({ ...visitor, path }).steps;
      const at = steps.findIndex((s) => s.result === "decided");
      expect(steps.filter((s) => s.result === "decided")).toHaveLength(1);
      expect(steps.slice(0, at).every((s) => s.result === "passed")).toBe(true);
      expect(steps.slice(at + 1).every((s) => s.result === "not-reached")).toBe(true);
    }
  });
  it("a steady reader is never limited; a scraper is held to the rate", () => {
    expect(steadyRate(1, 30)).toEqual({ sent: 30, passed: 30, limited: 0 });
    expect(steadyRate(2, 30)).toEqual({ sent: 60, passed: 60, limited: 0 });
    const fast = steadyRate(10, 30);
    expect(fast.sent).toBe(300);
    expect(fast.passed).toBeGreaterThanOrEqual(2 * 30);
    expect(fast.passed).toBeLessThanOrEqual(2 * 30 + 8 + 1);
    expect(steadyRate(0, 30)).toEqual({ sent: 0, passed: 0, limited: 0 });
  });
});
