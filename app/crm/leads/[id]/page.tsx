// /crm/leads/[id]: lead detail + activity timeline (#9).
// Rendered per request so leads created by the mock webhooks open too.
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import LeadDetail from "@/components/crm/LeadDetail";
import { getActivities, getLead } from "@/lib/crm-data";

export default function LeadPage({ params }: PageProps<"/crm/leads/[id]">) {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-lg bg-slate-100" />}>
      <LiveLead params={params} />
    </Suspense>
  );
}

async function LiveLead({ params }: Pick<PageProps<"/crm/leads/[id]">, "params">) {
  const { id } = await params;
  await connection();
  const lead = getLead(id);
  if (!lead) notFound();
  return <LeadDetail key={lead.id} lead={lead} activities={getActivities(lead.id)} />;
}
