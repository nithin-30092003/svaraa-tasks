// Scrapes svaraa.ai into data/svaraa-knowledge.md, the knowledge base for the
// "Ask Svaraa" chatbot (/api/chat).
//
// svaraa.ai is a single-page app: every URL serves the same near-empty HTML and
// the content is rendered by JavaScript. So instead of reading each page's HTML,
// we download the app's JavaScript (main bundle + public lazy pages), parse it
// with acorn, and pull out the human-readable text: JSX text, FAQ questions and
// answers, tables, and data lists (team, features, plans).
//
// Run: node scripts/scrape-svaraa.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";

const SITE = "https://www.svaraa.ai";
const OUT = fileURLToPath(new URL("../data/svaraa-knowledge.md", import.meta.url));
// Lazy-loaded pages that are public. Account, login, receipt and refund pages are skipped.
const PUBLIC_CHUNKS = /assets\/(CareersPage)-[\w-]+\.js/g;
const BLOCK_TAGS = new Set(["h1", "h2", "h3", "h4", "h5", "p", "li", "dt", "dd", "blockquote", "figcaption", "summary", "td", "th"]);
const SKIP_KEYS = new Set(["className", "class", "logo", "href", "src", "id", "icon", "width", "height", "to", "key", "type", "variant", "rel", "target", "ref", "style", "value"]);

async function get(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (svaraa-tasks knowledge scraper)" } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.text();
}

// The site fills prices in at runtime; drop the gaps they leave in FAQ text
// ("Reserve ... for by UPI" -> "Reserve ... by UPI"). Exact amounts are in the pricing section.
const fillBlanks = (s) => s.replace(/ for by /g, " by ").replace(/\(or US by card\)/g, "(or by card in US dollars)");
const clean = (s) => s.replace(/\s+/g, " ").replace(/\s+([.,!?;:])/g, "$1").trim();
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const looksLikeCode = (s) =>
  /[{}<>=]|=>|\bfunction\b|\bundefined\b|\bnull\b|https?:\/\/|\.(js|css|svg|png|webp)\b/.test(s) ||
  // Sentences whose numbers were filled in at runtime, e.g. "Reserving costs ( ) per pendant"
  /\(\s*\)|\bfor by\b|\bof or\b|\bget off\b/.test(s) ||
  s.split(/\s+/).filter((w) => /[-:/[\]]/.test(w) && /^[\w:/[\].#%()!-]+$/.test(w)).length / Math.max(1, words(s)) > 0.3;

// --- AST helpers --------------------------------------------------------------
const isJsxCall = (n) =>
  n?.type === "CallExpression" &&
  n.callee.type === "MemberExpression" &&
  ["jsx", "jsxs"].includes(n.callee.property?.name) &&
  n.arguments[1]?.type === "ObjectExpression";

const propOf = (obj, name) =>
  obj.properties.find((p) => p.type === "Property" && (p.key.name === name || p.key.value === name))?.value;

/** Flatten a JSX subtree (or literal / array) to plain text. Variables become nothing. */
// Contact details the site keeps in constants and wraps in link helpers, e.g.
// ["Email ", mailLink("hello@svaraa.ai"), " or write to ", mailLink(SUPPORT)].
// Only email addresses and phone numbers are resolved: minified names repeat
// across scopes, and those values are unambiguous.
const contactConsts = new Map();
const isContact = (v) => typeof v === "string" && /^([\w.+-]+@[\w-]+\.[\w.]+|\+?\d[\d\s-]{8,})$/.test(v.trim());

function textOf(n) {
  if (!n) return "";
  if (n.type === "Literal" && typeof n.value === "string") return n.value;
  if (n.type === "Identifier") return contactConsts.get(n.name) ?? "";
  if (n.type === "MemberExpression" && n.object.type === "Identifier" && n.property.type === "Identifier") {
    return contactConsts.get(`${n.object.name}.${n.property.name}`) ?? ""; // e.g. site.supportEmail
  }
  if (n.type === "CallExpression" && !isJsxCall(n) && n.arguments.length === 1) {
    const arg = textOf(n.arguments[0]);
    return isContact(arg) ? arg : "";
  }
  if (n.type === "TemplateLiteral") return n.quasis.map((q) => q.value.cooked ?? "").join(" ");
  if (n.type === "ArrayExpression") return n.elements.map(textOf).join("");
  if (n.type === "ConditionalExpression") return textOf(n.consequent);
  if (n.type === "LogicalExpression") return textOf(n.right);
  if (isJsxCall(n)) {
    const props = n.arguments[1];
    const rows = propOf(props, "rows");
    if (rows?.type === "ArrayExpression") return tableText(propOf(props, "head"), rows);
    const tag = n.arguments[0]?.type === "Literal" ? n.arguments[0].value : null;
    const inner = textOf(propOf(props, "children"));
    return tag && BLOCK_TAGS.has(tag) ? ` ${inner} ` : inner;
  }
  return "";
}

function tableText(head, rows) {
  const cells = (a) => (a?.type === "ArrayExpression" ? a.elements.map((e) => clean(textOf(e))) : []);
  const h = cells(head);
  return (
    " " +
    rows.elements
      .map((r) => cells(r))
      .map((r) => (h.length === r.length ? r.map((c, i) => `${h[i]}: ${c}`).join("; ") : r.join(" — ")))
      .join(". ") +
    ". "
  );
}

function walk(node, visit, parent = null) {
  if (!node || typeof node.type !== "string") return;
  if (visit(node, parent) === false) return;
  for (const key of Object.keys(node)) {
    if (key === "start" || key === "end") continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === "string" && walk(c, visit, node));
    else if (v && typeof v.type === "string") walk(v, visit, node);
  }
}

// --- Extraction ---------------------------------------------------------------
function extract(code) {
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "module" });
  walk(ast, (n) => {
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && isContact(n.init?.value)) {
      contactConsts.set(n.id.name, n.init.value.trim());
    }
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init?.type === "ObjectExpression") {
      for (const p of n.init.properties) {
        if (p.type === "Property" && p.key.type === "Identifier" && isContact(p.value?.value)) {
          contactConsts.set(`${n.id.name}.${p.key.name}`, p.value.value.trim());
        }
      }
    }
  });
  const faq = []; // { section, q, a }
  const blocks = []; // { pos, text }
  const items = []; // { pos, text }

  // The app's own code starts around the first literal that mentions Svaraa;
  // anything before that is React and other libraries.
  let appStart = Infinity;
  walk(ast, (n) => {
    if (n.type === "Literal" && typeof n.value === "string" && /svaraa/i.test(n.value)) appStart = Math.min(appStart, n.start);
  });

  walk(ast, (n) => {
    if (n.start < appStart) return;

    // FAQ sections: { title, items: [{ q, a }] }
    if (n.type === "ObjectExpression" && propOf(n, "items")?.type === "ArrayExpression" && propOf(n, "title")) {
      const section = clean(textOf(propOf(n, "title")));
      for (const item of propOf(n, "items").elements) {
        if (item?.type !== "ObjectExpression" || !propOf(item, "q")) continue;
        faq.push({ section, q: clean(textOf(propOf(item, "q"))), a: fillBlanks(clean(textOf(propOf(item, "a")))) });
      }
      return false;
    }

    // Block-level JSX text (headings, paragraphs, list items, table cells)
    if (isJsxCall(n) && n.arguments[0]?.type === "Literal" && BLOCK_TAGS.has(n.arguments[0].value)) {
      const text = clean(textOf(n));
      if (words(text) >= 2 && !looksLikeCode(text)) blocks.push({ pos: n.start, text });
      return false;
    }

    // Data lists: objects with 2+ readable string fields (team, features, plans, steps)
    if (n.type === "ObjectExpression" && !isJsxCall(n)) {
      const parts = n.properties
        .filter((p) => p.type === "Property" && !SKIP_KEYS.has(p.key.name ?? p.key.value))
        .map((p) => clean(textOf(p.value)))
        .filter((t) => t && !looksLikeCode(t));
      if (parts.length >= 2 && parts.some((t) => words(t) >= 3)) items.push({ pos: n.start, text: parts.join(" — ") });
    }

    // Tables rendered from rows: [["a", "b"], ...]
    if (isJsxCall(n) && propOf(n.arguments[1], "rows")?.type === "ArrayExpression") {
      blocks.push({ pos: n.start, text: clean(textOf(n)) });
      return false;
    }

    // Long standalone sentences (e.g. constants used in several places)
    if (n.type === "Literal" && typeof n.value === "string" && words(n.value) >= 6 && !looksLikeCode(n.value)) {
      items.push({ pos: n.start, text: clean(n.value) });
    }
  });

  return { faq, blocks, items };
}

// --- Prices -------------------------------------------------------------------
// The site computes prices from constants (e.g. list price, early-access discount,
// reservation fee), so they never appear as text. Find the price table
// { usd: { list, preorder, ... }, inr: { ... } } and evaluate it.
function extractPricing(code) {
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "module" });
  const consts = new Map();
  walk(ast, (n) => {
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init) consts.set(n.id.name, n.init);
  });

  const evalNum = (n, scope = {}) => {
    if (n.type === "Literal" && typeof n.value === "number") return n.value;
    if (n.type === "Identifier") {
      if (n.name in scope) return scope[n.name];
      const init = consts.get(n.name);
      if (!init) throw new Error(`unknown ${n.name}`);
      return evalNum(init);
    }
    if (n.type === "BinaryExpression") {
      const [a, b] = [evalNum(n.left, scope), evalNum(n.right, scope)];
      return { "+": a + b, "-": a - b, "*": a * b, "/": a / b }[n.operator];
    }
    if (n.type === "CallExpression") {
      const arg = evalNum(n.arguments[0], scope);
      if (n.callee.type === "MemberExpression" && n.callee.object.name === "Math") return Math[n.callee.property.name](arg);
      const fn = n.callee.type === "Identifier" && consts.get(n.callee.name);
      if (fn?.type === "ArrowFunctionExpression" && fn.expression && fn.params.length === 1) {
        return evalNum(fn.body, { ...scope, [fn.params[0].name]: arg });
      }
    }
    throw new Error(`can't evaluate ${n.type}`);
  };
  const evalObj = (obj) =>
    Object.fromEntries(obj.properties.map((p) => [p.key.name ?? p.key.value, evalNum(p.value)]));

  let prices = null;
  let limits = null;
  walk(ast, (n) => {
    if (n.type === "ObjectExpression") {
      const usd = propOf(n, "usd");
      const inr = propOf(n, "inr");
      if (usd?.type === "ObjectExpression" && inr?.type === "ObjectExpression" && propOf(usd, "list")) {
        try {
          prices = { usd: evalObj(usd), inr: evalObj(inr) };
        } catch {
          /* leave null */
        }
      }
    }
    // business ? { min, max } : { min, max }
    if (
      n.type === "ConditionalExpression" &&
      n.test.type === "BinaryExpression" &&
      n.test.right.value === "business" &&
      n.consequent.type === "ObjectExpression" &&
      propOf(n.consequent, "min")
    ) {
      try {
        limits = { business: evalObj(n.consequent), individual: evalObj(n.alternate) };
      } catch {
        /* leave null */
      }
    }
  });
  return { prices, limits };
}

function pricingMarkdown({ prices, limits }) {
  if (!prices) return "";
  const { usd, inr } = prices;
  const both = (k) => `₹${inr[k].toLocaleString("en-IN")} (US$${usd[k]})`;
  const off = Math.round((1 - usd.preorder / usd.list) * 100);
  let md = `## Pricing and reservations\n\n`;
  md += `- Usual price: ${both("list")} per Svaraa Fold pendant.\n`;
  md += `- Founding price with early access: ${both("preorder")} per pendant, ${off}% off the usual price.\n`;
  md += `- To reserve, pay a reservation fee of ${both("reservation")} per pendant today, by UPI, card or net banking (or by card in US dollars). The balance of ${both("balance")} per pendant is paid at delivery. Fully refundable if Svaraa can't fulfil your order.\n`;
  md += `- The reservation isn't the price of the pendant: when early access opens you see the final price, plans and features, and decide whether to buy.\n`;
  if (limits) {
    md += `- Individuals can reserve ${limits.individual.min}–${limits.individual.max} pendants.\n`;
    md += `- Enterprise & business (care homes, clinics, organisations): ${limits.business.min}–${limits.business.max} pendants. ${both("hold")} holds your organisation's place in the limited first edition, plus a booking amount of ${both("booking")} per pendant. Volume pricing is available: write to hello@svaraa.ai.\n`;
  }
  return md + "\n";
}

// --- Main -----------------------------------------------------------------------
const sitemap = await get(`${SITE}/sitemap.xml`);
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const html = await get(`${SITE}/`);
const mainSrc = html.match(/src="(\/assets\/index-[\w-]+\.js)"/)?.[1];
if (!mainSrc) throw new Error("Couldn't find the main bundle in svaraa.ai's HTML");
const main = await get(SITE + mainSrc);
const chunkPaths = [...new Set([...main.matchAll(PUBLIC_CHUNKS)].map((m) => m[0]))];
const chunks = await Promise.all(chunkPaths.map((p) => get(`${SITE}/${p}`)));

const all = { faq: [], blocks: [], items: [] };
for (const code of [main, ...chunks]) {
  const r = extract(code);
  all.faq.push(...r.faq);
  all.blocks.push(...r.blocks);
  all.items.push(...r.items);
}

// De-duplicate, keeping first occurrence; drop text already covered by the FAQ
const seen = new Set(all.faq.flatMap((f) => [f.q, f.a]));
const uniq = (list) =>
  list.filter(({ text }) => {
    if (seen.has(text)) return false;
    seen.add(text);
    return true;
  });
const blocks = uniq(all.blocks.sort((a, b) => a.pos - b.pos));
const items = uniq(all.items.sort((a, b) => a.pos - b.pos));

const sections = new Map();
for (const f of all.faq) {
  if (!sections.has(f.section)) sections.set(f.section, []);
  sections.get(f.section).push(f);
}

const today = new Date().toISOString().slice(0, 10);
let md = `# Svaraa knowledge base\n\n`;
md += `Scraped from ${SITE} on ${today} by scripts/scrape-svaraa.mjs. Do not edit by hand: re-run the script.\n\n`;
md += `Pages: ${pages.join(", ")}\n\n`;
md += `## Contact\n\nEmail hello@svaraa.ai (support: support@svaraa.ai). Phone ${main.match(/"(\+91 \d{10})"/)?.[1] ?? "see the Contact page"}. Address: Svaraa, Kellan Heights, Karthik Nagar, Outer Ring Road, Marathahalli, Bengaluru 560037, Karnataka. Contact page: ${SITE}/contact\n\n`;
const pricing = extractPricing(main);
md += pricingMarkdown(pricing);
for (const [section, list] of sections) {
  md += `## FAQ: ${section}\n\n`;
  for (const f of list) md += `**Q: ${f.q}**\nA: ${f.a}\n\n`;
}
md += `## Website content\n\n${blocks.map((b) => `- ${b.text}`).join("\n")}\n\n`;
md += `## Details and lists\n\n${items.map((i) => `- ${i.text}`).join("\n")}\n`;

writeFileSync(OUT, md);
console.log(
  `Wrote ${OUT}\n  ${all.faq.length} FAQ answers in ${sections.size} sections, ${blocks.length} content blocks, ${items.length} details, ${md.length.toLocaleString()} characters\n  Pricing: ${pricing.prices ? "found" : "NOT found"}`,
);
