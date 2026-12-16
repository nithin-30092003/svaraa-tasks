// "Send test event" payloads for the Data Sources page (#14).
// Uses the sample payloads from data/sample-payloads/ (#13). Sending the same
// event twice shows de-duplication: the second one matches the existing lead.
import callInbound from "@/data/sample-payloads/call-inbound-ivr.json";
import formContactExisting from "@/data/sample-payloads/form-contact-us-existing.json";
import formEarlyAccess from "@/data/sample-payloads/form-early-access.json";
import googleLead from "@/data/sample-payloads/google-lead.json";
import metaLeadgen from "@/data/sample-payloads/meta-leadgen.json";
import paymentCaptured from "@/data/sample-payloads/payment-captured.json";
import whatsappMessage from "@/data/sample-payloads/whatsapp-message.json";

export interface TestEvent {
  endpoint: string;
  payload: unknown;
  /** One line on what this sample is. */
  describe: string;
}

export const TEST_EVENTS: Record<string, TestEvent> = {
  website_form: {
    endpoint: "/api/webhooks/form",
    payload: formContactExisting,
    describe: "Contact Us form from a phone number already in the CRM (shows de-dupe)",
  },
  early_access: {
    endpoint: "/api/webhooks/form",
    payload: formEarlyAccess,
    describe: "Early-access signup with UTM tags from an Instagram campaign",
  },
  ask_ai: {
    endpoint: "/api/track",
    payload: { provider: "chatgpt", page: "/crm/sources" },
    describe: "Ask ChatGPT icon click from the footer",
  },
  app_signup: {
    endpoint: "/api/webhooks/form",
    payload: {
      formId: "app_signup",
      fields: { name: "Neha Kapoor", phone: "97400 55821", email: "neha.k@example.com", city: "Delhi", buyerType: "family_member", relationshipToWearer: "daughter" },
      landingPage: "/my-profile",
    },
    describe: "New account created in My profile",
  },
  whatsapp: { endpoint: "/api/webhooks/whatsapp", payload: whatsappMessage, describe: "Inbound WhatsApp Cloud API message" },
  call: { endpoint: "/api/webhooks/call", payload: callInbound, describe: "Inbound IVR call handled by the bot, callback booked" },
  meta_ads: { endpoint: "/api/webhooks/meta-leads", payload: metaLeadgen, describe: "Meta leadgen webhook (lead details fetched from the Graph API mock)" },
  google_ads: { endpoint: "/api/webhooks/google-leads", payload: googleLead, describe: "Google Ads lead form webhook" },
  payment: { endpoint: "/api/webhooks/payment", payload: paymentCaptured, describe: "payment.captured event: moves the lead to Won" },
  referral: {
    endpoint: "/api/webhooks/form",
    payload: {
      formId: "partner_referral",
      fields: { name: "Shanti Old Age Home", phone: "80 4123 9988", email: "care@shanti.example.com", city: "Hyderabad", buyerType: "care_partner", relationshipToWearer: "care home", partnerName: "City Clinic" },
    },
    describe: "Care partner referral from City Clinic",
  },
};
