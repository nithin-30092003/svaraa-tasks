"use client";

// Leads table + pipeline board with filters (#8).
// Filters live in the URL (?source=meta_ads&stage=won...) so they survive
// opening a lead and coming back, and a filtered view can be shared.

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BUYER_TYPES, LEAD_SOURCES, STAGES, type Lead } from "@/data/types";
import {
  BUYER_TYPE_LABELS,
  SOURCE_LABELS,
  STAGE_LABELS,
  formatDate,
  formatPhone,
  formatDateTime,
  istDay,
} from "@/lib/crm";
import { BuyerTypeText, ScoreBadge, SourceBadge, StageBadge } from "./badges";

export interface LeadFilters {
  q: string;
  source: string;
  stage: string;
  buyer: string;
  owner: string;
  from: string;
  to: string;
  view: "table" | "board";
}

export const EMPTY_FILTERS: LeadFilters = {
  q: "",
  source: "",
  stage: "",
  buyer: "",
  owner: "",
  from: "",
  to: "",
  view: "table",
};

const digits = (s: string) => s.replace(/\D/g, "");

export function filterLeads(leads: Lead[], f: LeadFilters): Lead[] {
  const q = f.q.trim().toLowerCase();
  const qDigits = digits(q);
  return leads.filter((l) => {
    if (q) {
      const nameHit = l.name.toLowerCase().includes(q);
      // Phone search ignores spaces, dashes and "+": "98450 12345" matches "+919845012345".
      const phoneHit = qDigits.length >= 3 && digits(l.phone).includes(qDigits);
      if (!nameHit && !phoneHit) return false;
    }
    if (f.source && l.source !== f.source) return false;
    if (f.stage && l.stage !== f.stage) return false;
    if (f.buyer && l.buyerType !== f.buyer) return false;
    if (f.owner && l.owner !== f.owner) return false;
    const created = istDay(l.createdAt);
    if (f.from && created < f.from) return false;
    if (f.to && created > f.to) return false;
    return true;
  });
}

function toQuery(f: LeadFilters): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v && !(k === "view" && v === "table")) params.set(k, v);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export default function LeadsView({ leads, initialFilters }: { leads: Lead[]; initialFilters: LeadFilters }) {
  const [f, setF] = useState<LeadFilters>(initialFilters);

  useEffect(() => {
    window.history.replaceState(null, "", `${window.location.pathname}${toQuery(f)}`);
  }, [f]);

  const owners = useMemo(() => [...new Set(leads.map((l) => l.owner))].sort(), [leads]);
  const filtered = useMemo(
    () => filterLeads(leads, f).sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt)),
    [leads, f],
  );
  const set = <K extends keyof LeadFilters>(key: K, value: LeadFilters[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const activeFilters = (["q", "source", "stage", "buyer", "owner", "from", "to"] as const).filter((k) => f[k]).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Leads</h1>
          <p className="text-sm text-slate-500">
            Showing {filtered.length} of {leads.length} leads
          </p>
        </div>
        <div role="group" aria-label="View" className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
          {(["table", "board"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={f.view === v}
              onClick={() => set("view", v)}
              className={`rounded-md px-3 py-1.5 ${f.view === v ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              {v === "table" ? "Table" : "Pipeline"}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <Field label="Search">
          <input
            type="search"
            value={f.q}
            onChange={(e) => set("q", e.target.value)}
            placeholder="Name or phone"
            className="w-52 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </Field>
        <Select label="Source" value={f.source} onChange={(v) => set("source", v)} options={LEAD_SOURCES.map((s) => [s, SOURCE_LABELS[s]])} />
        <Select label="Stage" value={f.stage} onChange={(v) => set("stage", v)} options={STAGES.map((s) => [s, STAGE_LABELS[s]])} />
        <Select label="Buyer type" value={f.buyer} onChange={(v) => set("buyer", v)} options={BUYER_TYPES.map((b) => [b, BUYER_TYPE_LABELS[b]])} />
        <Select label="Owner" value={f.owner} onChange={(v) => set("owner", v)} options={owners.map((o) => [o, o])} />
        <Field label="Created from">
          <input type="date" value={f.from} max={f.to || undefined} onChange={(e) => set("from", e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
        </Field>
        <Field label="to">
          <input type="date" value={f.to} min={f.from || undefined} onChange={(e) => set("to", e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
        </Field>
        {activeFilters > 0 && (
          <button type="button" onClick={() => setF({ ...EMPTY_FILTERS, view: f.view })} className="px-2 py-1.5 text-sm text-slate-600 underline hover:text-slate-900">
            Clear filters ({activeFilters})
          </button>
        )}
      </div>

      {f.view === "table" ? <LeadsTable leads={filtered} /> : <PipelineBoard leads={filtered} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function LeadsTable({ leads }: { leads: Lead[] }) {
  if (!leads.length) return <Empty />;
  const th = "px-2.5 py-2 text-left font-medium whitespace-nowrap";
  const td = "px-2.5 py-2.5 whitespace-nowrap";
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Phone</th>
            <th className={th}>Email</th>
            <th className={th}>City</th>
            <th className={th}>Buyer type</th>
            <th className={th}>Source</th>
            <th className={th}>Campaign</th>
            <th className={th}>Stage</th>
            <th className={th}>Owner</th>
            <th className={`${th} text-right`}>Score</th>
            <th className={th}>Last activity</th>
            <th className={th}>Created</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {leads.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className={td}>
                <Link href={`/crm/leads/${l.id}`} className="font-medium text-slate-900 hover:underline">
                  {l.name}
                </Link>
              </td>
              <td className={`${td} tabular-nums text-slate-600`}>{formatPhone(l.phone)}</td>
              <td className={`${td} max-w-48 truncate text-slate-600`} title={l.email}>{l.email ?? "—"}</td>
              <td className={td}>{l.city}</td>
              <td className={td}><BuyerTypeText type={l.buyerType} /></td>
              <td className={td}><SourceBadge source={l.source} /></td>
              <td className={`${td} text-slate-600`}>{l.campaign ?? "—"}</td>
              <td className={td}><StageBadge stage={l.stage} /></td>
              <td className={`${td} ${l.owner === "Unassigned" ? "text-slate-400" : ""}`}>{l.owner}</td>
              <td className={`${td} text-right`}><ScoreBadge score={l.leadScore} /></td>
              <td className={`${td} text-slate-600`}>{formatDateTime(l.lastActivityAt)}</td>
              <td className={`${td} text-slate-600`}>{formatDate(l.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PipelineBoard({ leads }: { leads: Lead[] }) {
  return (
    <div className="grid auto-cols-[minmax(176px,1fr)] grid-flow-col gap-2 overflow-x-auto pb-2">
      {STAGES.map((stage) => {
        const items = leads.filter((l) => l.stage === stage);
        return (
          <section key={stage} aria-label={STAGE_LABELS[stage]} className="flex min-w-0 flex-col rounded-lg bg-slate-100">
            <header className="flex items-center justify-between px-3 py-2">
              <StageBadge stage={stage} />
              <span className="text-xs tabular-nums text-slate-500">{items.length}</span>
            </header>
            <ul className="flex flex-col gap-2 px-2 pb-2">
              {items.map((l) => (
                <li key={l.id}>
                  <Link
                    href={`/crm/leads/${l.id}`}
                    className="block rounded-md border border-slate-200 bg-white p-3 shadow-sm hover:border-slate-300 hover:shadow"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0 font-medium leading-snug break-words">{l.name}</span>
                      <ScoreBadge score={l.leadScore} />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      <BuyerTypeText type={l.buyerType} /> · {l.city}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <SourceBadge source={l.source} />
                      <span className={`text-xs ${l.owner === "Unassigned" ? "text-slate-400" : "text-slate-600"}`}>{l.owner}</span>
                    </div>
                    {stage === "lost" && l.lostReason && <div className="mt-2 text-xs text-red-700">{l.lostReason}</div>}
                  </Link>
                </li>
              ))}
              {!items.length && <li className="px-1 py-4 text-center text-xs text-slate-400">No leads</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
      {label}
      {children}
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900">
        <option value="">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Empty() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
      No leads match these filters.
    </div>
  );
}
