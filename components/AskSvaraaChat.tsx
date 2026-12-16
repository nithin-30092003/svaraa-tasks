"use client";

// "Ask Svaraa" chatbot: a floating button and chat panel that answers from the
// content of svaraa.ai (see /api/chat). Other components can open it with
// openAskSvaraa(), e.g. the "Ask our assistant" link in the footer.

import { MessageCircle, Send, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";

const OPEN_EVENT = "ask-svaraa:open";

export function openAskSvaraa(question?: string) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { question } }));
}

type Message = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "What is Svaraa?",
  "How much does it cost?",
  "What happens if my mother falls?",
  "Which languages does it speak?",
];

const GREETING: Message = {
  role: "assistant",
  content:
    "Hi! I can answer questions about Svaraa: the pendant, pricing, early access, safety, privacy and more. What would you like to know?",
};

// --- Tiny formatter: **bold**, "- " bullets, links, emails and phone numbers --
const INLINE = /(\*\*[^*]+\*\*|https?:\/\/[^\s)]+|[\w.+-]+@[\w-]+\.[\w.]+|\+91[\s-]?\d{10})/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const href = part.startsWith("http")
      ? part
      : part.includes("@")
        ? `mailto:${part.replace(/[.,]$/, "")}`
        : `tel:${part.replace(/[\s-]/g, "")}`;
    return (
      <a key={i} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="underline">
        {part}
      </a>
    );
  });
}

function Formatted({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (!bullets.length) return;
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-1 pl-5">
        {bullets.map((b, i) => (
          <li key={i}>{inline(b)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };
  for (const line of text.split("\n")) {
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]);
      continue;
    }
    flush();
    if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>;
}

// --- Component -----------------------------------------------------------------
export default function AskSvaraaChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    const history = messages.filter((m) => m !== GREETING);
    setMessages((m) => [...m, { role: "user", content: text }]);
    setInput("");
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data.answer !== "string") {
        throw new Error(data.error ?? "Something went wrong. Please try again.");
      }
      setMessages((m) => [...m, { role: "assistant", content: data.answer }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  // Open from elsewhere on the page, optionally with a question
  const askRef = useRef(ask);
  useEffect(() => {
    askRef.current = ask;
  });
  useEffect(() => {
    const onOpen = (e: Event) => {
      setOpen(true);
      const q = (e as CustomEvent<{ question?: string }>).detail?.question;
      if (q) askRef.current(q);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, error]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const showSuggestions = messages.length === 1 && !busy;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-svaraa-plum px-5 py-3 text-[15px] font-medium text-white shadow-lg transition hover:bg-svaraa-plum/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-svaraa-plum"
        >
          <MessageCircle className="size-5" aria-hidden />
          Ask Svaraa
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Ask Svaraa"
          className="fixed inset-x-3 bottom-3 z-50 flex h-[min(600px,calc(100dvh-1.5rem))] flex-col overflow-hidden rounded-2xl border border-svaraa-plum/15 bg-white text-svaraa-ink shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]"
        >
          <header className="flex items-center justify-between bg-svaraa-plum px-4 py-3 text-white">
            <div>
              <h2 className="text-[16px] font-semibold leading-tight">Ask Svaraa</h2>
              <p className="text-xs text-white/75">Answers from svaraa.ai</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-full p-1.5 hover:bg-white/15"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-svaraa-cream/60 px-4 py-4" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-svaraa-plum px-3.5 py-2.5 text-[15px] leading-relaxed text-white"
                      : "max-w-[90%] rounded-2xl rounded-bl-sm bg-white px-3.5 py-2.5 text-[15px] leading-relaxed shadow-sm"
                  }
                >
                  {m.role === "user" ? m.content : <Formatted text={m.content} />}
                </div>
              </div>
            ))}

            {showSuggestions && (
              <div className="flex flex-wrap gap-2 pt-1">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => ask(s)}
                    className="rounded-full border border-svaraa-plum/30 bg-white px-3 py-1.5 text-sm text-svaraa-plum hover:bg-svaraa-plum/5"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {busy && (
              <div className="flex justify-start" aria-label="Svaraa is typing">
                <div className="flex gap-1 rounded-2xl rounded-bl-sm bg-white px-4 py-3.5 shadow-sm">
                  {[0, 150, 300].map((d) => (
                    <span
                      key={d}
                      className="size-2 animate-bounce rounded-full bg-svaraa-plum/50"
                      style={{ animationDelay: `${d}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-svaraa-rose/10 px-3 py-2 text-sm text-svaraa-rose">
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex items-end gap-2 border-t border-svaraa-plum/10 bg-white p-3"
          >
            <label htmlFor="ask-svaraa-input" className="sr-only">
              Your question
            </label>
            <textarea
              id="ask-svaraa-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask(input);
                }
              }}
              rows={1}
              maxLength={500}
              placeholder="Ask about Svaraa…"
              className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-neutral-300 px-3 py-2.5 text-[15px] outline-none focus:border-svaraa-plum"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-svaraa-plum text-white disabled:opacity-40"
            >
              <Send className="size-5" aria-hidden />
            </button>
          </form>
          <p className="bg-white px-3 pb-2 text-center text-[11px] text-neutral-500">
            AI answers can be wrong. For emergencies call 112.
          </p>
        </section>
      )}
    </>
  );
}

/** Small text link that opens the chat, for the footer's Ask AI section. */
export function AskSvaraaLink() {
  return (
    <button
      type="button"
      onClick={() => openAskSvaraa()}
      className="mt-3 inline-flex items-center gap-1.5 text-[15px] text-svaraa-plum underline-offset-4 hover:underline"
    >
      <MessageCircle className="size-4" aria-hidden />
      Or ask our assistant
    </button>
  );
}
