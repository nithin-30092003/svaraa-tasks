// Icon, label and colour per activity type, for the lead timeline (#9).
import {
  ArrowRightLeft,
  Bot,
  FileText,
  MessageCircle,
  Mail,
  Phone,
  Presentation,
  Rocket,
  ShoppingBag,
  Sparkles,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import type { ActivityType } from "@/data/types";

export const ACTIVITY_META: Record<ActivityType, { label: string; Icon: LucideIcon; tone: string }> = {
  form: { label: "Form submission", Icon: FileText, tone: "bg-sky-100 text-sky-700" },
  early_access: { label: "Early-access signup", Icon: Rocket, tone: "bg-violet-100 text-violet-700" },
  ask_ai_click: { label: "Ask AI click", Icon: Sparkles, tone: "bg-fuchsia-100 text-fuchsia-700" },
  ai_chat: { label: "AI chat", Icon: Bot, tone: "bg-fuchsia-100 text-fuchsia-700" },
  whatsapp: { label: "WhatsApp", Icon: MessageCircle, tone: "bg-green-100 text-green-700" },
  call: { label: "Call", Icon: Phone, tone: "bg-amber-100 text-amber-700" },
  demo: { label: "Demo", Icon: Presentation, tone: "bg-indigo-100 text-indigo-700" },
  email: { label: "Email", Icon: Mail, tone: "bg-slate-200 text-slate-700" },
  order: { label: "Order", Icon: ShoppingBag, tone: "bg-emerald-100 text-emerald-700" },
  note: { label: "Note", Icon: StickyNote, tone: "bg-yellow-100 text-yellow-700" },
  stage_change: { label: "Stage change", Icon: ArrowRightLeft, tone: "bg-slate-100 text-slate-600" },
};

/** Types a rep can log by hand from the lead page. */
export const LOGGABLE_TYPES: ActivityType[] = ["note", "call", "whatsapp", "email", "demo"];
