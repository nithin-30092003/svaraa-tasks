/**
 * De-duplication (#11). The same person often arrives through several channels
 * (an Instagram ad form, then WhatsApp, then a call). We match on phone first,
 * then email, and attach the new activity to the existing lead instead of
 * creating a duplicate.
 */
import type { Lead } from "../data/types";

/** Normalise an Indian phone number to E.164 (+91XXXXXXXXXX). Leaves other formats alone. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  return `+${digits}`;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export type MatchResult = { lead: Lead; matchedOn: "phone" | "email" } | null;

export function findExistingLead(
  leads: Lead[],
  contact: { phone?: string; email?: string },
): MatchResult {
  if (contact.phone) {
    const phone = normalizePhone(contact.phone);
    const byPhone = leads.find((l) => normalizePhone(l.phone) === phone);
    if (byPhone) return { lead: byPhone, matchedOn: "phone" };
  }
  if (contact.email) {
    const email = normalizeEmail(contact.email);
    const byEmail = leads.find((l) => l.email && normalizeEmail(l.email) === email);
    if (byEmail) return { lead: byEmail, matchedOn: "email" };
  }
  return null;
}
