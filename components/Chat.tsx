"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
type Props = { sin: { id: string; name: string; tagline: string; accent: string; opener: string } };

export default function Chat({ sin }: Props) {
  const key = `sins:v1:${sin.id}`;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Load history for this sin only.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setMessages(JSON.parse(raw));
    } catch {}
    setLoaded(true);
  }, [key]);

  // Persist after every change (skipped while streaming to avoid churn).
  useEffect(() => {
    if (!loaded || busy) return;
    try { localStorage.setItem(key, JSON.stringify(messages)); } catch {}
  }, [messages, loaded, busy, key]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const history: Msg[] = [...messages, { role: "user", content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const append = (chunk: string) =>
      setMessages((m) => {
        const copy = m.slice();
        copy[copy.length - 1] = { role: "assistant", content: copy[copy.length - 1].content + chunk };
        return copy;
      });
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sin: sin.id, messages: history }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Something went wrong." }));
        append(`*${err.error ?? "Something went wrong."}*`);
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          append(dec.decode(value, { stream: true }));
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") append("*Network error. Check your connection and try again.*");
    } finally {
      setMessages((m) => (m.length && m[m.length - 1].role === "assistant" && !m[m.length - 1].content ? m.slice(0, -1) : m));
      setBusy(false);
      abortRef.current = null;
    }
  }

  function clearChat() {
    if (busy) abortRef.current?.abort();
    if (!window.confirm(`Erase your conversation with ${sin.name}?`)) return;
    setMessages([]);
    try { localStorage.removeItem(key); } catch {}
  }

  const shown: Msg[] = [{ role: "assistant", content: sin.opener }, ...messages];

  return (
    <div className="chat" style={{ ["--accent" as string]: sin.accent }}>
      <header className="chathead">
        <Link href="/" className="back" aria-label="Back to all sins">Back</Link>
        <div className="who">
          <h1>{sin.name}</h1>
          <span>{sin.tagline}</span>
        </div>
        <button className="ghost" onClick={clearChat} disabled={!messages.length}>Clear</button>
      </header>

      <div className="thread" role="log" aria-live="polite">
        {shown.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.content || <span className="typing" aria-label="Typing"><i /><i /><i /></span>}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea
          value={input}
          rows={1}
          maxLength={2000}
          placeholder={`Message ${sin.name}`}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
        />
        {busy ? (
          <button type="button" onClick={() => abortRef.current?.abort()}>Stop</button>
        ) : (
          <button type="submit" disabled={!input.trim()}>Send</button>
        )}
      </form>
    </div>
  );
}
