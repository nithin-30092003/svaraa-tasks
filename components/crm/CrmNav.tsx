"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Add Dashboard (#10) and Data sources (#14) here as they land.
const LINKS = [{ href: "/crm", label: "Leads", match: (p: string) => p === "/crm" || p.startsWith("/crm/leads") }];

export default function CrmNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 text-sm">
      {LINKS.map((l) => {
        const active = l.match(pathname);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 ${active ? "bg-slate-100 font-medium text-slate-900" : "text-slate-600 hover:text-slate-900"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
