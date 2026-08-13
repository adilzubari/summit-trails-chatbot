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

// naive per-instance rate limit (fine for a demo; use Vercel KV for production)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const rec = hits.get(ip) || { count: 0, ts: now };
  if (now - rec.ts > 60_000) { rec.count = 0; rec.ts = now; }
  rec.count++;
  hits.set(ip, rec);
  return rec.count > 15; // max 15 messages/min per IP
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ip = (req.headers['x-forwarded-for'] || 'anon').split(',')[0];
  if (limited(ip)) return res.status(429).json({ reply: "You're going a bit fast — give me a moment and try again." });

  try {
    const { messages = [] } = req.body || {};
    const trimmed = messages.slice(-8); // keep context small = cheap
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
