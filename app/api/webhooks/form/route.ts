/**
 * POST /api/webhooks/form
 * Our own website and backend forms: Contact Us, Pricing enquiry, Early access,
 * app signups (My profile) and partner referrals. Sample: data/sample-payloads/form-*.json
 */
import type { ActivityType, BuyerType, LeadSource, Utm, WearerAgeRange } from "@/data/types";
import { IngestError, ingest } from "@/lib/store";
import { handle, ok, readJson } from "@/lib/webhook-response";

type FormPayload = {
  formId: "contact_us" | "pricing_enquiry" | "early_access" | "app_signup" | "partner_referral";
  fields: {
    name: string;
    phone: string;
    email?: string;
    city?: string;
    preferredLanguage?: string;
    buyerType?: BuyerType;
    relationshipToWearer?: string;
    wearerAgeRange?: WearerAgeRange;
    wearerCity?: string;
    productInterest?: string;
    planInterest?: string;
    message?: string;
    partnerName?: string;
    consent?: { whatsapp?: boolean; call?: boolean; email?: boolean };
  };
  utm?: Utm;
  landingPage?: string;
  submittedAt?: string;
};

const FORMS: Record<FormPayload["formId"], { source: LeadSource; subSource: string; type: ActivityType; channel: string }> = {
  contact_us: { source: "website_form", subSource: "Contact Us", type: "form", channel: "website" },
  pricing_enquiry: { source: "website_form", subSource: "Pricing enquiry", type: "form", channel: "website" },
  early_access: { source: "early_access", subSource: "Early access page", type: "early_access", channel: "website" },
  app_signup: { source: "app_signup", subSource: "My profile", type: "form", channel: "app" },
  partner_referral: { source: "referral", subSource: "Partner referral", type: "form", channel: "partner" },
};

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await readJson(request)) as Partial<FormPayload>;
    const form = body.formId && FORMS[body.formId];
    if (!form) throw new IngestError(`formId must be one of: ${Object.keys(FORMS).join(", ")}`);
    const f = body.fields;
    if (!f?.name || !f.phone) throw new IngestError("fields.name and fields.phone are required");

    const summary = f.partnerName
      ? `Referred by ${f.partnerName}`
      : `${form.subSource} form submitted${f.message ? `: "${f.message}"` : ""}`;

    const result = ingest({
      contact: { name: f.name, phone: f.phone, email: f.email },
      source: form.source,
      details: {
        city: f.city,
        preferredLanguage: f.preferredLanguage,
        buyerType: f.buyerType,
        relationshipToWearer: f.relationshipToWearer,
        wearerAgeRange: f.wearerAgeRange,
        wearerCity: f.wearerCity,
        productInterest: f.productInterest,
        planInterest: f.planInterest,
        subSource: f.partnerName ?? form.subSource,
        campaign: body.utm?.campaign,
        utm: body.utm,
        landingPage: body.landingPage,
      },
      consent: f.consent,
      activity: {
        type: form.type,
        channel: form.channel,
        direction: "in",
        handledBy: "system",
        payload: { summary, ...(f.message ? { message: f.message } : {}) },
        timestamp: body.submittedAt,
      },
    });
    return ok(result);
  });
}
