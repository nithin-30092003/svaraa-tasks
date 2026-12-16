// POST /api/track: record an Ask AI icon click (#5).
// GET  /api/track: list clicks + counts per provider (used by the dashboard, #10).
import { addClick, countByProvider, getClicks, PROVIDER_IDS } from "@/lib/ask-ai-clicks";
import type { AskAiClickEvent, AskAiProvider, Utm } from "@/data/types";

const str = (v: unknown, max = 200) => (typeof v === "string" && v.length <= max ? v : undefined);

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be JSON" }, { status: 400 });
  }

  const provider = body.provider as AskAiProvider;
  if (!PROVIDER_IDS.includes(provider)) {
    return Response.json({ error: `provider must be one of ${PROVIDER_IDS.join(", ")}` }, { status: 400 });
  }

  let utm: Utm | undefined;
  if (body.utm && typeof body.utm === "object") {
    const u = body.utm as Record<string, unknown>;
    utm = { source: str(u.source), medium: str(u.medium), campaign: str(u.campaign), term: str(u.term), content: str(u.content) };
  }

  const ts = str(body.timestamp, 40);
  const event: AskAiClickEvent = {
    provider,
    page: str(body.page) ?? "/",
    utm,
    // Use the client time if it parses, otherwise the server time.
    timestamp: ts && !Number.isNaN(Date.parse(ts)) ? ts : new Date().toISOString(),
  };

  addClick(event);
  return Response.json({ ok: true, event }, { status: 201 });
}

export async function GET() {
  const clicks = getClicks();
  return Response.json({ total: clicks.length, byProvider: countByProvider(clicks), clicks });
}
