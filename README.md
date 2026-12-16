# svaraa-tasks

One Next.js app for both tasks:

- **Task 1: Ask AI about Svaraa.** A site footer whose "Ask AI about Svaraa" icons open ChatGPT, Claude, Gemini, Grok or Perplexity with a question about Svaraa already filled in.
- **Task 2: Mock CRM.** Leads, pipeline, lead detail and timeline, dashboard, and data sources, built on seed data and mock webhooks.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 (Task 1) and http://localhost:3000/crm (Task 2).

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS. API routes act as the mock webhooks and the Ask AI click tracker.

## Folder layout

| Path | What |
|---|---|
| `app/page.tsx` | `/`: host page + footer demo (Task 1) |
| `app/crm/` | `/crm`: mock CRM (Task 2) |
| `app/api/track/` | `POST /api/track`: Ask AI click tracking |
| `app/api/webhooks/*` | Mock webhook receivers (form, whatsapp, call, meta-leads, payment) |
| `data/types.ts` | **Lead schema contract**: `Lead`, `Activity`, `Stage`, `LeadSource`, `BuyerType` |
| `data/seed.json` | Seed leads + activities (stub for now, full set in #13) |
| `data/sources.json` | Data sources + connection method (#12) |

## Lead schema

The contract lives in [`data/types.ts`](data/types.ts). The CRM UI, seed data and webhooks all use it.

- **Lead**: contact, buyer & wearer, attribution (source, campaign, UTM, first and last touch), pipeline (stage, owner, score, follow-up), consent, timestamps
- **Activity**: `leadId`, `type` (form, early_access, ask_ai_click, ai_chat, whatsapp, call, demo, email, order, note, stage_change), channel, direction, handledBy, payload, timestamp
- **Pipeline**: New → Contacted → Qualified → Demo / Trial → Early access / Order → Won / Lost

#11 finalises the fields and documents why each one is tracked.

## Workflow

- Branch per ticket: `t1-a-footer`, `t1-b-ask-ai`, `t2-a-pipeline`, …
- Small PRs into `main`
- Schema changes go in their own small PR, and the other person is told about them
