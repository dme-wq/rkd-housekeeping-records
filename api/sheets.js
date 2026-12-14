/**
 * Optional Vercel Serverless Proxy for Google Apps Script.
 * Active when GAS_WEBAPP_URL is set in Vercel Project Environment Variables.
 * Lets the frontend sync cleanly without exposing the Apps Script URL in client bundles.
 */
async function readRawBody(req) {
  if (typeof req.body === 'string') return req.body;
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyEwsBdZkFh8uxbPYr1d59q-YGWsPx1BtKsSiGUUanGECuIJtgpHxBjxKTRM-AULLIWZA/exec';

export default async function handler(req, res) {
  const gasUrl = (
    process.env.GAS_WEBAPP_URL ||
    process.env.VITE_GAS_WEBAPP_URL ||
    DEFAULT_GAS_WEBAPP_URL
  ).trim();

  if (!gasUrl) {
    return res.status(200).json({
      ok: false,
      configured: false,
      error: 'GAS_WEBAPP_URL is not set on Vercel.',
    });
  }

  try {
    if (req.method === 'GET') {
      const action = (req.query && req.query.action) || 'getData';
      if (action === 'status') {
        return res.status(200).json({ ok: true, configured: true });
      }
      const sep = gasUrl.includes('?') ? '&' : '?';
      const upstream = await fetch(
        `${gasUrl}${sep}action=${encodeURIComponent(String(action))}&_t=${Date.now()}`,
        {
          method: 'GET',
          redirect: 'follow',
        }
      );
      const text = await upstream.text();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(upstream.status).send(text);
    }

    if (req.method === 'POST') {
      const bodyStr = (await readRawBody(req)) || '{}';
      const upstream = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        redirect: 'follow',
        body: bodyStr,
      });
      const text = await upstream.text();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.status(upstream.status).send(text);
    }

    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err && err.message ? err.message : 'Failed to reach Google Apps Script.',
    });
  }
}
