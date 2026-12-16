// Task 1 host page. #2 (T1-A) builds the footer, #5 (T1-B) fills the Ask AI slot:
// pass the icon row as <SiteFooter askAi={<AskAiLinks />} />.
import { SiteFooter } from "@/components/site/SiteFooter";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-24">
        <p className="text-sm uppercase tracking-[0.2em] text-neutral-500">Svaraa</p>
        <h1 className="mt-3 text-4xl font-semibold">
          An AI-powered, voice-first wearable for older adults and their families.
        </h1>
      </main>
      <SiteFooter />
    </div>
  );
}
