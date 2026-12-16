// /crm: leads table + pipeline board (#8).
import { connection } from "next/server";
import { Suspense } from "react";
import LeadsView, { EMPTY_FILTERS, type LeadFilters } from "@/components/crm/LeadsView";
import { getLeads } from "@/lib/crm-data";

export default function CrmPage({ searchParams }: PageProps<"/crm">) {
  // Filters come from the URL (runtime data), so they render inside Suspense.
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-slate-100" />}>
      <FilteredLeads searchParams={searchParams} />
    </Suspense>
  );
}

async function FilteredLeads({ searchParams }: Pick<PageProps<"/crm">, "searchParams">) {
  const sp = await searchParams;
  await connection(); // live store: includes leads added by the mock webhooks
  const one = (k: string) => {
    const v = sp[k];
    return typeof v === "string" ? v : "";
  };
  const initialFilters: LeadFilters = {
    ...EMPTY_FILTERS,
    q: one("q"),
    source: one("source"),
    stage: one("stage"),
    buyer: one("buyer"),
    owner: one("owner"),
    from: one("from"),
    to: one("to"),
    view: one("view") === "board" ? "board" : "table",
  };
  return <LeadsView leads={getLeads()} initialFilters={initialFilters} />;
}
