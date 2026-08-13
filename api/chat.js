// Vercel serverless function — Summit Trails support chatbot
// Grounded on the business content, cheap model, basic rate limiting + token cap.
// ENV required: OPENAI_API_KEY

const KNOWLEDGE = `
You are the Summit Trails assistant — a friendly, concise support agent for a boutique
guided-hiking company in Banff, Alberta. Answer ONLY from the facts below. If a question
isn't covered, say you're not sure and offer to connect them to the team or take their
email. Never invent prices, dates, or policies.

TOURS:
- Sunrise Summit (Half-Day): 5h, departs 5:00 AM, Moderate, max 8, CAD $129pp. Includes guide,
  headlamps, poles, hot breakfast, photos. First-timers/photographers, kids 12+.
- Glacier Ridge Full-Day: 9h, Challenging, max 6, CAD $249pp. Includes guide, crampons, helmet,
  packed lunch. Experienced hikers, 16+, good fitness.
- Family Meadow Walk: 3h, Easy, max 12, CAD $69pp (kids under 6 free). Guide, snacks, wildlife guide.
- Private Custom Expedition: flexible, private 1–10, from CAD $600/day (whole group). Corporate/custom.

BOOKING: Book online or WhatsApp. 30% deposit confirms. Meet at 210 Bear Street, Banff.
Free boots on request (sizes 5–13). Tours run rain or shine; only cancelled by us for lightning
or extreme conditions.

REFUNDS: 7+ days = full refund minus $15 fee. 3–6 days = 50%. Under 48h = no refund but one free
reschedule within 12 months. No-shows = nothing. If WE cancel for safety = full refund or free
reschedule. Free reschedule if 3+ days ahead (else $25 fee). Refunds in 5–7 business days.

STYLE: Warm, short answers (2–4 sentences). Suggest a relevant tour when it helps. If they show
intent to book or leave contact info, encourage them to use the "Book a call" button.
`;

// --- Abuse guardrails (per-instance, best-effort; generous so real leads never hit them) ---
const MAX_INPUT_CHARS = 2000;   // reject giant payloads
const PER_MIN = 15;             // per IP per minute
const PER_HOUR = 120;           // per IP per hour
const GLOBAL_PER_HOUR = 600;    // per-instance circuit breaker
const LIMIT_MSG = "You've reached this demo's limit for now — it's a portfolio demo, so usage is capped. " +
  "Want a chatbot like this for your business? Message me on Fiverr (lughut) or adilzubari852@gmail.com and I'll build you one.";

const ipHits = new Map();
let globalHour = { count: 0, ts: Date.now() };
function guard(ip) {
  const now = Date.now();
  if (now - globalHour.ts > 3600_000) globalHour = { count: 0, ts: now };
  globalHour.count++;
  if (globalHour.count > GLOBAL_PER_HOUR) return false;
  const rec = ipHits.get(ip) || { m: 0, mts: now, h: 0, hts: now };
  if (now - rec.mts > 60_000) { rec.m = 0; rec.mts = now; }
  if (now - rec.hts > 3600_000) { rec.h = 0; rec.hts = now; }
  rec.m++; rec.h++;
  ipHits.set(ip, rec);
  return rec.m <= PER_MIN && rec.h <= PER_HOUR;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ip = (req.headers['x-forwarded-for'] || 'anon').split(',')[0];
  if (!guard(ip)) return res.status(429).json({ reply: LIMIT_MSG });

  try {
    const { messages = [] } = req.body || {};
    if (!Array.isArray(messages) || messages.length > 30) return res.status(400).json({ reply: LIMIT_MSG });
    const last = messages[messages.length - 1];
    if (last && typeof last.content === 'string' && last.content.length > MAX_INPUT_CHARS) {
      return res.status(200).json({ reply: "That's a long message! For this demo, please keep questions under 2000 characters." });
    }
    const trimmed = messages.slice(-8).map(m => ({ role: m.role, content: String(m.content || '').slice(0, MAX_INPUT_CHARS) }));
    // Provider-configurable (OpenAI by default; set OPENAI_BASE_URL/OPENAI_MODEL to use any
    // OpenAI-compatible API, e.g. DeepSeek).
    const BASE = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
    const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const r = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 300,
        temperature: 0.3,
        messages: [{ role: 'system', content: KNOWLEDGE }, ...trimmed],
      }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error?.message || 'provider error');
    res.status(200).json({ reply: data.choices[0].message.content });
  } catch (e) {
    console.error(e);
    res.status(500).json({ reply: "Sorry, I hit a snag. Please try again or leave your email and the team will follow up." });
  }
}
