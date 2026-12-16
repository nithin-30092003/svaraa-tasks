/**
 * Svaraa mock CRM: shared schema contract.
 *
 * First cut from #1 (T0), finalised in #11 (T2-D) with a "why we track this"
 * note on every field. The CRM UI (#8, #9, #10) and the seed data / webhooks
 * (#13) are all built against these types, so change them in a small PR and
 * tell the other person.
 *
 * Related: stage definitions + display labels in `data/model.ts`, lead scoring
 * in `lib/scoring.ts`, de-duplication in `lib/dedupe.ts`, the full write-up in
 * `docs/data-model.md`.
 */

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

/** Where a lead (or a touch) came from. One value per integration in data/sources.json. */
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

/** Pipeline stages, in order. Entry criteria for each are in data/model.ts. */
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

/**
 * Who we are selling to. The buyer is often not the wearer: most purchases are
 * made by an adult child for a parent, and care partners buy in bulk.
 */
export const BUYER_TYPES = ["family_member", "older_adult", "care_partner"] as const;
export type BuyerType = (typeof BUYER_TYPES)[number];

/** Every touchpoint we log on a lead's timeline. */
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

/** Campaign tags captured from the landing URL. Tells us which ad or post brought the lead in. */
export interface Utm {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

/**
 * Per-channel opt-in. We only message or call on channels the lead agreed to
 * (DPDP Act consent; WhatsApp also requires opt-in before business-initiated messages).
 */
export interface Consent {
  whatsapp: boolean;
  call: boolean;
  email: boolean;
}

export interface Lead {
  /** Stable id used by activities and the UI. */
  id: string;

  // --- Contact ---------------------------------------------------------------
  /** Person or organisation name, used in every conversation. */
  name: string;
  /** E.164, e.g. +919876543210. Primary de-dupe key: WhatsApp and calls are keyed on phone. */
  phone: string;
  /** Secondary de-dupe key, and the channel for invoices and long-form follow-up. */
  email?: string;
  /** Buyer's city. Drives rep assignment and on-site demo feasibility. */
  city: string;
  /** Language for calls, WhatsApp and the bots. Svaraa is voice-first, so this matters. */
  preferredLanguage?: string;

  // --- Buyer & wearer --------------------------------------------------------
  /** Family member, older adult or care partner. Changes the pitch and the plan. */
  buyerType: BuyerType;
  /** e.g. "son", "daughter", "self", "clinic". Tells the rep who the device is for. */
  relationshipToWearer?: string;
  /** Wearer's age band. Shapes which features we lead with (reminders vs fall alerts). */
  wearerAgeRange?: WearerAgeRange;
  /** Often different from the buyer's city (child in Bengaluru, parent in Mysuru). Matters for delivery and setup. */
  wearerCity?: string;
  /** Product they asked about, e.g. "Svaraa Fold". */
  productInterest?: string;
  /** Plan they asked about, e.g. "Family plan". Feeds forecasting. */
  planInterest?: string;

  // --- Attribution -----------------------------------------------------------
  /** The integration that created the lead. Basis of every per-source report. */
  source: LeadSource;
  /** Finer detail inside a source: "Contact Us", "Instagram", "ChatGPT". */
  subSource?: string;
  /** Campaign name, so marketing can see cost per lead and conversion by campaign. */
  campaign?: string;
  /** Raw campaign tags from the landing URL. */
  utm?: Utm;
  /** First page they landed on. Shows which page content converts. */
  landingPage?: string;
  /** What first made them aware of us. Credits awareness channels. */
  firstTouchSource: LeadSource;
  /** Most recent touch before now. Credits the channels that close. */
  lastTouchSource: LeadSource;

  // --- Pipeline --------------------------------------------------------------
  /** Where they are in the funnel. */
  stage: Stage;
  /** Why a lead was lost (price, timing, not a fit). Feeds pricing and product decisions. */
  lostReason?: string;
  /** Sales rep responsible, or "Unassigned". Accountability and workload. */
  owner: string;
  /** 0–100, from lib/scoring.ts. Tells reps who to call first. */
  leadScore: number;
  /** The next promised step. Nothing slips through the cracks. */
  nextFollowUp?: { date: string; task: string };

  /** Which channels we're allowed to use. */
  consent: Consent;

  // --- Timestamps (ISO 8601) -------------------------------------------------
  /** When the lead was created. Lead volume over time. */
  createdAt: string;
  /** Last edit to the record. */
  updatedAt: string;
  /** Last touch either way. Flags leads going cold and measures response time. */
  lastActivityAt: string;
}

// ---------------------------------------------------------------------------
// Activity
// ---------------------------------------------------------------------------

export interface ActivityPayload {
  /** One line shown in the timeline. */
  summary?: string;
  /** WhatsApp / AI chat / call transcript. Lets a human pick up where a bot left off. */
  transcript?: { from: "lead" | "bot" | "agent"; text: string }[];
  /** Call length in seconds. Engagement signal and call-centre reporting. */
  durationSec?: number;
  /** Calls / demos, e.g. "connected", "no answer", "booked". */
  outcome?: string;
  /** Link to the call recording, for QA and training. */
  recordingUrl?: string;
  /** ask_ai_click: which assistant they asked. */
  provider?: AskAiProvider;
  /** stage_change: from / to. Gives time-in-stage and funnel velocity. */
  fromStage?: Stage;
  toStage?: Stage;
  /** order: amount in INR. Revenue by source and campaign. */
  amount?: number;
  [key: string]: unknown;
}

/** One touchpoint on a lead's timeline. Every integration writes these. */
export interface Activity {
  id: string;
  /** The lead this touch belongs to (after de-duplication). */
  leadId: string;
  type: ActivityType;
  /** e.g. "website", "whatsapp", "phone", "email". Which system it came through. */
  channel: string;
  /** In = the lead reached us, out = we reached them. Separates demand from outreach. */
  direction: "in" | "out";
  /** Human, bot or system. Shows how much the AI bots handle before a human steps in. */
  handledBy: "human" | "bot" | "system";
  payload: ActivityPayload;
  /** ISO 8601. */
  timestamp: string;
}

// ---------------------------------------------------------------------------
// Ask AI click tracking (Task 1 → /api/track → CRM "ask_ai" source)
// ---------------------------------------------------------------------------

/** Anonymous until the visitor converts; then linked to their lead as an ask_ai_click activity. */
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
