# CRM data model: what we track and why

Svaraa sells a wearable for older adults, but the buyer is usually someone else: an adult child buying for a parent, or a care home buying in bulk. The model tracks the **buyer** and the **wearer** separately, records **every touch across channels** on one timeline, and keeps **attribution** so marketing can see which channels turn into orders.

Source of truth: [`data/types.ts`](../data/types.ts). Stage definitions and labels: [`data/model.ts`](../data/model.ts).

## Lead

| Group | Field | Why we track it |
|---|---|---|
| Contact | `name` | Used in every conversation |
| | `phone` | Primary de-dupe key; WhatsApp and calls are keyed on phone |
| | `email` | Secondary de-dupe key; invoices and long-form follow-up |
| | `city` | Rep assignment and on-site demo feasibility |
| | `preferredLanguage` | Svaraa is voice-first, so calls, WhatsApp and bots use this language |
| Buyer & wearer | `buyerType` | Family member, older adult or care partner: changes the pitch and the plan |
| | `relationshipToWearer` | Tells the rep who the device is for |
| | `wearerAgeRange` | Shapes which features we lead with (reminders vs fall alerts) |
| | `wearerCity` | Often differs from the buyer's city; matters for delivery and setup |
| | `productInterest`, `planInterest` | What they want; feeds forecasting |
| Attribution | `source`, `subSource` | Which integration created the lead, and the detail within it |
| | `campaign`, `utm` | Cost per lead and conversion by campaign |
| | `landingPage` | Which page content converts |
| | `firstTouchSource` | Credits the channel that created awareness |
| | `lastTouchSource` | Credits the channel that closed |
| Pipeline | `stage` | Where they are in the funnel |
| | `lostReason` | Feeds pricing and product decisions |
| | `owner` | Accountability and rep workload |
| | `leadScore` | Tells reps who to call first |
| | `nextFollowUp` | The next promised step, so nothing slips |
| Consent | `consent.whatsapp / call / email` | We only use channels the lead opted into (DPDP Act; WhatsApp opt-in rules) |
| Time | `createdAt`, `updatedAt`, `lastActivityAt` | Lead volume, response time, and leads going cold |

## Activity (one per touchpoint)

| Field | Why we track it |
|---|---|
| `type` | form, early_access, ask_ai_click, ai_chat, whatsapp, call, demo, email, order, note, stage_change |
| `channel` | Which system it came through |
| `direction` | In = they reached us (demand); out = we reached them (outreach) |
| `handledBy` | Human, bot or system: shows how much the AI bots handle before a human steps in |
| `payload.transcript` | Lets a human pick up exactly where a bot left off |
| `payload.durationSec`, `outcome`, `recordingUrl` | Call quality, engagement, and training |
| `payload.fromStage`, `toStage` | Time in each stage and funnel speed |
| `payload.amount` | Revenue by source and campaign |

## Pipeline stages

| Stage | A lead enters this stage when… |
|---|---|
| New | Created by any source; no one has spoken to them yet |
| Contacted | A two-way conversation has happened (call connected, WhatsApp or email reply) |
| Qualified | We know the wearer, their age band and city, and the need fits |
| Demo / Trial | A demo is booked or done, or a trial device is with the wearer |
| Early access / Order | Joined paid early access, or ordered but not yet paid or delivered |
| Won | Payment captured; handed to onboarding |
| Lost | Said no, or silent after 3 follow-ups (`lostReason` required) |

## Lead scoring (0–100)

Implemented in [`lib/scoring.ts`](../lib/scoring.ts).

| Rule | Points |
|---|---|
| Source intent | 5–25 by source (early access and referrals highest, email lowest) |
| Pipeline stage | 0 (New) to +45 (Won); Lost is −40 |
| Wearer details known (age band and city) | +8 |
| Care partner (bulk buyer) | +7 |
| Each inbound touch | +3, up to +12 |
| Demo booked or done | +10 |
| No activity for 7+ days (open leads) | −10 |

## De-duplication

Implemented in [`lib/dedupe.ts`](../lib/dedupe.ts). The same person often arrives through several channels, such as an Instagram ad form, then WhatsApp, then a call.

1. Normalise the phone to E.164 (`98450 12345` → `+919845012345`) and match on it.
2. If there's no phone match, match on the lower-cased email.
3. On a match, add the new activity to the existing lead and update `lastTouchSource` and `lastActivityAt`. Otherwise, create a new lead.
