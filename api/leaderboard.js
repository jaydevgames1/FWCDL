const SB = 'https://phoreasckcqmxcpcseja.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';
const AREDL = 'https://api.aredl.net/v2/api/aredl';
const SITE = process.env.SITE_URL || 'https://fwcdl.com';

const tier = (v) => (v >= 90 ? 'rel' : v >= 75 ? 'semi' : v >= 60 ? 'unrel' : 'bad');
const MULT = { rel: 1, semi: 0.6, unrel: 0.25, bad: 0 };
const hasPrec = (p) => p != null && p !== '' && !isNaN(parseFloat(p));
// keep in sync with C.counterPts in config.js
const pts = (r, pos) => {
  const base = r.source === 'nan' ? 75 : 60;
  const bonus = pos != null && pos <= 150 ? Math.round((151 - pos) / 3) : 0;
  const full = (Array.isArray(r.windows) && r.windows.length ? 10 : 0) + (hasPrec(r.precision) ? 5 : 0);
  return Math.round((base + bonus + full) * MULT[tier(+r.reliability)]);
};
const RANKS = [['Sorcerer', 30000],['Magus', 29000],['Alchemist', 28000],['Conjurer', 27000],['Acolyte', 26000],['Trailblazer', 25000],['Admiral', 24000],['Skipper', 23000],['Oracle', 22000],['Deity', 21000],['Lord', 20000],['Warden', 19000],['Marshal', 18000],['Overlord', 17000],['Savant', 16000],['Prodigy', 15000],['Connoisseur', 14000],['Shihan', 13000],['Artisman', 12000],['Sensei', 11000],['Sage', 10000],['Craftsman', 9000],['Maestro', 8000],['Mythic', 7000],['Legend', 6000], ['Excellence', 5000], ['Virtuoso', 4000], ['Adept', 3000],['Proficient', 2000], ['Master', 1000], ['Expert', 500], ['Skilled', 250], ['Apprentice', 100], ['Rookie', 0]];
// these were all researched and found on google under synonyms for master and i dont know why i did it but i did it anyway
const rankOf = (s) => (RANKS.find((x) => s >= x[1]) || ['Rookie'])[0];
const clean = (s) => String(s).replace(/[\[\]()* _~`|>\\]/g, '');

async function allCounters() {
  let out = [], from = 0;
  for (;;) {
    const r = await fetch(SB + '/rest/v1/counters?select=aredl_level_id,source,counter_by,precision,reliability,windows', {
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Range-Unit': 'items', Range: from + '-' + (from + 999) }
    });
    if (!r.ok) throw new Error('counters ' + r.status);
    const j = await r.json();
    out = out.concat(j);
    if (j.length < 1000) break;
    from += 1000;
  }
  return out;
}

async function build() {
  const [lr, rows] = await Promise.all([fetch(AREDL + '/levels').then((r) => r.json()), allCounters()]);
  const lv = Array.isArray(lr) ? lr : (lr.data || lr.levels || []);
  const pos = {};
  lv.forEach((l) => { if (l && !l.legacy && l.position != null) pos[l.id] = l.position; });
  const m = {};
  rows.forEach((r) => {
    const k = String(r.counter_by || '').trim().toLowerCase();
    if (!k) return;
    const c = m[k] || (m[k] = { name: String(r.counter_by).trim(), s: 0, n: 0, nan: 0 });
    c.s += pts(r, pos[r.aredl_level_id]); c.n++; if (r.source === 'nan') c.nan++;
  });
  const top = Object.values(m).sort((a, b) => b.s - a.s || b.n - a.n || a.name.localeCompare(b.name)).slice(0, 15);
  const medal = ['🥇', '🥈', '🥉'];
  const desc = top.map((c, i) =>
    (medal[i] || '**' + (i + 1) + '.**') + ' [' + clean(c.name) + '](' + SITE + '/creator#' + encodeURIComponent(c.name) + ') · **' + c.s + '** pts · ' +
    rankOf(c.s) + ' · ' + c.n + ' counter' + (c.n === 1 ? '' : 's') + (c.nan ? ' (' + c.nan + ' NaN)' : '')
  ).join('\n') || 'No counters yet.';
  return {
    username: 'FWCDL Leaderboard',
    embeds: [{
      title: '🏆 Counter Leaderboard', url: SITE + '/creator', description: desc, color: 0x00e5ff,
      footer: { text: 'Reliability points · updates automatically' }, timestamp: new Date().toISOString()
    }],
    allowed_mentions: { parse: [] }
  };
}

const SVC = process.env.SUPABASE_SERVICE_KEY;
const sh = () => ({ apikey: SVC, Authorization: 'Bearer ' + SVC });
async function getMsg() {
  const r = await fetch(SB + '/rest/v1/site_state?key=eq.lb_message_id&select=value', { headers: sh() });
  if (!r.ok) return null;
  const j = await r.json();
  return (j[0] && j[0].value) || null;
}
async function setMsg(id) {
  await fetch(SB + '/rest/v1/site_state', {
    method: 'POST',
    headers: { ...sh(), 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ key: 'lb_message_id', value: String(id), updated_at: new Date().toISOString() })
  });
}

module.exports = async (req, res) => {
  const hook = process.env.DISCORD_LEADERBOARD_WEBHOOK_URL;
  if (!hook || !SVC) return res.status(500).send('Set DISCORD_LEADERBOARD_WEBHOOK_URL and SUPABASE_SERVICE_KEY in Vercel');
  const auth = req.headers.authorization || '';
  const isCron = process.env.CRON_SECRET && auth === 'Bearer ' + process.env.CRON_SECRET;
  if (!isCron) {
    if (!/^Bearer .+/.test(auth)) return res.status(401).send('Unauthorized');
    const chk = await fetch(SB + '/rest/v1/rpc/is_admin', { method: 'POST', headers: { apikey: KEY, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
    if (!chk.ok || (await chk.json()) !== true) return res.status(403).send('Not an admin');
  }
  try {
    const body = JSON.stringify(await build());
    const H = { 'Content-Type': 'application/json' };
    let id = await getMsg();
    if (id) {
      const r = await fetch(hook + '/messages/' + id, { method: 'PATCH', headers: H, body });
      if (r.ok) return res.status(200).send('updated');
      if (r.status !== 404) return res.status(502).send('Discord returned ' + r.status);
    }
    const r = await fetch(hook + (hook.includes('?') ? '&' : '?') + 'wait=true', { method: 'POST', headers: H, body });
    if (!r.ok) return res.status(502).send('Discord returned ' + r.status);
    await setMsg((await r.json()).id);
    return res.status(200).send('posted');
  } catch (e) {
    return res.status(500).send(String(e.message || e));
  }
};