// Admin-only dead link checker. Put this file at netlify/functions/check-links.js
// POST { urls: [...] } with the admin's Bearer token -> { results: [{ url, state, note }] }
// state: 'ok' | 'dead' | 'warn'
const SUPABASE_URL = 'https://phoreasckcqmxcpcseja.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';
const UA = 'Mozilla/5.0 (compatible; FWCDL-LinkCheck/1.0)';
const MAX_URLS = 15;

function ytId(u) {
  try {
    const x = new URL(u);
    if (x.hostname === 'youtu.be') return x.pathname.slice(1).split('/')[0] || null;
    if (/(^|\.)youtube\.com$/.test(x.hostname)) {
      if (x.searchParams.get('v')) return x.searchParams.get('v');
      const m = x.pathname.match(/\/(embed|shorts|live)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch (e) {}
  return null;
}

async function check(url) {
  if (!/^https:\/\//i.test(url)) return { url, state: 'dead', note: 'Not an https link' };
  try { new URL(url); } catch (e) { return { url, state: 'dead', note: 'Invalid URL' }; }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const id = ytId(url);
    if (id) {
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { signal: ctl.signal, headers: { 'User-Agent': UA } });
      if (r.ok) return { url, state: 'ok', note: '' };
      if (r.status === 404) return { url, state: 'dead', note: 'Video removed or does not exist' };
      if (r.status === 401 || r.status === 403) return { url, state: 'warn', note: 'Private, or embedding is turned off. Open it to check.' };
      return { url, state: 'warn', note: 'YouTube answered ' + r.status };
    }
    let r = await fetch(url, { method: 'HEAD', redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': UA } });
    if ([403, 405, 501].includes(r.status)) r = await fetch(url, { method: 'GET', redirect: 'follow', signal: ctl.signal, headers: { 'User-Agent': UA } });
    if (r.ok) return { url, state: 'ok', note: '' };
    if (r.status === 404 || r.status === 410) return { url, state: 'dead', note: 'Page not found (' + r.status + ')' };
    return { url, state: 'warn', note: 'Server answered ' + r.status };
  } catch (e) {
    if (e && e.name === 'AbortError') return { url, state: 'warn', note: 'Timed out' };
    const code = (e && e.cause && e.cause.code) || '';
    if (code === 'ENOTFOUND') return { url, state: 'dead', note: 'Domain does not exist' };
    return { url, state: 'warn', note: 'Could not connect' };
  } finally {
    clearTimeout(timer);
  }
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'POST only' };
  const auth = event.headers.authorization || event.headers.Authorization || '';
  if (!/^Bearer .+/.test(auth)) return { statusCode: 401, body: 'Sign in first' };

  const chk = await fetch(SUPABASE_URL + '/rest/v1/rpc/is_admin', {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth, 'Content-Type': 'application/json' },
    body: '{}'
  });
  if (!chk.ok || (await chk.json()) !== true) return { statusCode: 403, body: 'Not an admin' };

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch (e) { return { statusCode: 400, body: 'Bad JSON' }; }
  const urls = Array.isArray(body.urls) ? body.urls.map(String).slice(0, MAX_URLS) : [];
  if (!urls.length) return { statusCode: 400, body: 'No urls' };

  const results = await Promise.all(urls.map(check));
  return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ results }) };
};