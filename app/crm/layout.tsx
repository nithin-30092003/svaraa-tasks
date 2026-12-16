import Link from "next/link";
import CrmNav from "@/components/crm/CrmNav";

export const metadata = { title: "Svaraa CRM" };

export default function CrmLayout({ children }: LayoutProps<"/crm">) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center gap-8 px-6 py-3">
          <Link href="/crm" className="font-semibold tracking-tight">
            Svaraa <span className="font-normal text-slate-500">CRM</span>
          </Link>
          <CrmNav />
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] px-6 py-6">{children}</div>
    </div>
  );
}
