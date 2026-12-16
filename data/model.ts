/**
 * Display labels and pipeline stage definitions for the CRM (#11).
 * Source and buyer-type labels and badge colours live in lib/crm.ts (#8).
 */
import type { ActivityType, AskAiProvider, Stage } from "./types";

export const STAGE_DEFINITIONS: Record<Stage, { label: string; entry: string }> = {
  new: {
    label: "New",
    entry: "Created by any source. No one has spoken to them yet.",
  },
  contacted: {
    label: "Contacted",
    entry: "A two-way conversation has happened (call connected, WhatsApp reply, or email reply).",
  },
  qualified: {
    label: "Qualified",
    entry: "We know who the wearer is, their age band and city, and the need fits Svaraa.",
  },
  demo_trial: {
    label: "Demo / Trial",
    entry: "A demo is booked or done, or a trial device is with the wearer.",
  },
  early_access_order: {
    label: "Early access / Order",
    entry: "Joined paid early access or placed an order that isn't paid or delivered yet.",
  },
  won: {
    label: "Won",
    entry: "Payment captured. Hand over to onboarding.",
  },
  lost: {
    label: "Lost",
    entry: "Said no or went silent after 3 follow-ups. lostReason is required.",
  },
};

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  form: "Form submitted",
  early_access: "Early access signup",
  ask_ai_click: "Ask AI click",
  ai_chat: "AI chat",
  whatsapp: "WhatsApp",
  call: "Call",
  demo: "Demo",
  email: "Email",
  order: "Order",
  note: "Note",
  stage_change: "Stage change",
};

export const ASK_AI_PROVIDER_LABELS: Record<AskAiProvider, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  gemini: "Gemini",
  grok: "Grok",
  perplexity: "Perplexity",
};

/** Sales reps used in the seed data. */
export const OWNERS = ["Priya", "Arjun", "Kavya", "Rohan"] as const;
