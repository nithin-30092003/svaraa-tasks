// Task 2 mock CRM. Leads table + pipeline board land here in #8 (T2-A).
import seed from "@/data/seed.json";
import type { SeedData } from "@/data/types";

const data = seed as unknown as SeedData;

export default function CrmPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Svaraa CRM</h1>
      <p className="mt-2 text-neutral-600">
        {data.leads.length} leads, {data.activities.length} activities loaded from /data/seed.json
      </p>
    </main>
  );
}
