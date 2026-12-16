/** Shared helpers for the mock webhook route handlers (#13). */
import { IngestError, type IngestResult } from "./store";

export function ok(result: IngestResult | IngestResult[], extra: Record<string, unknown> = {}) {
  const results = Array.isArray(result) ? result : [result];
  return Response.json({
    ok: true,
    ...extra,
    results: results.map((r) => ({
      created: r.created,
      matchedOn: r.matchedOn,
      lead: r.lead,
      activities: r.activities,
    })),
  });
}

export function badRequest(message: string) {
  return Response.json({ ok: false, error: message }, { status: 400 });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new IngestError("Body must be valid JSON");
  }
}

/** Runs a handler and turns validation errors into 400s. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof IngestError) return badRequest(err.message);
    throw err;
  }
}

/**
 * Meta-style verification handshake (WhatsApp Cloud API, Lead Ads): Meta calls
 * GET ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=... once when the
 * webhook is registered, and we echo the challenge back.
 */
export function metaVerify(request: Request) {
  const params = new URL(request.url).searchParams;
  const expected = process.env.META_VERIFY_TOKEN ?? "svaraa-mock-token";
  if (params.get("hub.mode") === "subscribe" && params.get("hub.verify_token") === expected) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}
