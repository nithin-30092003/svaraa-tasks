/**
 * Knowledge base for the "Ask Svaraa" chatbot.
 *
 * data/svaraa-knowledge.md is scraped from svaraa.ai by scripts/scrape-svaraa.mjs.
 * It's ~190k characters, too much to send with every question, so we split it
 * into small chunks and pick the most relevant ones per question with a simple
 * BM25 keyword score. Contact and pricing are always included.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Chunk = { id: number; section: string; text: string; kind: "faq" | "core" | "content" };

const STOPWORDS = new Set(
  "a an and are as at be but by can do does for from has have how i if in is it its me my of on or our so that the their them they this to was we what when where which who why will with you your".split(
    " ",
  ),
);

/** Words visitors use that the site spells differently. Applied to questions only. */
const SYNONYMS: Record<string, string> = {
  cto: "chief technology officer",
  cfo: "chief financial officer",
  cbo: "chief business officer",
  cpo: "chief project officer",
  founder: "chief officer advisor",
  founders: "chief officer advisor",
  team: "chief officer advisor",
  leadership: "chief officer advisor",
  ceo: "chief officer founder",
  price: "price cost pricing pendant",
  cost: "price cost pricing pendant",
  expensive: "price cost pricing",
  buy: "buy order reserve early access",
  order: "buy order reserve early access",
  job: "careers role hiring",
  jobs: "careers role hiring",
  hiring: "careers role open",
  fall: "fall sos alert",
  emergency: "sos emergency alert",
  sim: "sim card",
  hindi: "hindi language languages",
  tamil: "tamil language languages",
  bulk: "enterprise business bulk",
  "care home": "enterprise business care partner",
};

const stem = (w: string) => w.replace(/(ing|ed|es|s)$/u, (m) => (w.length > 4 ? "" : m));

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(stem).filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

function expandQuery(question: string): string {
  const q = question.toLowerCase();
  const extra = Object.entries(SYNONYMS)
    .filter(([k]) => new RegExp(`\\b${k}\\b`).test(q))
    .map(([, v]) => v);
  return [question, ...extra].join(" ");
}

function buildChunks(md: string): Chunk[] {
  const chunks: Chunk[] = [];
  const push = (section: string, text: string, kind: Chunk["kind"]) =>
    text.trim() && chunks.push({ id: chunks.length, section, text: text.trim(), kind });

  for (const part of md.split(/\n(?=## )/)) {
    const [heading, ...rest] = part.split("\n");
    if (!heading.startsWith("## ")) continue;
    const section = heading.slice(3).trim();
    const body = rest.join("\n").trim();

    if (section === "Contact" || section.startsWith("Pricing")) {
      push(section, body, "core");
    } else if (section.startsWith("FAQ")) {
      for (const qa of body.split(/\n(?=\*\*Q: )/)) push(section, qa, "faq");
    } else {
      // Bullet lists: group consecutive lines into ~500-character chunks
      let buf = "";
      for (const line of body.split("\n")) {
        if (buf.length + line.length > 500) {
          push(section, buf, "content");
          buf = "";
        }
        buf += line + "\n";
      }
      push(section, buf, "content");
    }
  }
  return chunks;
}

type Index = { chunks: Chunk[]; tf: Map<string, number>[]; lens: number[]; df: Map<string, number>; avgLen: number };

const g = globalThis as unknown as { __svaraaKnowledge?: Index };

function getIndex(): Index {
  if (g.__svaraaKnowledge) return g.__svaraaKnowledge;
  const md = readFileSync(join(process.cwd(), "data", "svaraa-knowledge.md"), "utf8");
  const chunks = buildChunks(md);
  const df = new Map<string, number>();
  const tf = chunks.map((c) => {
    const counts = new Map<string, number>();
    for (const t of tokenize(`${c.section} ${c.text}`)) counts.set(t, (counts.get(t) ?? 0) + 1);
    for (const t of counts.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return counts;
  });
  const lens = tf.map((m) => [...m.values()].reduce((a, b) => a + b, 0));
  const avgLen = lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length);
  g.__svaraaKnowledge = { chunks, tf, lens, df, avgLen };
  return g.__svaraaKnowledge;
}

type Scored = { c: Chunk; score: number };

/** BM25 score for every non-core chunk, best first. */
function rank(question: string): Scored[] {
  const { chunks, tf, lens, df, avgLen } = getIndex();
  const expanded = expandQuery(question);
  const terms = [...new Set(tokenize(expanded))].filter((t) => t !== "svaraa");
  const firstLine = (c: Chunk) => c.text.split("\n")[0].toLowerCase();

  // "What is Svaraa?", "Who are you?": nothing specific left, so match the
  // wording against the FAQ questions themselves
  if (terms.length === 0) {
    const words = new Set(question.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
    return chunks
      .filter((c) => c.kind === "faq")
      .map((c) => {
        const q = firstLine(c).match(/[\p{L}\p{N}]+/gu) ?? [];
        return { c, score: (10 * q.filter((w) => words.has(w)).length) / Math.max(3, q.length - 1) };
      })
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score);
  }

  // Multi-word synonyms ("chief technology officer") get a bonus when they appear verbatim
  const phrases = expanded
    .toLowerCase()
    .split(/\s+(?=chief )/)
    .slice(1)
    .map((p) => p.split(" ").slice(0, 3).join(" "));

  const aboutTeam = /\b(founders?|team|leadership|leaders|management|who runs)\b/i.test(question);

  const N = chunks.length;
  const k1 = 1.2;
  const b = 0.75;
  return chunks
    .map((c, i) => {
      let score = 0;
      for (const t of terms) {
        const f = tf[i].get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
        score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * lens[i]) / avgLen)));
      }
      if (score > 0 && c.kind === "faq") {
        score *= 1.4; // FAQ answers are the most reliable source
        // Extra weight when the FAQ's own question shares words with the visitor's
        const qLine = new Set(tokenize(firstLine(c)));
        score += terms.filter((t) => qLine.has(t)).length * 1.5;
      }
      const lower = c.text.toLowerCase();
      for (const p of phrases) if (lower.includes(p)) score += 6;
      if (aboutTeam && /— (chief \w+ officer|[\w &]*advisor)/.test(lower)) score += 10;
      return { c, score };
    })
    .filter((s) => s.score > 0 && s.c.kind !== "core")
    .sort((a, b) => b.score - a.score);
}

/** Top chunks for a question, within a character budget. Core chunks (contact, pricing) always come first. */
export function retrieve(question: string, budgetChars = 9000): Chunk[] {
  const picked: Chunk[] = getIndex().chunks.filter((c) => c.kind === "core");
  let used = picked.reduce((n, c) => n + c.text.length, 0);
  for (const { c } of rank(question)) {
    if (used + c.text.length > budgetChars) continue;
    picked.push(c);
    used += c.text.length;
    if (picked.length >= 14) break;
  }
  return picked;
}

const PRICE_WORDS = /\b(price|prices|pricing|cost|costs|how much|fee|fees|reserve|reservation|rupees?|discount|pay|payment)\b|₹/i;

/**
 * Best single answer for a question, used when the AI model isn't available:
 * the pricing section for price questions, otherwise the highest-scoring FAQ
 * answer or piece of site content.
 */
export function bestAnswer(question: string): Chunk | null {
  if (PRICE_WORDS.test(question)) {
    const pricing = getIndex().chunks.find((c) => c.section.startsWith("Pricing"));
    if (pricing) return pricing;
  }
  const [top] = rank(question);
  if (!top) return null;
  // A weak match is worse than pointing people to the team. FAQ answers are
  // written as answers, so they need less evidence than general page text.
  return top.score >= (top.c.kind === "faq" ? 2 : 8) ? top.c : null;
}

export function knowledgeStats() {
  const { chunks } = getIndex();
  return { chunks: chunks.length, faq: chunks.filter((c) => c.kind === "faq").length };
}
