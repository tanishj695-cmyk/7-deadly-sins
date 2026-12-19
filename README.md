# The 7 Deadly Sins

Private DM chats with Pride, Lust, Greed, Envy, Wrath, Gluttony and Sloth. Each answers in its own voice, streamed live. Next.js (App Router) + TypeScript, deployable to Vercel.

## How it works
- `lib/sins.ts` holds all seven personalities (one system prompt each) plus shared safety rules. Edit it to change any voice.
- `app/api/chat/route.ts` calls Google Gemini's free, OpenAI-compatible API server-side and streams text back. The API key never reaches the browser.
- `components/Chat.tsx` stores each sin's history in `localStorage` under its own key, so every DM survives a refresh. History is per browser, with no accounts.

## Environment variables
| Name | Required | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | yes | Free, no card: https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | no | Defaults to `gemini-flash-latest` |

## Run locally
```bash
npm install
cp .env.example .env.local   # then add your key
npm run dev                  # http://localhost:3000
```

## Deploy to Vercel
1. Push this folder to a Git repository.
2. In Vercel, choose **Add New > Project** and import the repo. The Next.js preset is detected automatically.
3. Under **Environment Variables**, add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`).
4. Deploy.

## Notes
- Costs nothing: Gemini's free tier needs no card, and Vercel's Hobby plan is free for personal projects. Free limits are small and can change, so a busy site may hit them (the chat shows a message when it does).
- To use another provider, change the URL, key and model in `app/api/chat/route.ts`; it uses the standard OpenAI chat format.
- The chat route sends only the last 30 messages and caps each at 2,000 characters. There is no rate limiting, so consider adding one (for example Vercel KV or Upstash) before sharing the URL widely.
