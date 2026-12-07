import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { renderCost } from "@/lib/origin";
import { sections, tenantById } from "@/lib/tenants";

// One customer's site on the sample platform. Nginx rewrites the customer's hostname to /t/<tenant>/...
// The x-lab-class header only labels the traffic replay so the test can count what reached the app.
export default async function TenantPage({ params }: { params: Promise<{ tenant: string; path?: string[] }> }) {
  const { tenant, path } = await params;
  const t = tenantById(tenant);
  if (!t) notFound();
  const h = await headers();
  // The fixed cost per page exists only for the test (lab/run.sh sets LAB=1). Elsewhere the page just renders.
  if (process.env.LAB === "1") await renderCost(h.get("x-lab-class") ?? "visitor");
  // A page that does not exist costs as much as one that does: the app has done its lookups before
  // it can say 404. That is what makes a flood of made-up URLs expensive.
  if (!sections.has(path?.[0] ?? "")) notFound();
  const section = path?.[0] ?? "home";
  return (
    <div style={{ ["--accent" as string]: t.accent }} className="mx-auto max-w-3xl">
      <p className="text-sm text-muted">{t.kind} · a site on the sample platform</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight" style={{ color: t.accent }}>{t.name}</h1>
      <p className="mt-2 text-muted">Section: {section}{path && path.length > 1 ? ` / ${path.slice(1).join(" / ")}` : ""}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {t.items.map((i) => <li key={i} className="card">{i}</li>)}
      </ul>
    </div>
  );
}
