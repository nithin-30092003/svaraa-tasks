"use client";

// Lead detail page + cross-channel activity timeline (#9).
// Stage changes, follow-ups and logged activities are local state only (mock CRM):
// they reset on reload. A real build would PATCH the lead and POST the activity.

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, Bot, CalendarClock, Check, Headset, Mail, Phone, Play, X } from "lucide-react";
import { STAGES, type Activity, type ActivityType, type Lead, type Stage } from "@/data/types";
import { BUYER_TYPE_LABELS, STAGE_LABELS, formatDate, formatDateTime, formatPhone } from "@/lib/crm";
import { ACTIVITY_META, LOGGABLE_TYPES } from "./activity-meta";
import { ScoreBadge, SourceBadge, StageBadge } from "./badges";

const CURRENT_USER = "You";

function newId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function LeadDetail({ lead, activities: initialActivities }: { lead: Lead; activities: Activity[] }) {
  const [stage, setStage] = useState<Stage>(lead.stage);
  const [activities, setActivities] = useState<Activity[]>(initialActivities);
  const [followUp, setFollowUp] = useState(lead.nextFollowUp ?? null);

  const timeline = useMemo(
    () => [...activities].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [activities],
  );

  function addActivity(a: Omit<Activity, "id" | "leadId" | "timestamp">) {
    setActivities((prev) => [...prev, { ...a, id: newId(), leadId: lead.id, timestamp: new Date().toISOString() }]);
  }

  function changeStage(next: Stage) {
    if (next === stage) return;
    addActivity({
      type: "stage_change",
      channel: "crm",
      direction: "out",
      handledBy: "human",
      payload: { fromStage: stage, toStage: next, summary: `Changed by ${CURRENT_USER}` },
    });
    setStage(next);
  }

  return (
    <div className="space-y-5">
      <Link href="/crm" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft size={14} aria-hidden /> All leads
      </Link>

      {/* Header */}
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold">{lead.name}</h1>
            <SourceBadge source={lead.source} />
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
            <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1.5 hover:text-slate-900">
              <Phone size={14} aria-hidden /> {formatPhone(lead.phone)}
            </a>
            {lead.email && (
              <a href={`mailto:${lead.email}`} className="inline-flex items-center gap-1.5 hover:text-slate-900">
                <Mail size={14} aria-hidden /> {lead.email}
              </a>
            )}
            <span>{lead.city}</span>
          </div>
          <Consent lead={lead} />
        </div>
        <dl className="flex flex-wrap items-end gap-6 text-sm">
          <div>
            <dt className="mb-1 text-xs font-medium text-slate-500">Stage</dt>
            <dd>
              <select
                aria-label="Stage"
                value={stage}
                onChange={(e) => changeStage(e.target.value as Stage)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium"
              >
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE_LABELS[s]}
                  </option>
                ))}
              </select>
            </dd>
          </div>
          <div>
            <dt className="mb-1 text-xs font-medium text-slate-500">Owner</dt>
            <dd className={`py-1.5 font-medium ${lead.owner === "Unassigned" ? "text-slate-400" : ""}`}>{lead.owner}</dd>
          </div>
          <div>
            <dt className="mb-1 text-xs font-medium text-slate-500">Lead score</dt>
            <dd className="py-1"><ScoreBadge score={lead.leadScore} /></dd>
          </div>
        </dl>
        {stage === "lost" && lead.lostReason && (
          <p className="w-full rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">Lost reason: {lead.lostReason}</p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Timeline */}
        <section className="space-y-4 lg:col-span-2">
          <LogActivityForm onAdd={addActivity} />
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-4 font-semibold">
              Activity <span className="font-normal text-slate-500">({timeline.length})</span>
            </h2>
            {timeline.length ? (
              <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-slate-200">
                {timeline.map((a) => (
                  <TimelineItem key={a.id} a={a} />
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-500">No activity yet.</p>
            )}
          </div>
        </section>

        {/* Side panels */}
        <aside className="space-y-5">
          <FollowUpPanel followUp={followUp} onChange={setFollowUp} />
          <Panel title="Buyer & wearer">
            <dl className="space-y-2">
            <Row label="Buyer type" value={BUYER_TYPE_LABELS[lead.buyerType]} />
            <Row label="Relationship to wearer" value={lead.relationshipToWearer} />
            <Row label="Wearer age range" value={lead.wearerAgeRange} />
            <Row label="Wearer city" value={lead.wearerCity} />
            <Row label="Product interest" value={lead.productInterest} />
            <Row label="Plan interest" value={lead.planInterest} />
            <Row label="Preferred language" value={lead.preferredLanguage} />
            </dl>
          </Panel>
          <Panel title="Attribution">
            <dl className="space-y-2">
            <Row label="Source" value={<SourceBadge source={lead.source} />} />
            <Row label="Sub-source" value={lead.subSource} />
            <Row label="Campaign" value={lead.campaign} />
            <Row label="UTM source" value={lead.utm?.source} />
            <Row label="UTM medium" value={lead.utm?.medium} />
            <Row label="UTM campaign" value={lead.utm?.campaign} />
            {lead.utm?.term && <Row label="UTM term" value={lead.utm.term} />}
            {lead.utm?.content && <Row label="UTM content" value={lead.utm.content} />}
            <Row label="Landing page" value={lead.landingPage && <code className="text-xs">{lead.landingPage}</code>} />
            <Row label="First touch" value={<SourceBadge source={lead.firstTouchSource} />} />
            <Row label="Last touch" value={<SourceBadge source={lead.lastTouchSource} />} />
            <Row label="Created" value={formatDate(lead.createdAt)} />
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const HANDLER_LABEL = { human: "Human", bot: "Bot", system: "System" } as const;

function TimelineItem({ a }: { a: Activity }) {
  const meta = ACTIVITY_META[a.type];
  const p = a.payload;
  const local = a.id.startsWith("local-");
  return (
    <li className="relative flex gap-3">
      <span className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.tone}`}>
        <meta.Icon size={15} aria-hidden />
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-medium">{meta.label}</span>
          {(a.type === "whatsapp" || a.type === "call" || a.type === "ai_chat") && (
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
              {a.handledBy === "bot" ? <Bot size={12} aria-hidden /> : <Headset size={12} aria-hidden />}
              {HANDLER_LABEL[a.handledBy]}
            </span>
          )}
          <span className="text-xs text-slate-400">{a.direction === "in" ? "Inbound" : "Outbound"} · {a.channel}</span>
          {local && <span className="rounded bg-yellow-50 px-1.5 py-0.5 text-xs text-yellow-800">Just now · not saved</span>}
          <time dateTime={a.timestamp} className="ml-auto text-xs text-slate-500">
            {formatDateTime(a.timestamp)}
          </time>
        </div>

        {a.type === "stage_change" && p.fromStage && p.toStage && (
          <div className="mt-1.5 flex items-center gap-2 text-sm">
            <StageBadge stage={p.fromStage} /> <span aria-hidden>→</span> <StageBadge stage={p.toStage} />
          </div>
        )}

        {p.summary && a.type !== "stage_change" && <p className="mt-1 text-sm text-slate-700">{p.summary}</p>}
        {a.type === "stage_change" && p.summary && <p className="mt-1 text-xs text-slate-500">{p.summary}</p>}

        {a.type === "call" && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            {p.durationSec !== undefined && (
              <span className="rounded bg-slate-100 px-2 py-1 tabular-nums text-slate-700">Duration {formatDuration(p.durationSec)}</span>
            )}
            {p.outcome && <span className="rounded bg-slate-100 px-2 py-1 text-slate-700">Outcome: {p.outcome}</span>}
            {p.recordingUrl && (
              <button
                type="button"
                disabled
                title="Recording playback is a placeholder in this mock"
                className="inline-flex cursor-not-allowed items-center gap-1 rounded border border-slate-200 px-2 py-1 text-slate-500"
              >
                <Play size={12} aria-hidden /> Recording (mock)
              </button>
            )}
          </div>
        )}

        {a.type === "demo" && p.outcome && (
          <div className="mt-2 text-xs"><span className="rounded bg-slate-100 px-2 py-1 text-slate-700">Outcome: {p.outcome}</span></div>
        )}

        {a.type === "order" && typeof p.amount === "number" && (
          <p className="mt-1 text-sm font-medium text-emerald-700">₹{p.amount.toLocaleString("en-IN")}</p>
        )}

        {p.transcript && p.transcript.length > 0 && (
          <details className="group mt-2 rounded-md border border-slate-200 bg-slate-50" open={p.transcript.length <= 4}>
            <summary className="cursor-pointer px-3 py-1.5 text-xs text-slate-600 select-none">
              Conversation ({p.transcript.length} messages)
            </summary>
            <ul className="space-y-1.5 px-3 pb-3">
              {p.transcript.map((m, i) => (
                <li key={i} className={`flex ${m.from === "lead" ? "justify-start" : "justify-end"}`}>
                  <span
                    className={`max-w-[80%] rounded-lg px-2.5 py-1.5 text-sm ${
                      m.from === "lead" ? "bg-white ring-1 ring-slate-200" : m.from === "bot" ? "bg-green-100" : "bg-sky-100"
                    }`}
                  >
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-500">
                      {m.from === "lead" ? "Lead" : m.from === "bot" ? "Bot" : "Agent"}
                    </span>
                    {m.text}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Log activity / add note
// ---------------------------------------------------------------------------

const CHANNEL_FOR: Partial<Record<ActivityType, string>> = {
  note: "crm",
  call: "phone",
  whatsapp: "whatsapp",
  email: "email",
  demo: "video",
};

function LogActivityForm({ onAdd }: { onAdd: (a: Omit<Activity, "id" | "leadId" | "timestamp">) => void }) {
  const [type, setType] = useState<ActivityType>("note");
  const [text, setText] = useState("");
  const [minutes, setMinutes] = useState("");
  const [outcome, setOutcome] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const durationSec = type === "call" && minutes ? Math.round(Number(minutes) * 60) : undefined;
    onAdd({
      type,
      channel: CHANNEL_FOR[type] ?? "crm",
      direction: "out",
      handledBy: "human",
      payload: {
        summary: text.trim(),
        ...(durationSec !== undefined && !Number.isNaN(durationSec) ? { durationSec } : {}),
        ...((type === "call" || type === "demo") && outcome ? { outcome } : {}),
      },
    });
    setText("");
    setMinutes("");
    setOutcome("");
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Activity type">
        {LOGGABLE_TYPES.map((t) => {
          const M = ACTIVITY_META[t];
          return (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => setType(t)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm ${
                type === t ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <M.Icon size={14} aria-hidden /> {t === "note" ? "Add note" : `Log ${t === "whatsapp" ? M.label : M.label.toLowerCase()}`}
            </button>
          );
        })}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        aria-label={type === "note" ? "Note" : "Summary"}
        placeholder={type === "note" ? "Write a note…" : "What happened?"}
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        {type === "call" && (
          <input
            type="number"
            min={0}
            step={0.5}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="Minutes"
            aria-label="Call duration in minutes"
            className="w-24 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
        )}
        {(type === "call" || type === "demo") && (
          <input
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            placeholder={type === "call" ? "Outcome (connected, no answer…)" : "Outcome (booked, done…)"}
            aria-label="Outcome"
            className="min-w-48 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
        )}
        <button
          type="submit"
          disabled={!text.trim()}
          className="ml-auto rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
        >
          {type === "note" ? "Add note" : "Log activity"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Side panels
// ---------------------------------------------------------------------------

function FollowUpPanel({
  followUp,
  onChange,
}: {
  followUp: { date: string; task: string } | null;
  onChange: (f: { date: string; task: string } | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(followUp?.date ?? "");
  const [task, setTask] = useState(followUp?.task ?? "");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!date || !task.trim()) return;
    onChange({ date, task: task.trim() });
    setEditing(false);
  }

  return (
    <Panel
      title="Next follow-up"
      action={
        !editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-xs text-slate-600 underline hover:text-slate-900">
            {followUp ? "Edit" : "Set"}
          </button>
        )
      }
    >
      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Follow-up date" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
          <input value={task} onChange={(e) => setTask(e.target.value)} placeholder="Task, e.g. Call to book a demo" aria-label="Follow-up task" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
          <div className="flex gap-2">
            <button type="submit" disabled={!date || !task.trim()} className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40">
              <Check size={12} aria-hidden /> Save
            </button>
            <button type="button" onClick={() => setEditing(false)} className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100">
              <X size={12} aria-hidden /> Cancel
            </button>
            {followUp && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setDate("");
                  setTask("");
                  setEditing(false);
                }}
                className="ml-auto text-xs text-red-700 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      ) : followUp ? (
        <div className="flex gap-2.5 text-sm">
          <CalendarClock size={16} className="mt-0.5 shrink-0 text-slate-500" aria-hidden />
          <div>
            <div className="font-medium">{formatDate(`${followUp.date}T09:00:00+05:30`)}</div>
            <div className="text-slate-600">{followUp.task}</div>
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">No follow-up scheduled.</p>
      )}
    </Panel>
  );
}

function Consent({ lead }: { lead: Lead }) {
  const items: [string, boolean][] = [
    ["WhatsApp", lead.consent.whatsapp],
    ["Call", lead.consent.call],
    ["Email", lead.consent.email],
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-slate-500">Consent:</span>
      {items.map(([label, ok]) => (
        <span
          key={label}
          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 ${ok ? "bg-green-50 text-green-800" : "bg-slate-100 text-slate-400 line-through"}`}
          title={`${label} opt-in: ${ok ? "yes" : "no"}`}
        >
          {ok && <Check size={11} aria-hidden />} {label}
        </span>
      ))}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right break-words">{value || <span className="text-slate-300">—</span>}</dd>
    </div>
  );
}
