// In-memory store of Ask AI clicks (#5), the "ask_ai" source for the CRM.
// Starts from the seed clicks. Resets when the server restarts: fine for a mock.
// A real build writes these to the CRM DB and ties them to a lead on conversion.
import seed from "@/data/seed.json";
import type { AskAiClickEvent, AskAiProvider, SeedData } from "@/data/types";

export const PROVIDER_IDS: AskAiProvider[] = ["chatgpt", "claude", "gemini", "grok", "perplexity"];

// Kept on globalThis so the /api/track route and the dashboard page share one list
// (they can load this module separately) and it survives hot reloads in dev.
const g = globalThis as unknown as { __svaraaAskAiClicks?: AskAiClickEvent[] };
const clicks: AskAiClickEvent[] = (g.__svaraaAskAiClicks ??= [...((seed as unknown as SeedData).askAiClicks ?? [])]);

export function addClick(event: AskAiClickEvent) {
  clicks.push(event);
}

export function getClicks(): AskAiClickEvent[] {
  return [...clicks];
}

export function countByProvider(list: AskAiClickEvent[] = clicks): Record<AskAiProvider, number> {
  const counts = Object.fromEntries(PROVIDER_IDS.map((p) => [p, 0])) as Record<AskAiProvider, number>;
  for (const c of list) counts[c.provider] += 1;
  return counts;
}
