/**
 * /api/webhooks/meta-leads
 * Meta Lead Ads (Facebook / Instagram). The leadgen webhook only carries ids,
 * so we then fetch the submitted fields from the Graph API
 * (GET /{leadgen_id}?fields=field_data,campaign_name,platform). The fetch is
 * mocked here. Sample: data/sample-payloads/meta-leadgen.json
 *
 * Production: verify X-Hub-Signature-256 before processing.
 */
import { IngestError, ingest, type IngestResult } from "@/lib/store";
import { handle, metaVerify, ok, readJson } from "@/lib/webhook-response";

type LeadgenWebhook = {
  object: "page";
  entry: {
    id: string;
    time: number;
    changes: {
      field: "leadgen";
      value: { leadgen_id: string; page_id: string; form_id: string; ad_id?: string; adgroup_id?: string; created_time: number };
    }[];
  }[];
};

type GraphLead = {
  id: string;
  created_time: string;
  campaign_name: string;
  platform: "ig" | "fb";
  field_data: { name: string; values: string[] }[];
};

export function GET(request: Request) {
  return metaVerify(request);
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await readJson(request)) as Partial<LeadgenWebhook>;
    if (body.object !== "page" || !Array.isArray(body.entry)) {
      throw new IngestError('Expected a Meta leadgen payload (object: "page")');
    }

    const results: IngestResult[] = [];
    for (const entry of body.entry) {
      for (const change of entry.changes ?? []) {
        if (change.field !== "leadgen") continue;
        const graphLead = await fetchLeadFromGraphApi(change.value.leadgen_id);
        const field = (name: string) => graphLead.field_data.find((f) => f.name === name)?.values[0];
        const platform = graphLead.platform === "ig" ? "Instagram" : "Facebook";

        results.push(
          ingest({
            contact: { name: field("full_name"), phone: field("phone_number"), email: field("email") },
            source: "meta_ads",
            details: {
              city: field("city"),
              subSource: platform,
              campaign: graphLead.campaign_name,
              utm: { source: platform.toLowerCase(), medium: "paid_social", campaign: graphLead.campaign_name },
              relationshipToWearer: field("who_is_it_for"),
            },
            consent: { whatsapp: true, call: true },
            activity: {
              type: "form",
              channel: "meta",
              direction: "in",
              handledBy: "system",
              payload: {
                summary: `${platform} lead ad form submitted`,
                leadgenId: change.value.leadgen_id,
                adId: change.value.ad_id,
                formId: change.value.form_id,
              },
            },
          }),
        );
      }
    }
    return ok(results);
  });
}

/** Mock of GET https://graph.facebook.com/v21.0/{leadgen_id}. Returns a fixed lead for the sample id. */
async function fetchLeadFromGraphApi(leadgenId: string): Promise<GraphLead> {
  const known: Record<string, GraphLead> = {
    "1200000000000001": {
      id: "1200000000000001",
      created_time: new Date().toISOString(),
      campaign_name: "winter-care-2026",
      platform: "ig",
      field_data: [
        { name: "full_name", values: ["Rohini Kapoor"] },
        { name: "phone_number", values: ["+91 98111 22334"] },
        { name: "email", values: ["rohini.kapoor@example.com"] },
        { name: "city", values: ["Delhi"] },
        { name: "who_is_it_for", values: ["daughter"] },
      ],
    },
  };
  const lead = known[leadgenId];
  if (lead) return lead;
  // Any other id: make up a plausible lead so test events always work
  const suffix = leadgenId.slice(-4).padStart(4, "0");
  return {
    id: leadgenId,
    created_time: new Date().toISOString(),
    campaign_name: "diwali-parents-2026",
    platform: "fb",
    field_data: [
      { name: "full_name", values: [`Meta Lead ${suffix}`] },
      { name: "phone_number", values: [`+9198765${suffix.replace(/\D/g, "0").padStart(5, "0")}`] },
      { name: "city", values: ["Bengaluru"] },
    ],
  };
}
