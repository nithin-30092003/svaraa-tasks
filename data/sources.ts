/** Typed access to data/sources.json (#12). Use SOURCES in the Data Sources page (#14). */
import raw from "./sources.json";
import type { LeadSource } from "./types";

export type ConnectionMethod = "webhook" | "api" | "webhook+api" | "internal" | "csv";

export interface DataSource {
  id: string;
  name: string;
  category: string;
  /** The LeadSource a new lead from here gets, or null if it only enriches existing leads. */
  leadSource: LeadSource | null;
  examples: string[];
  method: ConnectionMethod;
  direction: "inbound" | "two-way";
  trigger: string;
  /** Mock endpoint in this app, or null if not built in the mock. */
  endpoint: string | null;
  dataReceived: string[];
  why: string;
  /** "mock" = working mock endpoint in this app; "planned" = documented, not built. */
  status: "mock" | "planned";
}

export const SOURCES = raw.sources as DataSource[];

export const METHOD_LABELS: Record<ConnectionMethod, string> = {
  webhook: "Webhook",
  api: "API",
  "webhook+api": "Webhook + API",
  internal: "Internal event",
  csv: "CSV import",
};
