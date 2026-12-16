/**
 * Minimal Gemini API client (REST, no SDK). Uses GEMINI_API_KEY from .env.local.
 * GEMINI_MODEL is tried first if set. Then the "latest Flash" aliases, then pinned
 * models. Each model has its own free-tier quota, so when one is missing (404),
 * over its rate limit (429) or overloaded (5xx), the next one is tried.
 */
export type ChatTurn = { role: "user" | "assistant"; content: string };

const API = "https://generativelanguage.googleapis.com/v1beta/models";
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-flash-latest",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
].filter(Boolean) as string[];

const RETRYABLE = (status: number) => status === 404 || status === 429 || status >= 500;
const TOTAL_BUDGET_MS = 30_000;

export class GeminiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export async function generate(system: string, history: ChatTurn[], message: string): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new GeminiError("GEMINI_API_KEY is not set", 0);

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [
      ...history.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
      { role: "user", parts: [{ text: message }] },
    ],
    generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
  });

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  let lastError: GeminiError | null = null;
  for (const model of [...new Set(MODELS)]) {
    const remaining = deadline - Date.now();
    if (remaining < 2_000) break;
    let res: Response;
    try {
      res = await fetch(`${API}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body,
        signal: AbortSignal.timeout(Math.min(15_000, remaining)),
      });
    } catch (err) {
      lastError = new GeminiError(`${model}: ${err instanceof Error ? err.message : "request failed"}`, 504);
      continue; // timeout or network error: try the next model
    }
    const data = (await res.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      error?: { message?: string };
    };
    if (!res.ok) {
      lastError = new GeminiError(`${model}: ${data.error?.message ?? `error ${res.status}`}`, res.status);
      if (RETRYABLE(res.status)) continue;
      throw lastError; // e.g. 400 bad request or 403 bad key: another model won't help
    }
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    if (!text) throw new GeminiError(`Empty response (${data.candidates?.[0]?.finishReason ?? "no candidates"})`, 502);
    return { text, model };
  }
  throw lastError ?? new GeminiError("No Gemini model available", 503);
}
