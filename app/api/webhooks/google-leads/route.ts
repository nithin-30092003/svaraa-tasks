/**
 * POST /api/webhooks/google-leads
 * Google Ads lead form webhook. The full lead is in the payload, so no second
 * fetch is needed. Google sends the shared key configured in the lead form;
 * we reject requests without it. Sample: data/sample-payloads/google-lead.json
 */
import { IngestError, ingest } from "@/lib/store";
import { handle, ok, readJson } from "@/lib/webhook-response";

type GoogleLeadWebhook = {
  lead_id: string;
  api_version: string;
  form_id: number;
  campaign_id: number;
  google_key: string;
  is_test: boolean;
  gcl_id?: string;
  adgroup_id?: number;
  creative_id?: number;
  user_column_data: { column_id: string; column_name?: string; string_value: string }[];
};

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await readJson(request)) as Partial<GoogleLeadWebhook>;
    const expectedKey = process.env.GOOGLE_ADS_WEBHOOK_KEY ?? "svaraa-mock-key";
    if (body.google_key !== expectedKey) {
      return Response.json({ ok: false, error: "Invalid google_key" }, { status: 401 });
    }
    if (!body.lead_id || !Array.isArray(body.user_column_data)) {
      throw new IngestError("lead_id and user_column_data are required");
    }
    const col = (id: string) => body.user_column_data!.find((c) => c.column_id === id)?.string_value;

    const result = ingest({
      contact: { name: col("FULL_NAME"), phone: col("PHONE_NUMBER"), email: col("EMAIL") },
      source: "google_ads",
      details: {
        city: col("CITY"),
        campaign: `google-campaign-${body.campaign_id}`,
        utm: { source: "google", medium: "cpc", campaign: `google-campaign-${body.campaign_id}` },
      },
      consent: { call: true },
      activity: {
        type: "form",
        channel: "google",
        direction: "in",
        handledBy: "system",
        payload: {
          summary: `Google Ads lead form submitted${body.is_test ? " (test lead)" : ""}`,
          googleLeadId: body.lead_id,
          gclid: body.gcl_id,
        },
      },
    });
    return ok(result);
  });
}
