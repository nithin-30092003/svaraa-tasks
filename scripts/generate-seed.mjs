// Generates data/seed.json for the mock CRM (#13).
//
// Keeps the hand-written example leads L001-L005 (and their activities) and adds
// generated leads L006-L040 with realistic cross-channel journeys. Deterministic:
// running it again produces the same file. Scores come from lib/scoring.ts.
//
// Run: node --experimental-strip-types scripts/generate-seed.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { scoreLead } from "../lib/scoring.ts";

const SEED_PATH = fileURLToPath(new URL("../data/seed.json", import.meta.url));
const NOW = new Date("2026-12-16T11:00:00+05:30");
const HOUR = 3600_000;
const DAY = 24 * HOUR;

// --- Deterministic random ----------------------------------------------------
let state = 20261216;
function rand() {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (min, max) => min + rand() * (max - min);
const int = (min, max) => Math.floor(between(min, max + 1));
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function weighted(entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [value, w] of entries) if ((r -= w) <= 0) return value;
  return entries[entries.length - 1][0];
}

/** ISO 8601 in IST, e.g. 2026-12-01T09:12:00+05:30 */
function ist(date) {
  const d = new Date(date.getTime() + 5.5 * HOUR);
  return d.toISOString().slice(0, 16) + ":00+05:30";
}
const istHour = (date) => ((date.getUTCHours() * 60 + date.getUTCMinutes() + 330) / 60) % 24;
/** Move a time forward (never back) into [start, end) IST, e.g. working hours for human calls. */
function within(date, start, end) {
  if (istHour(date) >= start && istHour(date) < end) return date;
  let t = date.getTime();
  while (!(istHour(new Date(t)) >= start && istHour(new Date(t)) < end)) t += 15 * 60_000;
  return new Date(t + int(0, 120) * 60_000);
}
const workingHours = (date) => within(date, 9.5, 19);

// --- Reference data -----------------------------------------------------------
const CITIES = [
  ["Bengaluru", "Kannada"], ["Mysuru", "Kannada"], ["Chennai", "Tamil"], ["Coimbatore", "Tamil"],
  ["Hyderabad", "Telugu"], ["Mumbai", "Marathi"], ["Pune", "Marathi"], ["Delhi", "Hindi"],
  ["Gurugram", "Hindi"], ["Noida", "Hindi"], ["Kolkata", "Bengali"], ["Kochi", "Malayalam"],
  ["Ahmedabad", "Gujarati"], ["Jaipur", "Hindi"], ["Lucknow", "Hindi"],
];
const FIRST = [
  "Aditya", "Neha", "Karthik", "Divya", "Rahul", "Sneha", "Suresh", "Pooja", "Arvind", "Lakshmi",
  "Manish", "Shalini", "Ganesh", "Ritu", "Harish", "Kavitha", "Nikhil", "Anjali", "Prakash", "Swati",
  "Deepak", "Revathi", "Sanjay", "Isha", "Mohan", "Farah", "Varun", "Nandini", "Imran", "Gayatri",
];
const LAST = [
  "Sharma", "Reddy", "Menon", "Kulkarni", "Banerjee", "Patel", "Krishnan", "Gupta", "Joshi", "Pillai",
  "Desai", "Mukherjee", "Agarwal", "Naidu", "Hegde", "Khan", "Bhat", "Chopra", "Srinivasan", "Verma",
];
const ORGS = ["Ashraya Senior Living", "Golden Years Care Home", "Sukoon Assisted Living", "CareFirst Clinic", "Anandam Elder Care", "Nalam Senior Homes"];
let orgCount = 0;
const RELATIONS = ["son", "daughter", "daughter-in-law", "son-in-law", "nephew", "granddaughter", "grandson"];
const RELATION_NOUN = {
  son: "father", daughter: "mother", "daughter-in-law": "mother-in-law", "son-in-law": "father-in-law",
  nephew: "uncle", granddaughter: "grandmother", grandson: "grandfather",
};
const AGES = ["60-69", "70-79", "70-79", "80-89", "80-89", "90+"];
const AGE_EXAMPLE = { "60-69": 66, "70-79": 74, "80-89": 83, "90+": 91 };
const OWNERS = ["Priya", "Arjun", "Kavya", "Rohan"];
const PLANS = [["Solo plan", 9999], ["Family plan", 14999], ["Family plan", 14999]];
const PROVIDERS = [["chatgpt", 40], ["gemini", 20], ["perplexity", 15], ["claude", 15], ["grok", 10]];
const PROVIDER_LABEL = { chatgpt: "ChatGPT", claude: "Claude", gemini: "Gemini", grok: "Grok", perplexity: "Perplexity" };
const PROVIDER_DOMAIN = { chatgpt: "chatgpt.com", claude: "claude.ai", gemini: "gemini.google.com", grok: "grok.com", perplexity: "perplexity.ai" };
const PAGES = ["/", "/", "/pricing", "/why-svaraa", "/early-access", "/faqs", "/svaraa-fold"];
const LOST_REASONS = [
  "Price too high",
  "Parent not comfortable wearing a device",
  "Bought a smartwatch instead",
  "Not the right time, revisit in 3 months",
  "No response after 3 follow-ups",
];
const EVENTS = ["Senior wellness camp, Whitefield", "RWA health day, Indiranagar", "Retirement community visit, Koramangala"];

// 35 generated leads: stage and source mixes chosen so every filter and chart has data.
const STAGE_MIX = [
  ...Array(7).fill("new"), ...Array(7).fill("contacted"), ...Array(6).fill("qualified"),
  ...Array(5).fill("demo_trial"), ...Array(4).fill("early_access_order"), ...Array(3).fill("won"),
  ...Array(3).fill("lost"),
];
const SOURCE_MIX = [
  ...Array(4).fill("website_form"), ...Array(5).fill("early_access"), ...Array(3).fill("ask_ai"),
  ...Array(2).fill("app_signup"), ...Array(4).fill("whatsapp"), ...Array(3).fill("call"),
  ...Array(5).fill("meta_ads"), ...Array(3).fill("google_ads"), "email", ...Array(2).fill("referral"),
  ...Array(3).fill("event"),
];
const AGE_DAYS = {
  new: [0.1, 3], contacted: [2, 8], qualified: [4, 14], demo_trial: [7, 20],
  early_access_order: [10, 24], won: [12, 30], lost: [6, 25],
};
const NEXT_TASK = {
  new: "First call", contacted: "Confirm wearer details", qualified: "Book a demo",
  demo_trial: "Collect trial feedback", early_access_order: "Confirm payment and delivery date",
};
const STAGE_ORDER = ["new", "contacted", "qualified", "demo_trial", "early_access_order", "won"];

// --- Build -----------------------------------------------------------------
const seed = JSON.parse(readFileSync(SEED_PATH, "utf8"));
const heroLeads = seed.leads.filter((l) => Number(l.id.slice(1)) <= 5);
const heroIds = new Set(heroLeads.map((l) => l.id));
const heroActivities = seed.activities.filter((a) => heroIds.has(a.leadId));
// The hand-written Ask AI clicks from the original stub (kept as-is on every run)
const heroClicks = [
  { provider: "chatgpt", page: "/", timestamp: "2026-12-09T10:58:00+05:30" },
  { provider: "perplexity", page: "/", timestamp: "2026-12-01T09:20:00+05:30" },
  { provider: "claude", page: "/pricing", timestamp: "2026-12-11T13:10:00+05:30" },
  { provider: "gemini", page: "/", timestamp: "2026-12-12T08:45:00+05:30" },
  { provider: "chatgpt", page: "/", timestamp: "2026-12-14T21:00:00+05:30" },
];

const leads = [...heroLeads];
const activities = [...heroActivities];
const askAiClicks = [...heroClicks];
let activityNo = Math.max(...heroActivities.map((a) => Number(a.id.slice(1))));
const usedPhones = new Set(heroLeads.map((l) => l.phone));
const usedNames = new Set();

function nextActivityId() {
  activityNo += 1;
  return `A${String(activityNo).padStart(3, "0")}`;
}
function uniquePhone() {
  let phone;
  do phone = `+91${pick(["9", "8", "7"])}${String(int(100000000, 999999999))}`;
  while (usedPhones.has(phone));
  usedPhones.add(phone);
  return phone;
}
function uniquePerson() {
  let name;
  do name = `${pick(FIRST)} ${pick(LAST)}`;
  while (usedNames.has(name));
  usedNames.add(name);
  return name;
}

const stages = shuffle(STAGE_MIX);
const sources = shuffle(SOURCE_MIX);

for (let i = 0; i < 35; i++) {
  const id = `L${String(i + 6).padStart(3, "0")}`;
  const stage = stages[i];
  const source = sources[i];
  const [city, cityLanguage] = pick(CITIES);

  const buyerType =
    source === "referral" && i % 2 === 0
      ? "care_partner"
      : weighted([["family_member", 65], ["older_adult", 28], ["care_partner", 7]]);
  const isOrg = buyerType === "care_partner";
  const name = isOrg ? ORGS[orgCount++ % ORGS.length] : uniquePerson();
  const first = name.split(" ")[0];
  const relationship = isOrg ? pick(["care home", "clinic", "assisted living"]) : buyerType === "older_adult" ? "self" : pick(RELATIONS);
  const wearerAge = pick(AGES);
  const wearerCity = buyerType === "family_member" && rand() < 0.5 ? pick(CITIES)[0] : city;
  const language = rand() < 0.45 ? "English" : cityLanguage;
  const [planName, planPrice] = isOrg ? ["Partner plan", 0] : pick(PLANS);

  const ageRange = AGE_DAYS[stage];
  // Leads arrive between 7 am and 11 pm; offline events and IVR during the day
  const daytimeOnly = source === "event" || source === "referral";
  let created = new Date(NOW.getTime() - between(ageRange[0], ageRange[1]) * DAY);
  created = daytimeOnly ? within(created, 10, 17) : within(created, 7, 23);
  if (created > NOW) created = new Date(NOW.getTime() - 2 * HOUR);
  const owner = stage === "new" && rand() < 0.6 ? "Unassigned" : pick(OWNERS);

  // Attribution per source
  let subSource, campaign, utm, landingPage = "/";
  let provider;
  switch (source) {
    case "website_form":
      subSource = pick(["Contact Us", "Pricing enquiry"]);
      landingPage = subSource === "Contact Us" ? "/" : "/pricing";
      if (rand() < 0.5) utm = { source: "google", medium: "organic" };
      break;
    case "early_access":
      subSource = "Early access page";
      landingPage = "/early-access";
      if (rand() < 0.5) utm = { source: "instagram", medium: "social", campaign: "early-access-launch" };
      break;
    case "ask_ai":
      provider = weighted(PROVIDERS);
      subSource = PROVIDER_LABEL[provider];
      utm = { source: PROVIDER_DOMAIN[provider], medium: "referral" };
      landingPage = pick(["/", "/pricing", "/why-svaraa"]);
      break;
    case "app_signup":
      subSource = "My profile";
      landingPage = "/profile";
      break;
    case "whatsapp":
      subSource = pick(["Click-to-WhatsApp ad", "Website WhatsApp button"]);
      if (subSource === "Click-to-WhatsApp ad") {
        campaign = "winter-care-2026";
        utm = { source: "facebook", medium: "paid_social", campaign };
      }
      break;
    case "call":
      subSource = pick(["IVR", "Missed call number"]);
      break;
    case "meta_ads":
      subSource = pick(["Instagram", "Facebook"]);
      campaign = pick(["diwali-parents-2026", "winter-care-2026"]);
      utm = { source: subSource.toLowerCase(), medium: "paid_social", campaign };
      landingPage = "/early-access";
      break;
    case "google_ads":
      campaign = pick(["elder-safety-search", "fall-detection-search"]);
      utm = { source: "google", medium: "cpc", campaign, term: pick(["fall detection for parents", "elderly safety device", "sos watch for seniors"]) };
      break;
    case "email":
      subSource = "Newsletter";
      campaign = "dec-newsletter";
      utm = { source: "newsletter", medium: "email", campaign };
      break;
    case "referral":
      subSource = isOrg ? "Clinic partner" : "Customer referral";
      break;
    case "event":
      subSource = pick(EVENTS);
      break;
  }

  const lead = {
    id, name, phone: uniquePhone(),
    ...(rand() < 0.8 || isOrg
      ? { email: isOrg ? `admin@${name.toLowerCase().replace(/[^a-z]+/g, "")}.example.com` : `${name.toLowerCase().replace(" ", ".")}@example.com` }
      : {}),
    city, preferredLanguage: language, buyerType, relationshipToWearer: relationship,
    wearerAgeRange: wearerAge, wearerCity,
    productInterest: isOrg ? "Svaraa Fold (bulk)" : "Svaraa Fold",
    planInterest: planName,
    source,
    ...(subSource ? { subSource } : {}),
    ...(campaign ? { campaign } : {}),
    ...(utm ? { utm } : {}),
    landingPage,
    firstTouchSource: source,
    lastTouchSource: source,
    stage,
    owner,
    leadScore: 0,
    consent: {
      whatsapp: source === "whatsapp" || rand() < 0.8,
      call: source === "call" || rand() < 0.85,
      email: Boolean(rand() < 0.6),
    },
    createdAt: "",
    updatedAt: "",
    lastActivityAt: "",
  };
  if (stage === "lost") lead.lostReason = pick(LOST_REASONS);

  // --- Journey ---
  const steps = [];
  const add = (type, channel, direction, handledBy, payload) =>
    steps.push({ type, channel, direction, handledBy, payload });
  const wearerPhrase = isOrg
    ? "For residents at our home"
    : buyerType === "older_adult"
      ? "For myself"
      : `For my ${RELATION_NOUN[relationship]} in ${wearerCity}, ${AGE_EXAMPLE[wearerAge]}`;

  // Some leads researched with Ask AI before converting through another channel
  const digital = ["website_form", "early_access", "app_signup", "meta_ads", "google_ads", "whatsapp"];
  const priorAskAi = digital.includes(source) && rand() < 0.2 ? weighted(PROVIDERS) : null;

  // First touch (creates the lead)
  switch (source) {
    case "website_form":
      add("form", "website", "in", "system", { summary: `${subSource} form submitted` });
      break;
    case "early_access":
      add("early_access", "website", "in", "system", { summary: "Joined the early-access list" });
      break;
    case "ask_ai":
      add("form", "website", "in", "system", { summary: `Contact form submitted after asking ${PROVIDER_LABEL[provider]} about Svaraa` });
      break;
    case "app_signup":
      add("form", "app", "in", "system", { summary: "Created a My profile account, no device yet" });
      break;
    case "whatsapp":
      add("whatsapp", "whatsapp", "in", "bot", {
        summary: "Inbound WhatsApp, answered by the Svaraa bot",
        transcript: [
          { from: "lead", text: "Hi, I saw Svaraa online. How does it work?" },
          { from: "bot", text: "Hi! Svaraa is a voice-first wearable that reminds, listens and alerts family if something is wrong. Who would it be for?" },
          { from: "lead", text: wearerPhrase },
          { from: "bot", text: `Thanks! Svaraa speaks ${language}. Can our team call you to explain?` },
          { from: "lead", text: "Yes, after 6 pm" },
        ],
      });
      break;
    case "call":
      add("call", "phone", "in", "bot", {
        summary: "Inbound call, IVR bot captured details and booked a callback",
        durationSec: int(90, 240),
        outcome: "details captured",
        transcript: [
          { from: "bot", text: "Welcome to Svaraa. Who are you calling about?" },
          { from: "lead", text: wearerPhrase },
          { from: "bot", text: "Thank you. A member of our team will call you back today." },
        ],
      });
      break;
    case "meta_ads":
      add("form", "meta", "in", "system", { summary: `${subSource} lead ad form submitted` });
      break;
    case "google_ads":
      add("form", "google", "in", "system", { summary: "Google Ads lead form submitted" });
      break;
    case "email":
      add("email", "email", "in", "human", { summary: "Replied to the December newsletter asking about pricing" });
      break;
    case "referral":
      add("form", "partner", "in", "system", { summary: isOrg ? "Referred by a clinic partner" : "Referred by an existing customer" });
      break;
    case "event":
      add("form", "offline", "in", "system", { summary: `Signed up at ${subSource} (CSV import)` });
      break;
  }

  // Automated WhatsApp welcome for digital leads with consent
  const welcomed = lead.consent.whatsapp && !["whatsapp", "call", "event"].includes(source);
  if (welcomed) {
    add("whatsapp", "whatsapp", "out", "bot", {
      summary: "Welcome bot conversation",
      transcript: [
        { from: "bot", text: `Hi ${first}! Thanks for your interest in Svaraa. Who would the Svaraa be for?` },
        { from: "lead", text: wearerPhrase },
        { from: "bot", text: "Thanks! Would you like a call from our team to explain how it works?" },
        { from: "lead", text: pick(["Yes please", "Yes, evenings are best", "Sure, tomorrow morning"]) },
      ],
    });
  }

  const reached = stage === "lost" ? STAGE_ORDER[int(1, 3)] : stage;
  const reachedIdx = STAGE_ORDER.indexOf(reached);
  const stageChange = (from, to) => add("stage_change", "crm", "out", "human", { fromStage: from, toStage: to });

  if (reachedIdx >= 1) {
    if (rand() < 0.3) add("call", "phone", "out", "human", { summary: "First call attempt", durationSec: 0, outcome: "no answer" });
    add("call", "phone", "out", "human", {
      summary: `Intro call with ${first}: explained voice reminders and fall alerts`,
      durationSec: int(240, 600), outcome: "connected", recordingUrl: "#",
    });
    stageChange("new", "contacted");
  }
  if (reachedIdx >= 2) {
    add("call", "phone", "out", "human", {
      summary: isOrg
        ? `Discovery call: ${int(8, 40)} residents, interested in a pilot`
        : `Qualifying call: wearer is ${AGE_EXAMPLE[wearerAge]}, lives ${pick(["alone", "with family", "with a caregiver"])} in ${wearerCity}`,
      durationSec: int(300, 900), outcome: "connected", recordingUrl: "#",
    });
    if (lead.consent.email && rand() < 0.6) add("email", "email", "out", "human", { summary: "Sent brochure and pricing" });
    stageChange("contacted", "qualified");
  }
  if (reachedIdx >= 3) {
    add("demo", isOrg ? "onsite" : "video", "out", "human", {
      summary: isOrg ? `On-site demo, ${int(3, 6)}-unit trial started` : `Video demo with ${first} and family`,
      outcome: isOrg ? "trial" : "done",
    });
    stageChange("qualified", "demo_trial");
  }
  if (reachedIdx >= 4) {
    add("order", "website", "in", "system", {
      summary: isOrg ? "Signed partner agreement, invoice pending" : `Placed order for Svaraa Fold, ${planName}, payment pending`,
      ...(planPrice ? { amount: planPrice } : {}),
    });
    stageChange("demo_trial", "early_access_order");
  }
  if (reachedIdx >= 5) {
    const amount = isOrg ? 49995 : planPrice;
    add("order", "website", "in", "system", { summary: `Payment captured, ${isOrg ? "5-unit partner order" : planName}`, amount });
    stageChange("early_access_order", "won");
  }
  if (stage === "lost") {
    add("call", "phone", "out", "human", {
      summary: `Follow-up call: ${lead.lostReason.toLowerCase()}`,
      durationSec: lead.lostReason.startsWith("No response") ? 0 : int(120, 400),
      outcome: lead.lostReason.startsWith("No response") ? "no answer" : "not interested",
    });
    stageChange(reached, "lost");
  }
  if (rand() < 0.25) add("note", "crm", "out", "human", { summary: pick(["Prefers calls after 6 pm", "Wearer has hearing aid, speak slowly", "Wants to compare with a smartwatch", "Decision with sibling abroad"]) });

  // Timestamps: first touch at `created`, the rest spread up to (almost) now
  const span = Math.min(NOW.getTime() - created.getTime() - HOUR, (steps.length - 1) * 2.5 * DAY);
  let t = created.getTime();
  const stamped = steps.map((step, idx) => {
    if (idx > 0) {
      const remaining = steps.length - idx;
      const gap = step.type === "stage_change" ? between(5, 30) * 60_000 : between(0.4, 1.6) * (span / Math.max(1, steps.length - 1));
      t = Math.min(t + gap, NOW.getTime() - remaining * 10 * 60_000);
    }
    let when = new Date(t);
    if (step.handledBy === "human" && step.type !== "stage_change") {
      const moved = workingHours(when);
      const remaining = steps.length - idx;
      const latest = NOW.getTime() - remaining * 10 * 60_000;
      // Fall back to this morning (NOW is 11:00 IST) if working hours would land in the future
      t = moved.getTime() < latest ? moved.getTime() : Math.max(t, NOW.getTime() - remaining * 15 * 60_000);
      when = new Date(t);
    }
    return { id: nextActivityId(), leadId: id, ...step, timestamp: ist(when) };
  });

  // Ask AI clicks before the first touch
  const clickProvider = source === "ask_ai" ? provider : priorAskAi;
  if (clickProvider) {
    const clickAt = new Date(created.getTime() - between(5, 40) * 60_000);
    stamped.unshift({
      id: nextActivityId(), leadId: id, type: "ask_ai_click", channel: "website", direction: "in", handledBy: "system",
      payload: { summary: `Asked ${PROVIDER_LABEL[clickProvider]} about Svaraa from the footer`, provider: clickProvider },
      timestamp: ist(clickAt),
    });
    askAiClicks.push({ provider: clickProvider, page: landingPage, ...(utm ? { utm } : {}), timestamp: ist(clickAt) });
    if (priorAskAi) lead.firstTouchSource = "ask_ai";
  }

  const last = stamped[stamped.length - 1];
  const lastTouch = [...stamped].reverse().find((a) => !["stage_change", "note"].includes(a.type));
  const TOUCH_SOURCE = { whatsapp: "whatsapp", call: "call", email: "email", ask_ai_click: "ask_ai", early_access: "early_access" };
  lead.lastTouchSource = TOUCH_SOURCE[lastTouch.type] ?? source;
  lead.createdAt = ist(created);
  lead.updatedAt = last.timestamp;
  lead.lastActivityAt = last.timestamp;
  if (stage !== "won" && stage !== "lost") {
    const follow = new Date(NOW.getTime() + int(0, 4) * DAY);
    lead.nextFollowUp = { date: ist(follow).slice(0, 10), task: NEXT_TASK[stage] };
  }

  leads.push(lead);
  activities.push(...stamped);
}

// Anonymous Ask AI clicks from visitors who never converted
for (let i = 0; i < 40; i++) {
  const when = new Date(NOW.getTime() - between(0.05, 30) * DAY);
  askAiClicks.push({ provider: weighted(PROVIDERS), page: pick(PAGES), timestamp: ist(when) });
}

// Score every lead with the same rules the webhooks use
for (const lead of leads) lead.leadScore = scoreLead(lead, activities, NOW);

activities.sort((a, b) => a.leadId.localeCompare(b.leadId) || a.timestamp.localeCompare(b.timestamp));
askAiClicks.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

const out = {
  _note: "Generated by scripts/generate-seed.mjs (#13). L001-L005 are hand-written examples; edit those in place, then re-run the script.",
  leads,
  activities,
  askAiClicks,
};
writeFileSync(SEED_PATH, JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${leads.length} leads, ${activities.length} activities, ${askAiClicks.length} Ask AI clicks`);
