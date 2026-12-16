// Small CRM badges, shared by the leads table, board and lead detail page.
import type { BuyerType, LeadSource, Stage } from "@/data/types";
import { BUYER_TYPE_LABELS, SOURCE_BADGE, SOURCE_LABELS, STAGE_BADGE, STAGE_LABELS, scoreClass } from "@/lib/crm";

export function SourceBadge({ source }: { source: LeadSource }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${SOURCE_BADGE[source]}`}>
      {SOURCE_LABELS[source]}
    </span>
  );
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${STAGE_BADGE[stage]}`}>
      {STAGE_LABELS[stage]}
    </span>
  );
}

export function ScoreBadge({ score }: { score: number }) {
  return (
    <span title="Lead score" className={`inline-flex min-w-8 justify-center rounded px-1.5 py-0.5 text-xs font-semibold tabular-nums ${scoreClass(score)}`}>
      {score}
    </span>
  );
}

export function BuyerTypeText({ type }: { type: BuyerType }) {
  return <>{BUYER_TYPE_LABELS[type]}</>;
}
