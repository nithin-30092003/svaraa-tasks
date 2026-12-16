// Task 1 host page: the site footer (#2) with the "Ask AI about Svaraa" icon row (#5)
// and the "Ask Svaraa" chatbot that answers from the content of svaraa.ai.
import AskAiLinks from "@/components/AskAiLinks";
import AskSvaraaChat, { AskSvaraaLink } from "@/components/AskSvaraaChat";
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
      <SiteFooter
        askAi={
          <>
            <AskAiLinks size={24} className="text-svaraa-ink" />
            <AskSvaraaLink />
          </>
        }
      />
      <AskSvaraaChat />
    </div>
  );
}
