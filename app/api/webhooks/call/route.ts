/**
 * POST /api/webhooks/call
 * Call-ended event from a cloud telephony provider (Exotel, Knowlarity, Twilio
 * and others send a similar "call completed" callback). Recordings and
 * click-to-call go through the provider's API. Sample: data/sample-payloads/call-*.json
 */
import { IngestError, ingest } from "@/lib/store";
import { handle, ok, readJson } from "@/lib/webhook-response";

type CallEvent = {
  callId: string;
  direction: "inbound" | "outbound";
  from: string;
  to: string;
  status: "completed" | "no-answer" | "busy" | "failed";
  durationSec: number;
  handledBy: "bot" | "human";
  agent?: string;
  outcome?: string;
  summary?: string;
  transcript?: { from: "lead" | "bot" | "agent"; text: string }[];
  recordingUrl?: string;
  callerName?: string;
  startedAt?: string;
};

export async function POST(request: Request) {
  return handle(async () => {
    const e = (await readJson(request)) as Partial<CallEvent>;
    if (!e.callId || !e.direction || !e.from || !e.to) {
      throw new IngestError("callId, direction, from and to are required");
    }
    const inbound = e.direction === "inbound";
    const leadPhone = inbound ? e.from : e.to;
    const connected = e.status === "completed";
    const who = e.handledBy === "bot" ? "IVR bot" : (e.agent ?? "agent");

    const result = ingest({
      contact: { name: e.callerName, phone: leadPhone },
      source: "call",
      details: { subSource: inbound ? "IVR" : "Outbound call", ...(e.agent && !inbound ? { owner: e.agent } : {}) },
      // Calling us is consent to be called back
      consent: inbound ? { call: true } : undefined,
      activity: {
        type: "call",
        channel: "phone",
        direction: inbound ? "in" : "out",
        handledBy: e.handledBy ?? "human",
        payload: {
          summary: e.summary ?? `${inbound ? "Inbound" : "Outbound"} call, ${connected ? `handled by ${who}` : e.status}`,
          durationSec: e.durationSec ?? 0,
          outcome: e.outcome ?? (connected ? "connected" : e.status),
          ...(e.recordingUrl ? { recordingUrl: e.recordingUrl } : {}),
          ...(e.transcript ? { transcript: e.transcript } : {}),
          callId: e.callId,
        },
        timestamp: e.startedAt,
      },
    });
    return ok(result);
  });
}
