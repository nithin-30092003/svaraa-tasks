"use client";

// CRM dashboard (#10): where leads come from and how they convert.
// All figures are computed from the data passed in (lib/crm-metrics.ts).

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Activity, AskAiClickEvent, Lead } from "@/data/types";
import { ASK_AI_PROVIDERS } from "@/data/ask-ai";
import { SOURCE_LABELS, STAGE_LABELS, formatDate, istDay } from "@/lib/crm";
import { computeDashboard, type DateRange } from "@/lib/crm-metrics";
import { SourceBadge } from "./badges";

const PROVIDER_NAME = Object.fromEntries(ASK_AI_PROVIDERS.map((p) => [p.id, p.name])) as Record<string, string>;

const BAR = "#257de0"; // single-series hue (sequential blue 450)
const BAR_HOVER = "#519ced";

const addDays = (day: string, n: number) => istDay(new Date(Date.parse(`${day}T00:00:00+05:30`) + n * 86_400_000).toISOString());

type Preset = "7" | "30" | "90" | "all" | "custom";
const PRESETS: { id: Exclude<Preset, "custom">; label: string }[] = [
  { id: "7", label: "Last 7 days" },
  { id: "30", label: "Last 30 days" },
  { id: "90", label: "Last 90 days" },
  { id: "all", label: "All time" },
];

/** "leads reached" → "lead reached" when n is 1. */
const unitFor = (n: number, unit: string) => (n === 1 ? unit.replace(/^(\w+)s\b/, "$1") : unit);

const fmtPct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)}%`);

function fmtDuration(mins: number | null) {
  if (mins === null) return "—";
  if (mins < 60) return `${Math.round(mins)}m`;
  const h = Math.floor(mins / 60);
  const m = Math.round(mins % 60);
  if (h < 24) return m ? `${h}h ${m}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export default function Dashboard({
  leads,
  activities,
  clicks,
  today,
}: {
  leads: Lead[];
  activities: Activity[];
  clicks: AskAiClickEvent[];
  today: string;
}) {
  const [preset, setPreset] = useState<Preset>("all");
  const [custom, setCustom] = useState<DateRange>({ from: "", to: "" });

  const range: DateRange = useMemo(() => {
    if (preset === "custom") return custom;
    if (preset === "all") return { from: "", to: "" };
    return { from: addDays(today, -(Number(preset) - 1)), to: today };
  }, [preset, custom, today]);

  const d = useMemo(() => computeDashboard({ leads, activities, clicks, range, today }), [leads, activities, clicks, range, today]);
  const k = d.kpis;

  const rangeLabel =
    !range.from && !range.to
      ? "All time"
      : `${range.from ? formatDate(`${range.from}T12:00:00+05:30`) : "Start"} – ${range.to ? formatDate(`${range.to}T12:00:00+05:30`) : "today"}`;

  const sourcesRanked = [...d.bySource].filter((s) => s.leads > 0).sort((a, b) => b.leads - a.leads);
  const clicksRanked = [...d.clicksByProvider].sort((a, b) => b.clicks - a.clicks);
  const funnelTop = d.funnel[0]?.reached ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-slate-500">Where leads come from and how they convert · {rangeLabel}</p>
      </div>

      {/* Filters: one row, scopes everything below */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3">
        <div role="group" aria-label="Date range" className="inline-flex flex-wrap rounded-lg border border-slate-200 p-0.5 text-sm">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={preset === p.id}
              onClick={() => setPreset(p.id)}
              className={`rounded-md px-3 py-1.5 ${preset === p.id ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
          From
          <input
            type="date"
            value={preset === "custom" ? custom.from : range.from}
            max={(preset === "custom" ? custom.to : range.to) || undefined}
            onChange={(e) => {
              setCustom({ from: e.target.value, to: preset === "custom" ? custom.to : range.to });
              setPreset("custom");
            }}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
          To
          <input
            type="date"
            value={preset === "custom" ? custom.to : range.to}
            min={(preset === "custom" ? custom.from : range.from) || undefined}
            onChange={(e) => {
              setCustom({ from: preset === "custom" ? custom.from : range.from, to: e.target.value });
              setPreset("custom");
            }}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
          />
        </label>
      </div>

      {/* KPI row */}
      <section aria-label="Key figures" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Tile hero label="Total leads" value={k.totalLeads.toLocaleString("en-IN")} note={`Created in range`} />
        <Tile
          label="New this week"
          value={k.newThisWeek.toLocaleString("en-IN")}
          note={`${formatDate(`${k.weekStart}T12:00:00+05:30`)} – ${formatDate(`${k.weekEnd}T12:00:00+05:30`)}`}
        />
        <Tile label="Early-access signups" value={k.earlyAccessSignups.toLocaleString("en-IN")} note="Signups in range" />
        <Tile label="Demo → order conversion" value={fmtPct(k.demoToOrder)} note={`${k.orderCount} of ${k.demoCount} leads who had a demo`} />
        <Tile
          label="Avg first-response time"
          value={fmtDuration(k.avgFirstResponseMins)}
          note={`First call / WhatsApp / email out · ${k.respondedCount} leads`}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Leads by source" subtitle={`${k.totalLeads} leads, ranked`}>
          <BarList
            label="Leads by source"
            itemHeader="Source"
            unit="leads"
            rows={sourcesRanked.map((s) => ({
              key: s.source,
              label: SOURCE_LABELS[s.source],
              value: s.leads,
              detail: `${fmtPct(k.totalLeads ? s.leads / k.totalLeads : null)} of leads`,
              href: `/crm?source=${s.source}`,
            }))}
          />
        </Card>

        <Card title="Pipeline funnel" subtitle={`Leads that reached each stage · ${d.lost} lost`}>
          <BarList
            label="Pipeline funnel"
            itemHeader="Stage"
            unit="leads reached"
            rows={d.funnel.map((f) => ({
              key: f.stage,
              label: STAGE_LABELS[f.stage],
              value: f.reached,
              detail: `${fmtPct(funnelTop ? f.reached / funnelTop : null)} of all leads · ${f.current} here now`,
              href: `/crm?stage=${f.stage}`,
            }))}
            extraColumns={[{ header: "Here now", values: d.funnel.map((f) => f.current) }]}
          />
        </Card>
      </div>

      <Card title="Source performance" subtitle="Share of each source's leads that reached the stage">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-3 text-left font-medium">Source</th>
                <th className="px-3 py-2 text-right font-medium">Leads</th>
                <th className="px-3 py-2 text-right font-medium">Qualified %</th>
                <th className="px-3 py-2 text-right font-medium">Demo %</th>
                <th className="py-2 pl-3 text-right font-medium">Won %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sourcesRanked.map((s) => (
                <tr key={s.source}>
                  <td className="py-2 pr-3">
                    <Link href={`/crm?source=${s.source}`} className="hover:opacity-80">
                      <SourceBadge source={s.source} />
                    </Link>
                  </td>
                  <td className="px-3 py-2 text-right">{s.leads}</td>
                  <td className="px-3 py-2 text-right">{fmtPct(s.qualified)}</td>
                  <td className="px-3 py-2 text-right">{fmtPct(s.demo)}</td>
                  <td className="py-2 pl-3 text-right">{fmtPct(s.won)}</td>
                </tr>
              ))}
              {!sourcesRanked.length && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No leads in this range.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Ask AI clicks by provider" subtitle={`${d.totalClicks} clicks on the footer icons, from /api/track`}>
        <BarList
          label="Ask AI clicks by provider"
          itemHeader="Provider"
          unit="clicks"
          rows={clicksRanked.map((c) => ({
            key: c.provider,
            label: PROVIDER_NAME[c.provider] ?? c.provider,
            value: c.clicks,
            detail: `${fmtPct(d.totalClicks ? c.clicks / d.totalClicks : null)} of clicks`,
          }))}
        />
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Tile({ label, value, note, hero }: { label: string; value: string; note?: string; hero?: boolean }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 font-semibold text-slate-900 ${hero ? "text-5xl leading-none" : "text-3xl"}`}>{value}</div>
      {note && <div className="mt-2 text-xs text-slate-500">{note}</div>}
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="mb-4 text-xs text-slate-500">{subtitle}</p>}
      {children}
    </section>
  );
}

interface BarRow {
  key: string;
  label: string;
  value: number;
  detail?: string;
  href?: string;
}

/**
 * Horizontal bars, one hue. Bars <= 20px thick, square at the baseline, 4px round end,
 * value at the tip. The whole row is the hover / focus target and shows a tooltip.
 * "View as table" gives every value without hovering.
 */
function BarList({
  rows,
  label,
  unit,
  itemHeader,
  extraColumns = [],
}: {
  rows: BarRow[];
  label: string;
  unit: string;
  itemHeader: string;
  extraColumns?: { header: string; values: number[] }[];
}) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-500">No data in this range.</p>;

  return (
    <div>
      <ul aria-label={label} className="space-y-1">
        {rows.map((r) => {
          const on = active === r.key;
          return (
            <li key={r.key} className="relative">
              <BarRowShell
                href={r.href}
                ariaLabel={`${r.label}: ${r.value} ${unitFor(r.value, unit)}${r.detail ? `, ${r.detail}` : ""}`}
                onEnter={() => setActive(r.key)}
                onLeave={() => setActive((a) => (a === r.key ? null : a))}
              >
                <span className="truncate text-sm text-slate-700">{r.label}</span>
                <span className="flex items-center gap-2">
                  {r.value > 0 && (
                    <span
                      aria-hidden
                      className="h-5 rounded-r transition-colors"
                      style={{ width: `${(r.value / max) * 85}%`, background: on ? BAR_HOVER : BAR }}
                    />
                  )}
                  <span className="text-sm font-medium tabular-nums text-slate-900">{r.value}</span>
                </span>
              </BarRowShell>
              {on && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute -top-9 left-36 z-10 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lg"
                >
                  <span className="font-semibold">
                    {r.value} {unitFor(r.value, unit)}
                  </span>{" "}
                  <span className="text-slate-300">· {r.label}</span>
                  {r.detail && <span className="text-slate-300"> · {r.detail}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs text-slate-500 select-none hover:text-slate-900">View as table</summary>
        <table className="mt-2 w-full text-sm">
          <thead className="text-xs text-slate-500">
            <tr className="border-b border-slate-200">
              <th className="py-1 text-left font-medium">{itemHeader}</th>
              <th className="py-1 text-right font-medium">{unit.replace(/^\w/, (c) => c.toUpperCase())}</th>
              {extraColumns.map((c) => (
                <th key={c.header} className="py-1 text-right font-medium">{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((r, i) => (
              <tr key={r.key} className="border-b border-slate-100">
                <td className="py-1">{r.label}</td>
                <td className="py-1 text-right">{r.value}</td>
                {extraColumns.map((c) => (
                  <td key={c.header} className="py-1 text-right">{c.values[i]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** A bar row is a link when it can filter the leads list, otherwise a focusable div. */
function BarRowShell({
  href,
  ariaLabel,
  onEnter,
  onLeave,
  children,
}: {
  href?: string;
  ariaLabel: string;
  onEnter: () => void;
  onLeave: () => void;
  children: React.ReactNode;
}) {
  const props = {
    "aria-label": ariaLabel,
    onPointerEnter: onEnter,
    onPointerLeave: onLeave,
    onFocus: onEnter,
    onBlur: onLeave,
    className:
      "grid grid-cols-[8.5rem_1fr] items-center gap-3 rounded-md px-1 py-1.5 outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-slate-400",
  };
  return href ? (
    <Link href={href} {...props}>
      {children}
    </Link>
  ) : (
    <div tabIndex={0} role="img" {...props}>
      {children}
    </div>
  );
}
