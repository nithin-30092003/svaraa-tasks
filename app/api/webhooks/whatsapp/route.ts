/**
 * /api/webhooks/whatsapp
 * WhatsApp Cloud API webhook (same shape Meta sends). GET is the one-time
 * verification handshake; POST carries inbound messages and delivery statuses.
 * Replies go out through the Cloud API send endpoint (not part of the mock).
 * Sample: data/sample-payloads/whatsapp-message.json
 *
 * Production: verify X-Hub-Signature-256 with the app secret before processing.
 */
import { IngestError, ingest, type IngestResult } from "@/lib/store";
import { handle, metaVerify, ok, readJson } from "@/lib/webhook-response";

type WhatsAppWebhook = {
  object: "whatsapp_business_account";
  entry: {
    id: string;
    changes: {
      field: "messages";
      value: {
        messaging_product: "whatsapp";
        metadata: { display_phone_number: string; phone_number_id: string };
        contacts?: { profile: { name: string }; wa_id: string }[];
        messages?: {
          from: string;
          id: string;
          timestamp: string; // unix seconds
          type: string;
          text?: { body: string };
          button?: { text: string };
        }[];
        statuses?: { id: string; status: string; recipient_id: string }[];
      };
    }[];
  }[];
};

export function GET(request: Request) {
  return metaVerify(request);
}

export async function POST(request: Request) {
  return handle(async () => {
    const body = (await readJson(request)) as Partial<WhatsAppWebhook>;
    if (body.object !== "whatsapp_business_account" || !Array.isArray(body.entry)) {
      throw new IngestError('Expected a WhatsApp Cloud API payload (object: "whatsapp_business_account")');
    }

    const results: IngestResult[] = [];
    let statuses = 0;
    for (const entry of body.entry) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        statuses += value.statuses?.length ?? 0;
        for (const message of value.messages ?? []) {
          const profile = value.contacts?.find((c) => c.wa_id === message.from)?.profile.name;
          const text = message.text?.body ?? message.button?.text ?? `[${message.type}]`;
          results.push(
            ingest({
              contact: { name: profile, phone: message.from },
              source: "whatsapp",
              details: { subSource: "Inbound WhatsApp" },
              // Messaging us on WhatsApp is consent to reply on WhatsApp
              consent: { whatsapp: true },
              activity: {
                type: "whatsapp",
                channel: "whatsapp",
                direction: "in",
                handledBy: "bot", // the WhatsApp bot answers first; a rep takes over when needed
                payload: {
                  summary: `WhatsApp: "${text.length > 80 ? text.slice(0, 77) + "..." : text}"`,
                  transcript: [{ from: "lead", text }],
                  messageId: message.id,
                },
                timestamp: unixToIst(message.timestamp),
              },
            }),
          );
        }
      }
    }
    // Status-only callbacks (delivered/read) are acknowledged with no lead change
    return ok(results, { statusesReceived: statuses });
  });
}

function unixToIst(seconds: string): string | undefined {
  const ms = Number(seconds) * 1000;
  if (!ms) return undefined;
  return new Date(ms + 330 * 60_000).toISOString().slice(0, 19) + "+05:30";
}
