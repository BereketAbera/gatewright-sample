# Gatewright

A work sample: a layered bot defense for a multi-tenant Next.js platform behind Nginx, tested with a traffic replay.

The scenario: a white-label platform serves many customer sites, each on its own hostname, from one Next.js app behind Nginx. Bot traffic keeps taking it down. Several measures are already in place (rate limits for known bots, a deny rule for `.php`, CrowdSec's defaults, a ban after five 404s in a minute, a bot challenge that hurt customers and search traffic, Cloudflare's basic firewall).

## What is here

| Path | What it is |
|---|---|
| `lab/nginx/baseline.conf` | The Nginx-side measures already in place, as closely as Nginx alone can show them. |
| `lab/nginx/layered.conf` | The proposed config: sort traffic first (verified crawlers, fake crawlers, probes), then per-address limits, a short page cache, and a render budget per customer site. |
| `lab/replay.mjs` | Sends one mixed burst (customers, signed-in customers, a verified crawler, fake crawlers, scanners, a flood of URLs that do not exist, a scraper swarm) and records what happened to each. |
| `lab/fixtures.mjs` | Sends 14 single requests and one burst to the layered config and records Nginx's answers. |
| `lab/results/` | The recorded results the site shows. Nothing on the site is typed in by hand. |
| `lab/crowdsec/probe-ban.yaml` | A CrowdSec scenario that bans on the first probe. Written, not run. |
| `src/lib/engine.ts` | The layered rules again in TypeScript, so the site can explain any request. Tests hold it to Nginx's recorded answers and to the numbers in the config. |
| `src/proxy.ts` | Refuses the same probe paths inside the app, before any page code runs. |
| `src/app/` | The site: overview, the test, a request inspector, the config with notes, and the plan. |

## Run the test

Needs Node 22 or newer, pnpm, and `nginx` on the PATH (built with the realip module, which the Homebrew and distribution packages include).

```sh
pnpm install
pnpm build
./lab/run.sh 20     # seconds of traffic per config; writes lab/results/*.json
pnpm test           # the engine against Nginx's recorded answers
pnpm dev            # the site, on http://localhost:3000
```

`lab/run.sh` starts a fresh copy of the app on port 3900 for each config, and Nginx on 8081 (baseline) and 8082 (layered, with its second hop on 8083).

## What is real and what is not

- Real: both Nginx configs, the replay, and every number on the site. The numbers come from one run on one laptop.
- A stand-in: the app's cost. In the test each tenant page waits for one of 16 slots and then takes 50 ms. A real app's cost varies by page.
- Played by the replay: Cloudflare. Requests arrive from 127.0.0.1 with the visitor's address in `CF-Connecting-IP`, which the configs trust from that address only.
- Not reproduced: CrowdSec, the ban after five 404s, the bot challenge and Cloudflare's firewall. They act beside Nginx.
- A sample of two published crawler ranges stands in for the full lists, which production would refresh daily.
- Any cookie whose name looks like a session counts as signed in: it skips the cache and is counted against a second budget for the same site. Production needs a session Nginx can verify.
- Customer names and hostnames are fictional.
