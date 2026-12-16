// /crm/sources: Data Sources & Integrations (#14).
import { connection } from "next/server";
import { Suspense } from "react";
import SourcesView, { type SourceStat } from "@/components/crm/SourcesView";
import { SOURCES } from "@/data/sources";
import { getClicks } from "@/lib/ask-ai-clicks";
import { getActivities, getLeads } from "@/lib/crm-data";

export const metadata = { title: "Data sources · Svaraa CRM" };

export default function SourcesPage() {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-lg bg-slate-100" />}>
      <LiveSources />
    </Suspense>
  );
}

async function LiveSources() {
  // Counts change as test events arrive, so read the live store per request.
  await connection();
  const leads = getLeads();
  const stats: Record<string, SourceStat> = {};
  for (const s of SOURCES) {
    if (s.id === "ask_ai") stats[s.id] = { label: "clicks received", count: getClicks().length };
    else if (s.id === "payment") stats[s.id] = { label: "orders received", count: getActivities().filter((a) => a.type === "order").length };
    else if (s.leadSource) stats[s.id] = { label: "leads received", count: leads.filter((l) => l.source === s.leadSource).length };
    else stats[s.id] = { label: "", count: null };
  }
  return <SourcesView sources={SOURCES} stats={stats} />;
}
