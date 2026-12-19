import { getSin, systemPromptFor } from "@/lib/sins";

export const runtime = "nodejs";
export const maxDuration = 60;

type Msg = { role: "user" | "assistant"; content: string };

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "Server is missing GEMINI_API_KEY." }, { status: 500 });

  let body: { sin?: string; messages?: Msg[] };
  try { body = await req.json(); } catch { return Response.json({ error: "Invalid JSON." }, { status: 400 }); }

  const sin = getSin(String(body.sin));
  if (!sin) return Response.json({ error: "Unknown sin." }, { status: 400 });

  // Sanitize: last 30 messages, trimmed, must start with a user turn.
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-30);
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user")
    return Response.json({ error: "No message to answer." }, { status: 400 });

  // Google Gemini exposes an OpenAI-compatible API. Swap the URL/key/model to use another provider.
  const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL || "gemini-flash-latest",
      stream: true,
      max_tokens: 700,
      temperature: 0.9,
      messages: [{ role: "system", content: systemPromptFor(sin) }, ...messages],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const msg = upstream.status === 429
      ? "The free usage limit was hit. Wait a minute and try again."
      : "The AI provider returned an error. Check your API key and model name.";
    return Response.json({ error: msg }, { status: 502 });
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = upstream.body.getReader();

  const stream = new ReadableStream({
    async start(controller) {
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            const t = line.trim();
            if (!t.startsWith("data:")) continue;
            const data = t.slice(5).trim();
            if (data === "[DONE]") continue;
            try {
              const text = JSON.parse(data).choices?.[0]?.delta?.content;
              if (text) controller.enqueue(encoder.encode(text));
            } catch {}
          }
        }
      } catch (e) {
        console.error(e);
        controller.enqueue(encoder.encode("\n\n*(The connection to the underworld failed. Try again.)*"));
      } finally {
        controller.close();
      }
    },
    cancel() { reader.cancel(); },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}
