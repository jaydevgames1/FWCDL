const ROLE_ID = '1576554540814180562';
const SUPABASE_URL = 'https://phoreasckcqmxcpcseja.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('POST only');
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return res.status(500).send('DISCORD_WEBHOOK_URL is not set in Vercel');

  const auth = req.headers.authorization || '';
  if (!/^Bearer .+/.test(auth)) return res.status(401).send('Sign in first');

  // Only real admins may post (same is_admin check the admin page uses)
  const chk = await fetch(SUPABASE_URL + '/rest/v1/rpc/is_admin', {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}'
  });
  if (!chk.ok || (await chk.json()) !== true) return res.status(403).send('Not an admin');

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(400).send('Bad JSON'); } }
  const text = String((body && body.content) || '').trim().slice(0, 1800);
  if (!text) return res.status(400).send('Empty message');

  const r = await fetch(hook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'FWCDL Changelog',
      content: '<@&' + ROLE_ID + '> ' + text,
      // only this one role can ever be pinged, whatever the message says
      allowed_mentions: { parse: [], roles: [ROLE_ID] }
    })
  });
  return r.ok ? res.status(200).send('ok') : res.status(502).send('Discord returned ' + r.status);
};