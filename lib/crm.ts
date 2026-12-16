// Shared CRM display helpers: labels, badge colours, formatting. Safe for client components.
// Used by the leads table / board (#8), lead detail (#9), dashboard (#10) and sources page (#14).
import type { BuyerType, LeadSource, Stage } from "@/data/types";

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  contacted: "Contacted",
  qualified: "Qualified",
  demo_trial: "Demo / Trial",
  early_access_order: "Early access / Order",
  won: "Won",
  lost: "Lost",
};

export const BUYER_TYPE_LABELS: Record<BuyerType, string> = {
  family_member: "Family member",
  older_adult: "Older adult",
  care_partner: "Care partner",
};

export const SOURCE_LABELS: Record<LeadSource, string> = {
  website_form: "Website form",
  early_access: "Early access",
  ask_ai: "Ask AI",
  app_signup: "App signup",
  whatsapp: "WhatsApp",
  call: "Call",
  meta_ads: "Meta Ads",
  google_ads: "Google Ads",
  email: "Email",
  referral: "Referral",
  event: "Event / offline",
};

// Tailwind classes per source badge. Full class strings so Tailwind picks them up.
export const SOURCE_BADGE: Record<LeadSource, string> = {
  website_form: "bg-sky-50 text-sky-800 ring-sky-200",
  early_access: "bg-violet-50 text-violet-800 ring-violet-200",
  ask_ai: "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200",
  app_signup: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  whatsapp: "bg-green-50 text-green-800 ring-green-200",
  call: "bg-amber-50 text-amber-800 ring-amber-200",
  meta_ads: "bg-blue-50 text-blue-800 ring-blue-200",
  google_ads: "bg-red-50 text-red-800 ring-red-200",
  email: "bg-slate-100 text-slate-700 ring-slate-200",
  referral: "bg-teal-50 text-teal-800 ring-teal-200",
  event: "bg-orange-50 text-orange-800 ring-orange-200",
};

export const STAGE_BADGE: Record<Stage, string> = {
  new: "bg-slate-100 text-slate-700",
  contacted: "bg-sky-100 text-sky-800",
  qualified: "bg-indigo-100 text-indigo-800",
  demo_trial: "bg-violet-100 text-violet-800",
  early_access_order: "bg-amber-100 text-amber-800",
  won: "bg-green-100 text-green-800",
  lost: "bg-red-100 text-red-800",
};

export function scoreClass(score: number): string {
  if (score >= 70) return "bg-green-100 text-green-800";
  if (score >= 40) return "bg-amber-100 text-amber-800";
  return "bg-slate-100 text-slate-600";
}

// ---------------------------------------------------------------------------
// Dates: always shown in IST so server and browser render the same text.
// ---------------------------------------------------------------------------

const TZ = "Asia/Kolkata";
const dateFmt = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: TZ,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});
const isoDayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
/** YYYY-MM-DD in IST, for comparing against <input type="date"> values. */
export const istDay = (iso: string) => isoDayFmt.format(new Date(iso));

/** "+919845012345" → "+91 98450 12345" (Indian mobiles); other numbers unchanged. */
export function formatPhone(phone: string): string {
  const m = phone.match(/^\+91(\d{5})(\d{5})$/);
  return m ? `+91 ${m[1]} ${m[2]}` : phone;
}
