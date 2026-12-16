// /crm/dashboard: sources, funnel, conversion (#10).
import { connection } from "next/server";
import { Suspense } from "react";
import Dashboard from "@/components/crm/Dashboard";
import { getClicks } from "@/lib/ask-ai-clicks";
import { istDay } from "@/lib/crm";
import { getActivities, getLeads } from "@/lib/crm-data";

export const metadata = { title: "Dashboard · Svaraa CRM" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-[600px] animate-pulse rounded-lg bg-slate-100" />}>
      <LiveDashboard />
    </Suspense>
  );
}

async function LiveDashboard() {
  // Ask AI clicks change at runtime (POST /api/track), so read them per request.
  await connection();
  return (
    <Dashboard
      leads={getLeads()}
      activities={getActivities()}
      clicks={getClicks()}
      today={istDay(new Date().toISOString())}
    />
  );
}
