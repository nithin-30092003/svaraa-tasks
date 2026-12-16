# Mock webhooks

Each source in [`integrations.md`](integrations.md) that pushes data has a working mock receiver. Every receiver does the same four things:

1. Parses the provider's real payload shape.
2. Normalises it to the Lead / Activity schema ([`data/types.ts`](../data/types.ts)).
3. Matches an existing lead on phone, then email ([`lib/dedupe.ts`](../lib/dedupe.ts)), or creates a new one.
4. Logs the activity and re-scores the lead ([`lib/scoring.ts`](../lib/scoring.ts)).

State is in memory ([`lib/store.ts`](../lib/store.ts)): it starts from `data/seed.json` and resets when the server restarts. `GET /api/leads` returns the current state.

| Endpoint | Provider shape | Sample |
|---|---|---|
| `POST /api/webhooks/form` | Our site and backend forms (`formId`: contact_us, pricing_enquiry, early_access, app_signup, partner_referral) | `form-early-access.json`, `form-contact-us-existing.json` |
| `GET/POST /api/webhooks/whatsapp` | WhatsApp Cloud API (GET = verification handshake) | `whatsapp-message.json` |
| `POST /api/webhooks/call` | Cloud telephony call-ended event | `call-inbound-ivr.json` |
| `GET/POST /api/webhooks/meta-leads` | Meta leadgen webhook + mocked Graph API fetch | `meta-leadgen.json` |
| `POST /api/webhooks/google-leads` | Google Ads lead form webhook (checks `google_key`) | `google-lead.json` |
| `POST /api/webhooks/payment` | Razorpay `payment.captured` (moves the lead to Won) | `payment-captured.json` |

## Try it

With `npm run dev` running, from the repo root:

```bash
# New lead from the early-access form
curl -X POST localhost:3000/api/webhooks/form -H "Content-Type: application/json" --data-binary @data/sample-payloads/form-early-access.json

# Existing lead (Sanjay Bhat, L006): unformatted phone still matches, no duplicate
curl -X POST localhost:3000/api/webhooks/form -H "Content-Type: application/json" --data-binary @data/sample-payloads/form-contact-us-existing.json

# Inbound WhatsApp from an existing lead (Divya Khan, L010)
curl -X POST localhost:3000/api/webhooks/whatsapp -H "Content-Type: application/json" --data-binary @data/sample-payloads/whatsapp-message.json

# Inbound call answered by the IVR bot
curl -X POST localhost:3000/api/webhooks/call -H "Content-Type: application/json" --data-binary @data/sample-payloads/call-inbound-ivr.json

# Instagram lead ad
curl -X POST localhost:3000/api/webhooks/meta-leads -H "Content-Type: application/json" --data-binary @data/sample-payloads/meta-leadgen.json

# Google Ads lead form
curl -X POST localhost:3000/api/webhooks/google-leads -H "Content-Type: application/json" --data-binary @data/sample-payloads/google-lead.json

# Payment captured for Rahul Verma (L007): moves to Won
curl -X POST localhost:3000/api/webhooks/payment -H "Content-Type: application/json" --data-binary @data/sample-payloads/payment-captured.json

# Meta verification handshake (echoes the challenge)
curl "localhost:3000/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=svaraa-mock-token&hub.challenge=12345"

# Current CRM state
curl localhost:3000/api/leads
```

## Response

```json
{
  "ok": true,
  "results": [
    { "created": false, "matchedOn": "phone", "lead": { "id": "L006", "...": "..." }, "activities": [ { "type": "form", "...": "..." } ] }
  ]
}
```

Errors: `400` with `{ ok: false, error }` for a bad payload, `401` for a wrong Google key, `403` for a wrong verify token.

## Seed data

`data/seed.json` has 40 leads (5 hand-written examples, L001–L005, plus 35 generated), about 260 activities and 55 Ask AI clicks. It covers every source, stage and buyer type. To change it, edit the generator and run:

```bash
node --experimental-strip-types scripts/generate-seed.mjs
```

It is deterministic, so re-running it gives the same file.
