/**
 * In-memory CRM store for the mock webhooks (#13).
 *
 * Starts from data/seed.json and keeps anything the webhooks add for as long as
 * the server runs. In production this is the CRM database.
 */
import seed from "@/data/seed.json";
import type { Activity, Consent, Lead, LeadSource, SeedData, Stage } from "@/data/types";
import { findExistingLead, normalizeEmail, normalizePhone } from "./dedupe";
import { scoreLead } from "./scoring";

type Store = { leads: Lead[]; activities: Activity[] };

// Survives hot reloads in dev
const globalStore = globalThis as unknown as { __svaraaCrm?: Store };

export function getStore(): Store {
  if (!globalStore.__svaraaCrm) {
    const data = structuredClone(seed) as unknown as SeedData;
    globalStore.__svaraaCrm = { leads: data.leads, activities: data.activities };
  }
  return globalStore.__svaraaCrm;
}

function nextId(prefix: "L" | "A", existing: { id: string }[]): string {
  const max = existing.reduce((m, x) => Math.max(m, Number(x.id.slice(1)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

/** Timestamps in IST to match the seed data. */
export function nowIst(date: Date = new Date()): string {
  return new Date(date.getTime() + 330 * 60_000).toISOString().slice(0, 19) + "+05:30";
}

export type IngestInput = {
  /** Who this is about. Phone (or email) is required to create or match a lead. */
  contact: { name?: string; phone?: string; email?: string };
  /** The source that would own a brand-new lead. Also becomes the lead's lastTouchSource. */
  source: LeadSource;
  /** Fields to set on a new lead, or fill in on an existing one where they're empty. */
  details?: Partial<Omit<Lead, "id" | "phone" | "email" | "name" | "stage" | "leadScore">>;
  consent?: Partial<Consent>;
  activity: Omit<Activity, "id" | "leadId" | "timestamp"> & { timestamp?: string };
  /** Move the lead to this stage (e.g. "won" on payment). Logs a stage_change. */
  moveToStage?: Stage;
};

export type IngestResult = {
  created: boolean;
  matchedOn: "phone" | "email" | null;
  lead: Lead;
  activities: Activity[];
};

export class IngestError extends Error {}

/** Normalise → de-dupe → create or update → log activity → re-score. */
export function ingest(input: IngestInput): IngestResult {
  const store = getStore();
  const { contact, source, details = {}, activity } = input;
  if (!contact.phone && !contact.email) throw new IngestError("A phone number or email is required");

  const timestamp = activity.timestamp ?? nowIst();
  const match = findExistingLead(store.leads, contact);
  let lead: Lead;

  if (match) {
    lead = match.lead;
    // Fill gaps only; never overwrite what a rep already knows
    for (const [key, value] of Object.entries(details) as [keyof Lead, unknown][]) {
      if (value !== undefined && (lead[key] === undefined || lead[key] === "")) {
        (lead as unknown as Record<string, unknown>)[key] = value;
      }
    }
    if (!lead.email && contact.email) lead.email = normalizeEmail(contact.email);
    lead.consent = { ...lead.consent, ...stripUndefined(input.consent ?? {}) };
    lead.lastTouchSource = source;
  } else {
    lead = {
      id: nextId("L", store.leads),
      name: contact.name?.trim() || "Unknown",
      phone: contact.phone ? normalizePhone(contact.phone) : "",
      ...(contact.email ? { email: normalizeEmail(contact.email) } : {}),
      city: "Unknown",
      buyerType: "family_member",
      owner: "Unassigned",
      stage: "new",
      leadScore: 0,
      ...stripUndefined(details),
      source,
      firstTouchSource: details.firstTouchSource ?? source,
      lastTouchSource: source,
      consent: { whatsapp: false, call: false, email: false, ...stripUndefined(input.consent ?? {}) },
      createdAt: timestamp,
      updatedAt: timestamp,
      lastActivityAt: timestamp,
    };
    store.leads.push(lead);
  }

  const logged: Activity[] = [];
  const log = (a: Omit<Activity, "id" | "leadId">) => {
    const full: Activity = { ...a, id: nextId("A", store.activities), leadId: lead.id };
    store.activities.push(full);
    logged.push(full);
  };

  log({ ...activity, timestamp });

  if (input.moveToStage && input.moveToStage !== lead.stage) {
    log({
      type: "stage_change",
      channel: "crm",
      direction: "out",
      handledBy: "system",
      payload: { fromStage: lead.stage, toStage: input.moveToStage, summary: "Moved automatically by webhook" },
      timestamp,
    });
    lead.stage = input.moveToStage;
  }

  lead.updatedAt = timestamp;
  lead.lastActivityAt = timestamp;
  lead.leadScore = scoreLead(lead, store.activities);

  return { created: !match, matchedOn: match?.matchedOn ?? null, lead, activities: logged };
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}
