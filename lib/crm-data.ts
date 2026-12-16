// Server-side data access for the CRM. Reads /data/seed.json (#13).
import seed from "@/data/seed.json";
import type { Activity, Lead, SeedData } from "@/data/types";

const data = seed as unknown as SeedData;

export function getLeads(): Lead[] {
  return data.leads;
}

export function getLead(id: string): Lead | undefined {
  return data.leads.find((l) => l.id === id);
}

export function getActivities(leadId?: string): Activity[] {
  return leadId ? data.activities.filter((a) => a.leadId === leadId) : data.activities;
}
