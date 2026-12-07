"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-x-1 gap-y-1 text-sm">
      {items.map((n) => {
        const current = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link key={n.href} href={n.href} aria-current={current ? "page" : undefined}
            className={`rounded-md px-2.5 py-1.5 ${current ? "bg-accent-tint font-semibold text-accent" : "text-muted hover:text-ink"}`}>
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
