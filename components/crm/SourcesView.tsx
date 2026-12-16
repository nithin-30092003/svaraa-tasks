"use client";

// Data Sources & Integrations page (#14): every source, how it connects,
// what it sends, and a "Send test event" button that hits the mock endpoint.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  ChartLine,
  CircleCheck,
  CreditCard,
  FileSpreadsheet,
  Globe,
  Handshake,
  LoaderCircle,
  Mail,
  Megaphone,
  MessageCircle,
  Phone,
  Rocket,
  Search,
  Send,
  Smartphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { METHOD_LABELS, type ConnectionMethod, type DataSource } from "@/data/sources";
import type { Lead } from "@/data/types";
import { STAGE_LABELS } from "@/lib/crm";
import { TEST_EVENTS } from "@/lib/test-events";

const ICONS: Record<string, LucideIcon> = {
  website_form: Globe,
  early_access: Rocket,
  ask_ai: Sparkles,
  app_signup: Smartphone,
  whatsapp: MessageCircle,
  call: Phone,
  meta_ads: Megaphone,
  google_ads: Search,
  analytics: ChartLine,
  email: Mail,
  payment: CreditCard,
  referral: Handshake,
  event: FileSpreadsheet,
};

const METHOD_BADGE: Record<ConnectionMethod, string> = {
  webhook: "bg-sky-50 text-sky-800 ring-sky-200",
  api: "bg-violet-50 text-violet-800 ring-violet-200",
  "webhook+api": "bg-indigo-50 text-indigo-800 ring-indigo-200",
  internal: "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200",
  csv: "bg-orange-50 text-orange-800 ring-orange-200",
};

export interface SourceStat {
  /** What the count means for this source, e.g. "leads" or "orders". */
  label: string;
  count: number | null;
}

export default function SourcesView({ sources, stats }: { sources: DataSource[]; stats: Record<string, SourceStat> }) {
  const byMethod = sources.reduce<Record<string, number>>((m, s) => ((m[s.method] = (m[s.method] ?? 0) + 1), m), {});
  const live = sources.filter((s) => s.status === "mock").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Data sources & integrations</h1>
        <p className="text-sm text-slate-500">
          {sources.length} sources · {live} with a working mock endpoint ·{" "}
          {(Object.keys(byMethod) as ConnectionMethod[]).map((m, i) => (
            <span key={m}>
              {i > 0 && ", "}
              {byMethod[m]} {METHOD_LABELS[m].toLowerCase()}
            </span>
          ))}
        </p>
      </div>

      <Architecture />

      <section aria-label="Sources" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sources.map((s) => (
          <SourceCard key={s.id} s={s} stat={stats[s.id]} />
        ))}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Architecture diagram (from docs/integrations.md, #12)
// ---------------------------------------------------------------------------

function Box({ title, sub, tone = "bg-white" }: { title: string; sub?: string; tone?: string }) {
  return (
    <div className={`rounded-md border border-slate-200 px-3 py-2 ${tone}`}>
      <div className="text-sm font-medium">{title}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function Flow({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 text-slate-400 lg:px-1" aria-hidden>
      <ArrowRight size={18} className="rotate-90 lg:rotate-0" />
      {label && <span className="text-center text-[10px] leading-tight">{label}</span>}
    </div>
  );
}

function Architecture() {
  return (
    <section aria-labelledby="arch-title" className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 id="arch-title" className="font-semibold">How data reaches the CRM</h2>
      <p className="mb-4 text-xs text-slate-500">
        Every source is pushed or pulled into one ingestion layer, which normalises it to the Lead / Activity shape,
        de-dupes on phone then email, scores it and writes it to the CRM.
      </p>
      <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1.1fr_auto_1fr]">
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sources</div>
          <Box title="Push: webhooks" sub="Website forms, early access, app signups, referrals, WhatsApp, calls, Meta & Google lead ads, payments, email" />
          <Box title="Internal event" sub="Ask AI footer clicks → /api/track" />
          <Box title="Pull: APIs" sub="Meta lead details, call recordings, GA4 traffic" />
          <Box title="Import" sub="Events / offline drives (CSV)" />
        </div>
        <Flow />
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ingestion</div>
          <div className="grid grid-cols-3 gap-2">
            <Box title="Webhook receivers" sub="Verify, ack fast" />
            <Box title="API pullers" sub="Scheduled" />
            <Box title="CSV import" />
          </div>
          <div className="flex flex-col gap-1.5">
            {[
              ["Normalise", "to one Lead / Activity shape"],
              ["De-dupe", "match phone, then email; merge activities"],
              ["Score + assign", "lead score and owner"],
            ].map(([t, sub], i) => (
              <div key={t} className="flex items-center gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[10px] font-semibold text-white">{i + 1}</span>
                <Box title={t} sub={sub} />
              </div>
            ))}
          </div>
        </div>
        <Flow />
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">CRM</div>
          <Box title="CRM database" sub="Leads + activity timeline" tone="bg-slate-900 text-white [&_div:last-child]:text-slate-300" />
          <Box title="CRM UI" sub="Pipeline, lead timeline, dashboard" />
          <Box title="Rep alerts" sub="New hot lead" />
          <Box title="Outbound" sub="WhatsApp replies (API), click-to-call" />
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Source card + test event
// ---------------------------------------------------------------------------

type TestResult =
  | { kind: "lead"; created: boolean; matchedOn: string | null; lead: Lead; count: number }
  | { kind: "click"; provider: string }
  | { kind: "error"; message: string };

function SourceCard({ s, stat }: { s: DataSource; stat?: SourceStat }) {
  const Icon = ICONS[s.id] ?? Globe;
  const test = s.status === "mock" ? TEST_EVENTS[s.id] : undefined;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);

  async function sendTest() {
    if (!test) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch(test.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(test.payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResult({ kind: "error", message: body.error ?? `HTTP ${res.status}` });
      } else if (Array.isArray(body.results) && body.results[0]?.lead) {
        const r = body.results[0];
        setResult({ kind: "lead", created: r.created, matchedOn: r.matchedOn, lead: r.lead, count: body.results.length });
      } else if (body.event?.provider) {
        setResult({ kind: "click", provider: body.event.provider });
      } else {
        setResult({ kind: "error", message: "Unexpected response" });
      }
      router.refresh(); // update the "received" counts
    } catch (e) {
      setResult({ kind: "error", message: e instanceof Error ? e.message : "Request failed" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">
      <header className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-700">
          <Icon size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-tight">{s.name}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${METHOD_BADGE[s.method]}`}>{METHOD_LABELS[s.method]}</span>
            {s.status === "mock" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-800 ring-1 ring-inset ring-green-200">
                <CircleCheck size={11} aria-hidden /> Connected (mock)
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">Planned</span>
            )}
            <span className="rounded-full px-2 py-0.5 text-xs text-slate-500 ring-1 ring-inset ring-slate-200">
              {s.direction === "two-way" ? "Two-way" : "Inbound"}
            </span>
          </div>
        </div>
        {stat && stat.count !== null && (
          <div className="text-right">
            <div className="text-2xl font-semibold leading-none">{stat.count}</div>
            <div className="mt-1 text-[11px] text-slate-500">{stat.label}</div>
          </div>
        )}
      </header>

      <dl className="mt-3 space-y-2 text-sm">
        <div>
          <dt className="text-xs font-medium text-slate-500">Trigger</dt>
          <dd>{s.trigger}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Data received</dt>
          <dd>
            <ul className="list-disc pl-4 text-slate-700">
              {s.dataReceived.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Why this method</dt>
          <dd className="text-slate-700">{s.why}</dd>
        </div>
        {s.endpoint && (
          <div>
            <dt className="text-xs font-medium text-slate-500">Mock endpoint</dt>
            <dd>
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">POST {s.endpoint}</code>
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto pt-4">
        {test ? (
          <>
            <button
              type="button"
              onClick={sendTest}
              disabled={busy}
              title={test.describe}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
            >
              {busy ? <LoaderCircle size={14} className="animate-spin" aria-hidden /> : <Send size={14} aria-hidden />}
              Send test event
            </button>
            <p className="mt-1.5 text-xs text-slate-500">{test.describe}</p>
            <div aria-live="polite">{result && <ResultPanel r={result} />}</div>
          </>
        ) : (
          <p className="text-xs text-slate-400">No mock endpoint: documented integration only.</p>
        )}
      </div>
    </article>
  );
}

function ResultPanel({ r }: { r: TestResult }) {
  if (r.kind === "error") {
    return <div className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">Failed: {r.message}</div>;
  }
  if (r.kind === "click") {
    return (
      <div className="mt-2 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">
        Click recorded ({r.provider}). It shows on the{" "}
        <Link href="/crm/dashboard" className="font-medium underline">
          dashboard
        </Link>
        .
      </div>
    );
  }
  return (
    <div className="mt-2 rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">
      <div className="font-medium">
        {r.created ? "New lead created" : `Matched existing lead on ${r.matchedOn}`}
        {r.count > 1 && ` (+${r.count - 1} more)`}
      </div>
      <Link href={`/crm/leads/${r.lead.id}`} className="mt-0.5 inline-flex items-center gap-1 underline">
        {r.lead.name} · {STAGE_LABELS[r.lead.stage]} · score {r.lead.leadScore}
        <ArrowRight size={12} aria-hidden />
      </Link>
    </div>
  );
}
