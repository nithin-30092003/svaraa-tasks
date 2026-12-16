/**
 * Lead scoring (#11). Simple, explainable points that a rep can reason about.
 * Score = sum of matching rules, clamped to 0–100.
 *
 * Only type imports here, so scripts/generate-seed.ts can run this file with Node directly.
 */
import type { Activity, Lead, LeadSource, Stage } from "../data/types";

/** Intent we see from each source, based on how much effort the lead made to reach us. */
const SOURCE_POINTS: Record<LeadSource, number> = {
  early_access: 25,
  referral: 25,
  call: 20,
  whatsapp: 18,
  website_form: 18,
  app_signup: 15,
  ask_ai: 12,
  google_ads: 12,
  event: 10,
  meta_ads: 8,
  email: 5,
};

const STAGE_POINTS: Record<Stage, number> = {
  new: 0,
  contacted: 10,
  qualified: 20,
  demo_trial: 30,
  early_access_order: 40,
  won: 45,
  lost: -40,
};

export const SCORING_RULES = [
  { rule: "Source intent", points: "5–25 by source (early access and referrals highest)" },
  { rule: "Pipeline stage", points: "0 (New) to +45 (Won); Lost is −40" },
  { rule: "Wearer details known (age band and city)", points: "+8" },
  { rule: "Care partner (bulk buyer)", points: "+7" },
  { rule: "Each inbound touch (they reached out)", points: "+3, up to +12" },
  { rule: "Demo booked or done", points: "+10" },
  { rule: "No activity for 7+ days", points: "−10" },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export function scoreLead(lead: Lead, activities: Activity[], now: Date = new Date()): number {
  const own = activities.filter((a) => a.leadId === lead.id);
  let score = SOURCE_POINTS[lead.source] + STAGE_POINTS[lead.stage];

  if (lead.wearerAgeRange && (lead.wearerCity || lead.city)) score += 8;
  if (lead.buyerType === "care_partner") score += 7;
  score += Math.min(12, own.filter((a) => a.direction === "in").length * 3);
  if (own.some((a) => a.type === "demo")) score += 10;

  const idleDays = (now.getTime() - new Date(lead.lastActivityAt).getTime()) / DAY_MS;
  if (idleDays >= 7 && lead.stage !== "won" && lead.stage !== "lost") score -= 10;

  return Math.max(0, Math.min(100, Math.round(score)));
}
