// if you're reading this, this is an extension of what i wrote in config.js, but i'm editing the vscode auto ai comments to what I would put so it sounds human 
const ROLE_ID = '1576554540814180562';
const SUPABASE_URL = 'https://phoreasckcqmxcpcseja.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'POST only' };
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return { statusCode: 500, body: 'DISCORD_WEBHOOK_URL is not set on Netlify' };

  const auth = event.headers.authorization || event.headers.Authorization || '';
  if (!/^Bearer .+/.test(auth)) return { statusCode: 401, body: 'Sign in first' };

  // Only real admins may post (same is_admin check the admin page uses)
  const chk = await fetch(SUPABASE_URL + '/rest/v1/rpc/is_admin', {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}'
  });
  if (!chk.ok || (await chk.json()) !== true) return { statusCode: 403, body: 'Not an admin' };

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return { statusCode: 400, body: 'Bad JSON' }; }
  const text = String(body.content || '').trim().slice(0, 1800);
  if (!text) return { statusCode: 400, body: 'Empty message' };

  const res = await fetch(hook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'FWCDL Changelog',
      content: '<@&' + ROLE_ID + '> ' + text,
      // only this one role can ever be pinged, whatever the message says
      allowed_mentions: { parse: [], roles: [ROLE_ID] }
    })
  });
  return res.ok ? { statusCode: 200, body: 'ok' } : { statusCode: 502, body: 'Discord returned ' + res.status };
};