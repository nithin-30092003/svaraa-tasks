# Data sources and how each connects to the CRM

Every source pushes or is pulled into a single ingestion layer. That layer normalises the data to one Lead / Activity shape, de-duplicates on phone then email, scores the lead, and writes it to the CRM. Machine-readable version: [`data/sources.json`](../data/sources.json).

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    WF[Website forms<br/>Contact, Pricing]
    EA[Early access]
    AI[Ask AI footer clicks]
    APP[My profile / app signups]
    WA[WhatsApp Business]
    CALL[Calls / IVR]
    META[Meta Lead Ads]
    GADS[Google Ads lead forms]
    PAY[Payments]
    REF[Referrals / partners]
    EMAIL[Email provider]
    GA[GA4]
    CSV[Events / offline CSV]
  end

  subgraph Ingestion
    WH[Webhook receivers<br/>verify signature, ack fast]
    POLL[API pullers<br/>scheduled]
    IMP[CSV import]
    NORM[Normalise to Lead / Activity]
    DEDUP[De-dupe<br/>phone, then email]
    SCORE[Score + assign owner]
  end

  WF & EA & APP & REF --> WH
  AI --> WH
  WA --> WH
  CALL --> WH
  META --> WH
  GADS --> WH
  PAY --> WH
  EMAIL --> WH
  META -. fetch lead details .-> POLL
  CALL -. fetch recordings .-> POLL
  GA --> POLL
  CSV --> IMP

  WH & POLL & IMP --> NORM --> DEDUP --> SCORE --> DB[(CRM database)]
  DB --> UI[CRM UI<br/>pipeline, lead timeline, dashboard]
  DB --> ALERT[Rep alerts<br/>new hot lead]
  DB -- outbound replies --> WA
  DB -- click-to-call --> CALL
```

## Sources

| Source | Method | Trigger | Why this method | Mock endpoint |
|---|---|---|---|---|
| Website forms (Contact Us, Pricing enquiry) | Webhook | Form submitted | We own the site, so the form posts straight to the CRM in real time | `POST /api/webhooks/form` |
| Early access signup | Webhook | Joins early access | Highest-intent lead; same form webhook with `formId=early_access` | `POST /api/webhooks/form` |
| Ask AI footer clicks (Task 1) | Internal event | Icon clicked | Anonymous research intent, linked to the lead once they convert | `POST /api/track` |
| My profile / app signups | Webhook | Account created | Our backend fires an event; a signup without an order is a warm lead | `POST /api/webhooks/form` |
| WhatsApp Business | Webhook (in) + API (out) | Message received | Meta pushes inbound messages; we reply through the send API; bot transcript kept for human handover | `POST /api/webhooks/whatsapp` |
| Calls / IVR | Webhook + API | Call ends | Provider pushes call-ended events; API for click-to-call and recordings | `POST /api/webhooks/call` |
| Meta Lead Ads (FB / Instagram) | Webhook + API | Lead form on an ad | Webhook only carries the lead id; details fetched from the Graph API | `POST /api/webhooks/meta-leads` |
| Google Ads lead forms | Webhook | Lead form submitted | Full lead arrives in the webhook payload | `POST /api/webhooks/google-leads` |
| Payments / orders | Webhook | Payment captured | Gateway pushes `payment.captured`; lead moves to Won automatically | `POST /api/webhooks/payment` |
| Referrals / care partners | Webhook | Referral submitted | Partner form (`formId=partner_referral`) credits the partner | `POST /api/webhooks/form` |
| Email campaigns | Webhook | Open, click, reply, unsubscribe | Providers push engagement events; unsubscribes update consent | Planned |
| Google Analytics / UTM | API (pull) | Daily | UTM is saved with each form; GA4 has no per-lead push, so traffic is pulled daily for conversion rates | Planned |
| Events / offline | CSV import | After the event | No system to integrate with; same de-dupe keeps them in one pipeline | Planned |

## Rule of thumb: webhook vs API

- **Webhook** when the source can push events: we hear about a lead within seconds and a rep or bot can respond while the person is still on their phone. This covers forms, WhatsApp, calls, ad lead forms and payments.
- **API** when we must act (send a WhatsApp reply, place a call) or the source can't push (GA4, recordings, Meta lead details).
- **CSV import** only where there is no system at all (offline events).

## Production notes (not built in the mock)

- **Verify every webhook**: Meta signs with `X-Hub-Signature-256`, Razorpay with `X-Razorpay-Signature`; reject anything unsigned.
- **Acknowledge fast, process async**: return `200` immediately and queue the work, because providers retry on slow responses.
- **Idempotency**: store each provider's event id and ignore repeats, since retries happen.
- **Consent**: only message or call on channels the lead opted into; WhatsApp business-initiated messages need an approved template.
