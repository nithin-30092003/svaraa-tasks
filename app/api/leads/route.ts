/**
 * GET /api/leads
 * Current CRM state: the seed data plus anything the mock webhooks added since
 * the server started. Lets the CRM UI show leads created by "Send test event".
 */
import { connection } from "next/server";
import { getStore } from "@/lib/store";

export async function GET() {
  await connection(); // always read live state, never prerender
  const { leads, activities } = getStore();
  return Response.json({ leads, activities });
}
