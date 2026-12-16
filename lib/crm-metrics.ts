// Dashboard metrics (#10). Every number is computed from leads / activities / clicks:
// nothing is hardcoded. Pure functions, safe on server and client.
import {
  LEAD_SOURCES,
  STAGES,
  type Activity,
  type AskAiClickEvent,
  type AskAiProvider,
  type Lead,
  type LeadSource,
  type Stage,
} from "@/data/types";
import { istDay } from "./crm";

export interface DateRange {
  from: string; // YYYY-MM-DD (IST), "" = open
  to: string;
}

export const inRange = (iso: string, r: DateRange) => {
  const d = istDay(iso);
  return (!r.from || d >= r.from) && (!r.to || d <= r.to);
};

/** Pipeline order, excluding "lost" (a lead can be lost from any stage). */
const RANK: Record<Exclude<Stage, "lost">, number> = {
  new: 0,
  contacted: 1,
  qualified: 2,
  demo_trial: 3,
  early_access_order: 4,
  won: 5,
};
export const FUNNEL_STAGES = STAGES.filter((s): s is Exclude<Stage, "lost"> => s !== "lost");

const rankOf = (s: Stage | undefined) => (s && s !== "lost" ? RANK[s] : -1);

/**
 * Furthest pipeline stage a lead ever reached. Lost leads still count for the
 * stages they passed (from their stage changes, demos and orders), so the funnel
 * and conversion rates aren't flattered by dropping them.
 */
export function furthestRank(lead: Lead, acts: Activity[]): number {
  let r = Math.max(0, rankOf(lead.stage));
  for (const a of acts) {
    if (a.type === "stage_change") r = Math.max(r, rankOf(a.payload.toStage), rankOf(a.payload.fromStage));
    if (a.type === "demo") r = Math.max(r, RANK.demo_trial);
    if (a.type === "order") r = Math.max(r, RANK.early_access_order);
  }
  return r;
}

const pct = (n: number, d: number) => (d ? n / d : null);

/** Outbound reply types that count as "responding" to a lead. */
const RESPONSE_TYPES = new Set(["call", "whatsapp", "email", "demo", "ai_chat"]);

export interface DashboardInput {
  leads: Lead[];
  activities: Activity[];
  clicks: AskAiClickEvent[];
  range: DateRange;
  /** Today in IST (YYYY-MM-DD): the anchor for "new this week" when the range is open-ended. */
  today: string;
}

export function computeDashboard({ leads: allLeads, activities: allActs, clicks: allClicks, range, today }: DashboardInput) {
  // Lead metrics use the cohort of leads created in the range;
  // event counts (signups, clicks) use the event's own timestamp.
  const leads = allLeads.filter((l) => inRange(l.createdAt, range));
  const actsByLead = new Map<string, Activity[]>();
  for (const a of allActs) {
    const list = actsByLead.get(a.leadId);
    if (list) list.push(a);
    else actsByLead.set(a.leadId, [a]);
  }
  const acts = (id: string) => actsByLead.get(id) ?? [];
  const reach = new Map(leads.map((l) => [l.id, furthestRank(l, acts(l.id))]));

  // --- KPI tiles ----------------------------------------------------------
  const weekEnd = range.to && range.to < today ? range.to : today;
  const weekStart = istDay(new Date(Date.parse(`${weekEnd}T00:00:00+05:30`) - 6 * 86_400_000).toISOString());
  const newThisWeek = leads.filter((l) => inRange(l.createdAt, { from: weekStart, to: weekEnd })).length;

  const earlyAccessSignups = allActs.filter((a) => a.type === "early_access" && inRange(a.timestamp, range)).length;

  const reachedDemo = leads.filter((l) => reach.get(l.id)! >= RANK.demo_trial);
  const reachedOrder = reachedDemo.filter((l) => reach.get(l.id)! >= RANK.early_access_order);

  const responseMins: number[] = [];
  for (const l of leads) {
    const created = Date.parse(l.createdAt);
    const first = acts(l.id)
      .filter((a) => a.direction === "out" && a.handledBy !== "system" && RESPONSE_TYPES.has(a.type) && Date.parse(a.timestamp) >= created)
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))[0];
    if (first) responseMins.push((Date.parse(first.timestamp) - created) / 60_000);
  }
  const avgFirstResponseMins = responseMins.length ? responseMins.reduce((s, m) => s + m, 0) / responseMins.length : null;

  // --- Leads by source ----------------------------------------------------
  const bySource = LEAD_SOURCES.map((source) => {
    const ls = leads.filter((l) => l.source === source);
    const n = ls.length;
    return {
      source,
      leads: n,
      qualified: pct(ls.filter((l) => reach.get(l.id)! >= RANK.qualified).length, n),
      demo: pct(ls.filter((l) => reach.get(l.id)! >= RANK.demo_trial).length, n),
      won: pct(ls.filter((l) => l.stage === "won").length, n),
    };
  });

  // --- Funnel: leads that reached each stage, plus how many sit there now --
  const funnel = FUNNEL_STAGES.map((stage) => ({
    stage,
    reached: leads.filter((l) => reach.get(l.id)! >= RANK[stage]).length,
    current: leads.filter((l) => l.stage === stage).length,
  }));
  const lost = leads.filter((l) => l.stage === "lost").length;

  // --- Ask AI clicks by provider ----------------------------------------
  const clicks = allClicks.filter((c) => inRange(c.timestamp, range));
  const providers: AskAiProvider[] = ["chatgpt", "claude", "gemini", "grok", "perplexity"];
  const clicksByProvider = providers.map((provider) => ({ provider, clicks: clicks.filter((c) => c.provider === provider).length }));

  return {
    kpis: {
      totalLeads: leads.length,
      newThisWeek,
      weekStart,
      weekEnd,
      earlyAccessSignups,
      demoToOrder: pct(reachedOrder.length, reachedDemo.length),
      demoCount: reachedDemo.length,
      orderCount: reachedOrder.length,
      avgFirstResponseMins,
      respondedCount: responseMins.length,
    },
    bySource,
    funnel,
    lost,
    clicksByProvider,
    totalClicks: clicks.length,
  };
}

export type Dashboard = ReturnType<typeof computeDashboard>;
export type SourceRow = Dashboard["bySource"][number] & { source: LeadSource };
