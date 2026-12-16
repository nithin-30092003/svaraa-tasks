"use client";

// "Ask AI about Svaraa" icon row (#5). Drop into the footer slot from #2:
//   <AskAiLinks />            inherits text colour from the parent
//   <AskAiLinks size={22} className="text-[#5b2a4e]" />

import { useEffect, useRef, useState } from "react";
import { ASK_AI_PROMPT, ASK_AI_PROVIDERS, providerHref, type AskAiProviderConfig } from "@/data/ask-ai";
import type { AskAiClickEvent, Utm } from "@/data/types";

const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;

function readUtm(): Utm | undefined {
  const params = new URLSearchParams(window.location.search);
  const utm: Utm = {};
  for (const key of UTM_KEYS) {
    const value = params.get(`utm_${key}`);
    if (value) utm[key] = value;
  }
  return Object.keys(utm).length ? utm : undefined;
}

function track(provider: AskAiProviderConfig["id"]) {
  const event: AskAiClickEvent = {
    provider,
    page: window.location.pathname,
    utm: readUtm(),
    timestamp: new Date().toISOString(),
  };
  const body = JSON.stringify(event);
  // sendBeacon survives the page losing focus to the new tab.
  const sent = navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }));
  if (!sent) {
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers / insecure origins without the async clipboard API.
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  }
}

export default function AskAiLinks({
  size = 20,
  className = "",
  prompt = ASK_AI_PROMPT,
}: {
  size?: number;
  className?: string;
  prompt?: string;
}) {
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function showToast(message: string) {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 4000);
  }

  function handleClick(p: AskAiProviderConfig) {
    track(p.id);
    if (!p.buildUrl) {
      // No reliable prefill (Gemini): copy the prompt; the link still opens the app.
      copyText(prompt).then((ok) =>
        showToast(ok ? `Prompt copied, paste it in ${p.name}` : `Couldn't copy, type your question in ${p.name}`),
      );
    }
  }

  return (
    <>
      <ul className={`flex items-center gap-4 ${className}`}>
        {ASK_AI_PROVIDERS.map((p) => {
          const label = `Ask ${p.name} about Svaraa`;
          return (
            <li key={p.id}>
              <a
                href={providerHref(p, prompt)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
                onClick={() => handleClick(p)}
                className="inline-flex rounded transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
              >
                <svg
                  width={size}
                  height={size}
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  fillRule="evenodd"
                  aria-hidden="true"
                >
                  <path d={p.iconPath} />
                </svg>
              </a>
            </li>
          );
        })}
      </ul>
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-900 px-4 py-2 text-sm text-white shadow-lg transition-opacity ${
          toast ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {toast}
      </div>
    </>
  );
}
