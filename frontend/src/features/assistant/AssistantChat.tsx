/**
 * "Ask RankUp": the AI assistant chat (docs/features/16-ai-assistant.md).
 *
 * The conversation lives only in this component's memory: nothing is saved,
 * and it's gone when the page closes. Each question sends the conversation so
 * far to our backend, which answers from RankUp's own data: in "basic" mode by
 * itself (no AI, nothing leaves RankUp), in "ai" mode by asking Claude.
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bot, Loader2, MapPin, Send, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { apiGet, apiPost } from "../../api/client";
import type { AssistantStatus, ChatInput, ChatReply } from "../../api/types";
import { useOrigin } from "../../app/OriginContext";

/** How much of the conversation is sent with each question (the backend's limit). */
const MAX_SENT = 12;

const SUGGESTIONS = ["Where can I catch a taxi to Rosebank?", "Which taxi ranks are near me?", "How do taxi ranks work?"];

type Turn = { role: "user"; content: string } | { role: "assistant"; content: string; places: ChatReply["places"] };

export function AssistantChat() {
  const { origin } = useOrigin();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Which mode the assistant is in decides what the privacy note says.
  const status = useQuery({
    queryKey: ["assistant-status"],
    queryFn: ({ signal }) => apiGet<AssistantStatus>("/assistant/status", undefined, signal),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const aiMode = status.data?.mode === "ai";

  const ask = useMutation({
    mutationFn: (body: ChatInput) => apiPost<ChatReply>("/assistant/chat", body),
    onSuccess: (data) => setTurns((t) => [...t, { role: "assistant", content: data.reply, places: data.places }]),
  });

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [turns, ask.isPending]);

  function send(question: string) {
    const text = question.trim();
    if (!text || ask.isPending) return;
    const next: Turn[] = [...turns, { role: "user", content: text }];
    setTurns(next);
    setDraft("");
    // Send the most recent turns, starting with a question (the backend requires it).
    let recent = next.slice(-MAX_SENT);
    while (recent[0]?.role !== "user") recent = recent.slice(1);
    ask.mutate({
      messages: recent.map(({ role, content }) => ({ role, content })),
      ...(origin ? { origin: origin.coords } : {}),
    });
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    send(draft);
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          // A small round button on phones so it never covers what you're reading; labelled on wider screens.
          aria-label="Ask RankUp"
          className="assistant-fab fixed bottom-[4.75rem] right-3 z-[1150] inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full bg-brand-500 font-semibold text-ink-950 shadow-glass transition hover:bg-brand-400 md:bottom-6 md:right-6 md:h-auto md:w-auto md:px-4 md:py-3"
        >
          <Bot className="h-5 w-5" aria-hidden="true" /> <span className="hidden md:inline">Ask RankUp</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="Ask RankUp"
          className="glass-solid fixed inset-x-2 bottom-20 top-20 z-[1150] flex flex-col overflow-hidden rounded-3xl md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[min(600px,calc(100vh-7rem))] md:w-[400px]"
        >
          <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-400/20 text-brand-300">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex-1">
              <h2 className="font-semibold text-white">Ask RankUp</h2>
              <p className="text-xs text-fg-3">
                {aiMode ? "AI assistant for getting around Johannesburg" : "Answers from RankUp's information"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="rounded-xl p-2 text-fg-2 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <p className="rounded-2xl bg-white/[0.04] px-3 py-2 text-xs text-fg-2">
              {aiMode
                ? "AI answers can be wrong. Always confirm the destination with the driver or a rank marshal. Your messages are sent to Anthropic's Claude to answer them; please don't share personal details."
                : "Answers come from RankUp's information, which is still growing and may be incomplete. Always confirm the destination with the driver or a rank marshal. Your messages stay on RankUp and aren't saved."}
            </p>

            {turns.length === 0 && (
              <div className="space-y-2">
                <p className="text-sm text-fg-2">Try asking:</p>
                {SUGGESTIONS.map((suggestion) => (
                  <button key={suggestion} type="button" className="chip block text-left" onClick={() => send(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {turns.map((turn, index) =>
              turn.role === "user" ? (
                <p key={index} className="ml-8 rounded-2xl rounded-br-md bg-brand-500/30 px-3 py-2 text-white">
                  {turn.content}
                </p>
              ) : (
                <div key={index} className="mr-4 space-y-2">
                  {/* Plain text only (no HTML), so a reply can never inject markup. */}
                  <p className="whitespace-pre-line rounded-2xl rounded-bl-md bg-white/[0.06] px-3 py-2 text-fg">
                    {turn.content}
                  </p>
                  {turn.places.length > 0 && (
                    <ul className="flex flex-wrap gap-2">
                      {turn.places.map((place) => (
                        <li key={place.id}>
                          <Link
                            to={`/places/${place.id}`}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-full border border-brand-300/30 bg-brand-400/10 px-3 py-1 text-sm text-brand-200 transition hover:bg-brand-400/20"
                          >
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> {place.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ),
            )}

            {ask.isPending && (
              <p role="status" className="flex items-center gap-2 text-sm text-fg-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Looking that up…
              </p>
            )}
            {ask.isError && (
              <p role="alert" className="rounded-xl bg-danger-400/10 px-3 py-2 text-sm text-danger-300">
                {ask.error.message}
              </p>
            )}
            <div ref={end} />
          </div>

          <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-white/10 p-3">
            <label htmlFor="assistant-input" className="sr-only">
              Your question
            </label>
            <input
              ref={input}
              id="assistant-input"
              value={draft}
              maxLength={1000}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about taxis, ranks, stations…"
              className="input flex-1 rounded-xl px-3 py-2.5"
              autoComplete="off"
            />
            <button type="submit" className="btn-primary px-3" disabled={!draft.trim() || ask.isPending} aria-label="Send">
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          {origin && <p className="px-4 pb-2 text-xs text-fg-3">Answers can use your starting point: {origin.label}.</p>}
        </section>
      )}
    </>
  );
}
