import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import { FileTabs, type FileTab } from "@/components/config/file-tabs";
import { CopyButton } from "@/components/config/copy-button";
import { CodePanel, toLines, type CommentStyle } from "@/components/config/code-panel";

export const metadata: Metadata = { title: "The config" };

// Read when the site is built. process.cwd() is the project root.
const root = process.cwd();
const SOURCES = {
  layered: fs.readFileSync(path.join(root, "lab/nginx/layered.conf"), "utf8"),
  baseline: fs.readFileSync(path.join(root, "lab/nginx/baseline.conf"), "utf8"),
  shared: fs.readFileSync(path.join(root, "lab/nginx/shared.conf"), "utf8"),
  probeBan: fs.readFileSync(path.join(root, "lab/crowdsec/probe-ban.yaml"), "utf8"),
  replay: fs.readFileSync(path.join(root, "lab/replay.mjs"), "utf8"),
};

// Each note points at the first line of layered.conf that contains its anchor.
// The line is looked up in the file, so the notes follow the config when it changes.
const NOTES: { anchor: string; title: string; text: string }[] = [
  {
    anchor: "geo $enforce",
    title: "Roll-out switches",
    text: "Week one runs log-only: every match is written to the decisions log and nothing is refused. The log shows which real requests a rule would hit before the rule is allowed to hit anything.",
  },
  {
    anchor: "geo $verified_crawler",
    title: "Verified crawlers",
    text: "Search crawlers are verified by address, not by name. A request that uses Googlebot's name from any other address is refused, and a verified crawler is never rate limited. If the range list goes stale the rule stops refusing, so an old list fails open.",
  },
  {
    anchor: "map $uri $probe",
    title: "Probe paths",
    text: "Paths no customer site has, matched on the path alone and never on the query string. The connection is closed on the first request, before any limit is counted. A verified crawler gets a plain 404 instead.",
  },
  {
    anchor: "map $uri $not_a_page",
    title: "URLs that cannot be a page",
    text: "The flood in the brief asks for names such as /sitemap.rss and /sftp-config.json. Pages here have no file ending and the app serves a short list of real files, so Nginx answers every other file-looking URL with its own 404. The app is never asked, whatever address the request comes from.",
  },
  {
    anchor: "$http_rsc\" $kind",
    title: "Pages and navigation data",
    text: "Next.js fetches small data files as links come into view. They are counted on their own, looser allowance, so a link-heavy page cannot use up a real reader's pages, and adding the header does not get a scraper out of being counted.",
  },
  {
    anchor: "zone=peraddr",
    title: "Per-address limits",
    text: "Two per-address limits for pages: one per site, one across all sites. The second exists because the first test run showed a scraper getting a fresh allowance on every hostname.",
  },
  {
    anchor: "zone=renders:10m",
    title: "Render budgets",
    text: "A ceiling on anonymous cache misses per customer site. A swarm spread over hundreds of addresses stays under every per-address limit; this is the limit it cannot spread around. Requests with a session cookie have a second budget for the same site, so a made-up cookie is not a way past it, and one ceiling covers the whole app.",
  },
  {
    anchor: "proxy_cache_key ",
    title: "Page cache",
    text: "A short page cache keyed by hostname, path and the parameters pages read. A flood of readers costs the app one render per page, tracking parameters do not create new entries, and an answer that sets a cookie is never stored.",
  },
  {
    anchor: "listen 127.0.0.1:8083",
    title: "Second hop",
    text: "The budgets sit on a second hop that only cache misses reach, because Nginx counts rate limits before it looks in the cache.",
  },
];

type FileSpec = { id: string; name: string; text: string; style: CommentStyle; description: string; notRun?: boolean; notes?: typeof NOTES };

const FILES: FileSpec[] = [
  { id: "layered", name: "layered.conf", text: SOURCES.layered, style: "hash", notes: NOTES,
    description: "The proposed config: the same app and hostnames as the baseline. Each note points at the line where a change starts." },
  { id: "baseline", name: "baseline.conf", text: SOURCES.baseline, style: "hash",
    description: "What was already in place, as far as Nginx alone can show it." },
  { id: "shared", name: "shared.conf", text: SOURCES.shared, style: "hash",
    description: "Included by both configs: the app, the customer hostnames, and how a request is passed on." },
  { id: "probe-ban", name: "probe-ban.yaml", text: SOURCES.probeBan, style: "hash", notRun: true,
    description: "A CrowdSec scenario I would add beside Nginx: ban an address after its first probe. It was not part of the replay." },
  { id: "replay", name: "replay.mjs", text: SOURCES.replay, style: "slash",
    description: "The script that sent the traffic and wrote the result files." },
];

function FilePanel({ file }: { file: FileSpec }) {
  const lines = toLines(file.text);
  const notes = (file.notes ?? []).map((note) => {
    const at = lines.findIndex((l) => l.includes(note.anchor));
    return { ...note, line: at < 0 ? null : at + 1 };
  });
  const marked = notes.flatMap((n) => (n.line ? [n.line] : []));
  const code = <CodePanel id={file.id} name={file.name} lines={lines} style={file.style} marked={marked} />;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="h3 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="mono">{file.name}</span>
            {file.notRun && <span className="chip border border-muted bg-surface text-ink">Not run in this test</span>}
          </h2>
          <p className="prose small mt-1">{file.description}</p>
        </div>
        <CopyButton text={file.text} name={file.name} />
      </div>

      {notes.length === 0 ? (
        <div className="mt-4">{code}</div>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
          {/* Notes come first in the document, so they sit above the code on a phone. */}
          <aside aria-label={`Notes on ${file.name}`} className="lg:col-start-2 lg:row-start-1">
            <ol className="flex flex-col gap-3">
              {notes.map((note, i) => (
                <li key={note.anchor} className="card p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <h3 className="h3"><span className="num text-muted">{i + 1}.</span> {note.title}</h3>
                    {note.line && (
                      <a href={`#${file.id}-L${note.line}`} className="link small num inline-flex min-h-6 items-center whitespace-nowrap">line {note.line}</a>
                    )}
                  </div>
                  <p className="mt-1.5 text-[.9375rem]">{note.text}</p>
                </li>
              ))}
            </ol>
          </aside>
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">{code}</div>
        </div>
      )}
    </div>
  );
}

export default function ConfigPage() {
  const tabs: FileTab[] = FILES.map((file) => ({
    id: file.id,
    label: file.name,
    hint: file.notRun ? "not run" : undefined,
    panel: <FilePanel file={file} />,
  }));

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">The config</p>
        <h1 className="h1 mt-2">The config, line for line</h1>
        <p className="lede mt-4">
          These are the files from the test, read from the project when this page was built. The Nginx files and the replay
          script are what ran. The CrowdSec scenario did not run, and it is marked.
        </p>
      </header>
      <FileTabs tabs={tabs} label="Files" />
    </div>
  );
}
