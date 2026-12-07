import Link from "next/link";
import { Inspector } from "@/components/inspector";
import { recordedRequests } from "@/lib/results";

export const metadata = { title: "Inspect a request" };

export default function InspectPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-4">
        <p className="eyebrow">Inspect a request</p>
        <h1 className="h1 max-w-[24ch]">Which rule decides this request, and why</h1>
        <p className="lede">
          Pick an example or type your own. The page runs the layered config&apos;s rules in your browser and shows each one the request meets, in the order Nginx applies them.
        </p>
      </header>
      <Inspector />
      <section className="card max-w-[80ch]">
        <p className="h3">How far to trust this page</p>
        <p className="small mt-2">
          Nginx makes the decisions in production, not this page. The rules here are a second copy of <Link href="/config" className="link">layered.conf</Link>, kept honest by tests:
          {recordedRequests} recorded requests, one burst and a cache-key check were sent to the real Nginx, and the copy must give the same answer for each. The tests also check that every rate, burst, address range and
          pattern on this page appears in the config file. The cache and the render budget depend on what other visitors are doing, so the page says when they apply, not what they would answer.
        </p>
      </section>
    </div>
  );
}
