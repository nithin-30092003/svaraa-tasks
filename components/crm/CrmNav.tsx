"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const LINKS = [
  { href: "/crm", label: "Leads", match: (p: string) => p === "/crm" || p.startsWith("/crm/leads") },
  { href: "/crm/dashboard", label: "Dashboard", match: (p: string) => p.startsWith("/crm/dashboard") },
  { href: "/crm/sources", label: "Data sources", match: (p: string) => p.startsWith("/crm/sources") },
];

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex gap-1 text-sm">
      {LINKS.map((l) => {
        const active = pathname !== null && l.match(pathname);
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

function ActiveNav() {
  return <NavLinks pathname={usePathname()} />;
}

// The pathname is runtime data on dynamic routes, so it renders inside Suspense;
// the fallback is the same links without the active highlight.
export default function CrmNav() {
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <ActiveNav />
    </Suspense>
  );
}
