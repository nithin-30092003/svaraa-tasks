// Server-side data access for the CRM screens.
// Reads the live in-memory store (lib/store.ts, #13): the seed data plus every
// lead and activity the mock webhooks have added since the server started.
// Pages that call these must render per request (await connection()).
import type { Activity, Lead } from "@/data/types";
import { getStore } from "./store";

export function getLeads(): Lead[] {
  return getStore().leads;
}

export function getLead(id: string): Lead | undefined {
  return getStore().leads.find((l) => l.id === id);
}

export function getActivities(leadId?: string): Activity[] {
  const { activities } = getStore();
  return leadId ? activities.filter((a) => a.leadId === leadId) : activities;
}
