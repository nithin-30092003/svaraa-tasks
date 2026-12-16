# Svaraa take-home: Ask AI footer, chatbot + mock CRM

One Next.js app covers both tasks.

| | What it is | Where |
|---|---|---|
| **Task 1: Ask AI about Svaraa** | The site footer from the reference design. Its "Ask AI about Svaraa" row opens ChatGPT, Claude, Gemini, Grok or Perplexity in a new tab with a question about Svaraa already filled in, and records every click. An **Ask Svaraa** chatbot on the same page answers questions using only the content of svaraa.ai. | http://localhost:3000 |
| **Task 2: Mock CRM** | What we track for each lead and why, every data source and how it connects (webhook / API / import), with working mock webhooks that create or update leads live. | http://localhost:3000/crm |

## Run it

```bash
npm install
cp .env.example .env.local   # then add GEMINI_API_KEY (optional, see below)
npm run dev
```

| Page | What to look at |
|---|---|
| `/` | Footer: Explore, Resources, **Ask AI about Svaraa**, social links, Legal. **Ask Svaraa** chat button, bottom right |
| `/crm` | 40 leads, table or pipeline board, filters (source, stage, buyer type, owner, date), search by name or phone |
| `/crm/leads/L001` | One lead's full journey: ad form → Ask AI → early access → WhatsApp bot → call → demo → order |
| `/crm/dashboard` | Leads by source, funnel, conversion, response time, Ask AI clicks by assistant |
| `/crm/sources` | Every data source, how it connects and why, with **Send test event** buttons |

CRM data is held in memory: it starts from `data/seed.json` and resets when the server restarts.

---

## Task 1: Ask AI about Svaraa

- **The links.** Each icon opens the assistant with this prompt already filled in: *"Tell me about Svaraa (svaraa.ai), the AI-powered voice-first wearable for older adults and their families. What does it do, how does it work, what does it cost, and how does it compare to alternatives?"* The prompt and the providers are set in [`data/ask-ai.ts`](data/ask-ai.ts).
- **Gemini.** It has no reliable way to prefill a question from a link, so clicking it copies the prompt and opens Gemini.
- **Click tracking.** Every click is sent to `POST /api/track` with the assistant, the page and the campaign tags. This is the "Ask AI" source in the CRM, so marketing can see how many people research Svaraa through AI assistants.

### Ask Svaraa chatbot

A chat window (the **Ask Svaraa** button, or "Or ask our assistant" under the footer icons) that answers questions from the content of svaraa.ai.

- **Scraping.** svaraa.ai is a single-page app: its text lives in the JavaScript bundle, not the HTML. [`scripts/scrape-svaraa.mjs`](scripts/scrape-svaraa.mjs) downloads the bundle, parses it, and writes every FAQ answer, page section, team and careers entry, the legal pages, contact details and the current pricing to [`data/svaraa-knowledge.md`](data/svaraa-knowledge.md). Prices are computed in the site's code, so the script works them out from the same constants. Re-run it when the site changes:

  ```bash
  node scripts/scrape-svaraa.mjs
  ```

- **Answering.** `POST /api/chat` finds the most relevant parts of the knowledge base (BM25 search, with FAQ answers ranked first) and sends them to Gemini with instructions to answer only from them. If the answer isn't there, it says so and gives the contact details. It also declines questions that aren't about Svaraa and doesn't give medical advice. It replies in Hindi or Tamil when asked in them.
- **Gemini key.** Put a free key from [Google AI Studio](https://aistudio.google.com/apikey) in `.env.local` as `GEMINI_API_KEY`. If a model is over its free-tier limit or busy, the next one is tried. Without a key, or if Gemini is down, the chatbot still works: it replies with the closest FAQ answer or pricing from the site.
- **Limits.** Questions up to 500 characters, the last 8 messages as context, 15 questions a minute per visitor.

## Task 2: Mock CRM

### What we track

The buyer is usually not the wearer (an adult child buying for a parent, or a care home buying in bulk), so each lead records both. Every touch, across every channel, goes on one timeline.

- **Lead:** contact details, buyer and wearer (relationship, age band, city), attribution (source, campaign, UTM, first and last touch), pipeline (stage, owner, score, next follow-up), and consent per channel.
- **Activity:** each form, WhatsApp message, call, demo, email, order, note and stage change. It records whether a human, a bot or the system handled it, with transcripts so a person can take over from a bot.
- **Pipeline:** New → Contacted → Qualified → Demo / Trial → Early access / Order → Won / Lost, each with a clear entry rule.
- **Lead score (0–100):** simple rules a rep can explain: source intent, stage, inbound touches, demo booked, and minus points when a lead goes quiet.
- **Duplicates:** matched on phone (normalised to +91…), then email, so one person arriving through several channels stays one lead.

Field-by-field reasons: [`docs/data-model.md`](docs/data-model.md)

### Where the data comes from

| Source | Connects by | Why |
|---|---|---|
| Website forms (Contact, Pricing), Early access, App signups, Referrals | Webhook | We own them, so they post straight to the CRM in real time |
| Ask AI footer clicks | Internal event | Anonymous research intent, linked to the lead when they convert |
| WhatsApp Business | Webhook in + API out | Messages are pushed to us; replies (bot or human) go out through the API |
| Calls / IVR | Webhook + API | Call-ended events are pushed; click-to-call and recordings use the API |
| Meta Lead Ads (Facebook / Instagram) | Webhook + API | The webhook only carries a lead ID; details are fetched from the Graph API |
| Google Ads lead forms | Webhook | The full lead arrives in the payload |
| Payments | Webhook | A captured payment moves the lead to Won automatically |
| Email campaigns | Webhook | Opens, clicks, replies and unsubscribes (which update consent) |
| Google Analytics | API (daily) | GA4 can't push per lead, so traffic is pulled daily for conversion rates |
| Events / offline | CSV import | No system to connect to |

Rule of thumb: **use a webhook when the source can push** (we reply while the person is still on their phone), **an API when we have to act or fetch**, and **CSV only for offline**.

Architecture diagram and details: [`docs/integrations.md`](docs/integrations.md)

### Mock webhooks

Each push source has a working receiver that accepts the provider's real payload format. It normalises the data, matches or creates the lead, logs the activity and re-scores the lead.

| Endpoint | Format |
|---|---|
| `POST /api/webhooks/form` | Our site forms |
| `GET/POST /api/webhooks/whatsapp` | WhatsApp Cloud API |
| `POST /api/webhooks/call` | Telephony call-ended event |
| `GET/POST /api/webhooks/meta-leads` | Meta Lead Ads (+ mocked Graph API fetch) |
| `POST /api/webhooks/google-leads` | Google Ads lead form |
| `POST /api/webhooks/payment` | Razorpay `payment.captured` |
| `GET /api/leads` | Current CRM state |

Try them from `/crm/sources` (**Send test event**) or with the curl commands in [`docs/webhooks.md`](docs/webhooks.md). Sample payloads are in [`data/sample-payloads/`](data/sample-payloads/).

### Moving from mock to production

- Replace the in-memory store with a database.
- Verify webhook signatures.
- Return 200 immediately and queue the processing, with idempotency on provider event IDs.
- Add login and roles to the CRM.
- Enforce consent before any outbound message (DPDP Act, WhatsApp template rules).
- Connect real provider accounts: WhatsApp BSP, telephony, Meta and Google ad accounts, Razorpay.

---

## Project layout

| Path | What |
|---|---|
| `app/page.tsx`, `components/site/` | Task 1 host page and footer |
| `components/AskAiLinks.tsx`, `data/ask-ai.ts`, `app/api/track/` | Ask AI links and click tracking |
| `components/AskSvaraaChat.tsx`, `app/api/chat/`, `lib/knowledge.ts`, `lib/gemini.ts` | Ask Svaraa chatbot: chat window, API, search, Gemini client |
| `scripts/scrape-svaraa.mjs`, `data/svaraa-knowledge.md` | svaraa.ai scraper and the knowledge base it writes |
| `app/crm/`, `components/crm/` | CRM pages: leads, lead detail, dashboard, sources |
| `app/api/webhooks/*`, `app/api/leads/` | Mock webhook receivers and live state |
| `data/types.ts` | Lead and activity schema |
| `data/model.ts` | Stage definitions and labels |
| `data/sources.json` | All data sources and how each connects |
| `data/seed.json`, `scripts/generate-seed.mjs` | 40 seed leads and the deterministic generator (`node --experimental-strip-types scripts/generate-seed.mjs`) |
| `lib/store.ts`, `lib/dedupe.ts`, `lib/scoring.ts` | Ingest pipeline, duplicate matching, lead score |
| `docs/` | Data model, integrations, webhooks |

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4.
