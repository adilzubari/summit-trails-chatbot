// Vercel serverless function — capture a lead and forward it to a Google Sheet.
// ENV optional: SHEET_WEBHOOK_URL (a Google Apps Script web-app URL). If unset, logs only.

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const { name = '', email = '', message = '' } = req.body || {};
    if (!email) return res.status(400).json({ error: 'email required' });

    const lead = { name, email, message, ts: new Date().toISOString() };

    if (process.env.SHEET_WEBHOOK_URL) {
      await fetch(process.env.SHEET_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead),
      });
    } else {
      console.log('LEAD (no SHEET_WEBHOOK_URL set):', lead);
    }
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'failed to save lead' });
  }
}
