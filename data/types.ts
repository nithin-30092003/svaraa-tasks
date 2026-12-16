/**
 * Svaraa mock CRM — shared schema contract.
 *
 * First cut from #1 (T0). #11 (T2-D) finalises the fields and adds the
 * "why we track this" notes. The CRM UI (#8, #9, #10) and the seed data /
 * webhooks (#13) are all built against these types, so change them in a
 * small PR and tell the other person.
 */

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const LEAD_SOURCES = [
  "website_form",
  "early_access",
  "ask_ai",
  "app_signup",
  "whatsapp",
  "call",
  "meta_ads",
  "google_ads",
  "email",
  "referral",
  "event",
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const STAGES = [
  "new",
  "contacted",
  "qualified",
  "demo_trial",
  "early_access_order",
  "won",
  "lost",
] as const;
export type Stage = (typeof STAGES)[number];

export const BUYER_TYPES = ["family_member", "older_adult", "care_partner"] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];

export const ACTIVITY_TYPES = [
  "form",
  "early_access",
  "ask_ai_click",
  "ai_chat",
  "whatsapp",
  "call",
  "demo",
  "email",
  "order",
  "note",
  "stage_change",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export type AskAiProvider = "chatgpt" | "claude" | "gemini" | "grok" | "perplexity";

export type WearerAgeRange = "60-69" | "70-79" | "80-89" | "90+";

// ---------------------------------------------------------------------------
// Lead
// ---------------------------------------------------------------------------

export interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface Consent {
  whatsapp: boolean;
  call: boolean;
  email: boolean;
}

export interface Lead {
  id: string;

  // Contact
  name: string;
  phone: string; // E.164, e.g. +919876543210, primary de-dupe key
  email?: string; // secondary de-dupe key
  city: string;
  preferredLanguage?: string;

  // Buyer & wearer
  buyerType: BuyerType;
  relationshipToWearer?: string; // e.g. "son", "daughter", "self", "clinic"
  wearerAgeRange?: WearerAgeRange;
  wearerCity?: string;
  productInterest?: string; // e.g. "Svaraa Fold"
  planInterest?: string;

  // Attribution
  source: LeadSource;
  subSource?: string; // e.g. "Contact Us", "Pricing enquiry", "Instagram"
  campaign?: string;
  utm?: Utm;
  landingPage?: string;
  firstTouchSource: LeadSource;
  lastTouchSource: LeadSource;

  // Pipeline
  stage: Stage;
  lostReason?: string;
  owner: string; // sales rep name, or "Unassigned"
  leadScore: number; // 0–100
  nextFollowUp?: { date: string; task: string };

  consent: Consent;

  createdAt: string; // ISO 8601
  updatedAt: string;
  lastActivityAt: string;
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export interface ActivityPayload {
  summary?: string; // one line shown in the timeline
  transcript?: { from: "lead" | "bot" | "agent"; text: string }[];
  durationSec?: number; // calls
  outcome?: string; // calls / demos, e.g. "connected", "no answer", "booked"
  recordingUrl?: string;
  provider?: AskAiProvider; // ask_ai_click
  fromStage?: Stage; // stage_change
  toStage?: Stage;
  amount?: number; // order, INR
  [key: string]: unknown;
}

export interface Activity {
  id: string;
  leadId: string;
  type: ActivityType;
  channel: string; // e.g. "website", "whatsapp", "phone", "email"
  direction: "in" | "out";
  handledBy: "human" | "bot" | "system";
  payload: ActivityPayload;
  timestamp: string; // ISO 8601
}

// ---------------------------------------------------------------------------
// Ask AI click tracking (Task 1 → /api/track → CRM "ask_ai" source)
// ---------------------------------------------------------------------------

export interface AskAiClickEvent {
  provider: AskAiProvider;
  page: string;
  utm?: Utm;
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Seed file shape (/data/seed.json)
// ---------------------------------------------------------------------------

export interface SeedData {
  leads: Lead[];
  activities: Activity[];
  askAiClicks?: AskAiClickEvent[];
}
