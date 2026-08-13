# Summit Trails — AI Website Chatbot 💬

A production-style **AI support agent** embedded on a business website. It answers customer
questions **grounded on the company's real content** (tours, prices, refund policy), stays on-brand,
and **captures leads** straight to a Google Sheet when a visitor shows intent.

> Portfolio demo by **Muhammad Adil** — Principal Software Engineer, Engineer of the Year 2023.
> Built to show what a chatbot gig actually ships: not a toy, but a bot that holds up with real,
> messy customer questions.

**🔗 Live demo:** https://summit-trails-chatbot.vercel.app
**▶ Watch (60s):** _add your Loom/YouTube link_

![demo](docs/demo.gif)

## What it does
- Answers only from Summit Trails' knowledge (tours, pricing, booking, refund policy).
- Says "I'm not sure, let me connect you to the team" instead of guessing — then captures the lead.
- On-brand, concise replies (2–4 sentences), suggests relevant tours.
- Lead capture (name + email) → Google Sheet.
- Cheap + safe: `gpt-4o-mini`, short context window, per-IP rate limiting, capped tokens.

## Stack
- Static landing page + chat widget — plain HTML/CSS/JS (`public/index.html`), no build step.
- Two Vercel serverless functions — `api/chat.js` (grounded chat) and `api/lead.js` (lead capture).
- OpenAI Chat Completions.

## Run / deploy
```bash
# local
npm i -g vercel
vercel dev            # opens on localhost:3000

# deploy
vercel                # preview
vercel --prod         # production
```
Set env vars in Vercel (or a local `.env`):
- `OPENAI_API_KEY` — required
- `SHEET_WEBHOOK_URL` — optional (a Google Apps Script web-app URL). Without it, leads are logged.

## How grounding works
The business facts live in a single system prompt in `api/chat.js`. The model is instructed to
answer only from those facts and to defer to a human when it can't. For larger knowledge bases,
swap this for retrieval (RAG) — see the companion repo **summit-trails-assistant**.

## Work with me
Available for AI chatbot builds on [Fiverr (lughut)](https://www.fiverr.com/lughut) ·
adilzubari852@gmail.com · [LinkedIn](https://www.linkedin.com/in/m-adil-kamboh)

## Notes
Summit Trails is a fictional business created for this demonstration.
