// /crm/leads/[id]: lead detail + activity timeline (#9).
import { notFound } from "next/navigation";
import LeadDetail from "@/components/crm/LeadDetail";
import { getActivities, getLead, getLeads } from "@/lib/crm-data";

// Prerender every seeded lead.
export function generateStaticParams() {
  return getLeads().map((l) => ({ id: l.id }));
}

export default async function LeadPage({ params }: PageProps<"/crm/leads/[id]">) {
  const { id } = await params;
  const lead = getLead(id);
  if (!lead) notFound();
  return <LeadDetail key={lead.id} lead={lead} activities={getActivities(lead.id)} />;
}
