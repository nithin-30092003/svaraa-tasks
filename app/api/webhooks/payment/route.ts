/**
 * POST /api/webhooks/payment
 * Payment gateway webhook (Razorpay "payment.captured" shape). Matches the
 * buyer to their lead, logs the order and moves the lead to Won.
 * Sample: data/sample-payloads/payment-captured.json
 *
 * Production: verify X-Razorpay-Signature (HMAC of the raw body) first.
 */
import { IngestError, ingest } from "@/lib/store";
import { handle, ok, readJson } from "@/lib/webhook-response";

type RazorpayWebhook = {
  entity: "event";
  event: string;
  payload: {
    payment: {
      entity: {
        id: string;
        amount: number; // paise
        currency: string;
        status: string;
        email?: string;
        contact?: string;
        notes?: { name?: string; plan?: string; product?: string };
      };
    };
  };
  created_at: number;
};

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await readJson(request)) as Partial<RazorpayWebhook>;
    if (body.event !== "payment.captured") {
      // Other events (payment.failed, refund.*) are acknowledged and ignored in the mock
      return Response.json({ ok: true, ignored: body.event ?? "unknown" });
    }
    const p = body.payload?.payment?.entity;
    if (!p?.contact && !p?.email) throw new IngestError("payment.entity.contact or email is required");

    const amount = Math.round((p.amount ?? 0) / 100);
    const plan = p.notes?.plan ?? "Svaraa Fold";

    const result = ingest({
      contact: { name: p.notes?.name, phone: p.contact, email: p.email },
      // Only used if the buyer was never a lead (straight to checkout)
      source: "website_form",
      details: { subSource: "Direct checkout", planInterest: p.notes?.plan, productInterest: p.notes?.product },
      activity: {
        type: "order",
        channel: "website",
        direction: "in",
        handledBy: "system",
        payload: { summary: `Payment captured, ${plan}`, amount, paymentId: p.id },
      },
      moveToStage: "won",
    });
    return ok(result);
  });
}
