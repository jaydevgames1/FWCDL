// Community reliability + FW (frame window) votes and suggestions.
// Needs env vars (Vercel -> Storage -> Upstash Redis adds them): UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
// Optional: FWCDL_ADMIN_TOKEN to read the suggestion queue.
//
// GET  /api/reliability?all=1                 -> { slug: { rel:{avg,n,label}, fw:{med,n} } }
// POST /api/reliability {slug, rel?:1-5, fw?:1-60, note?}   one vote per person per level, re-voting overwrites
// GET  /api/reliability?queue=1  (Authorization: Bearer <admin token>)  -> latest suggestions with notes
const crypto = require('crypto');
const URL_ = process.env.UPSTASH_REDIS_REST_URL, TOK = process.env.UPSTASH_REDIS_REST_TOKEN;

async function pipe(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOK }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).map((x) => { if (x.error) throw new Error(x.error); return x.result; });
}
const send = (res, code, body) => res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8').send(JSON.stringify(body));
const label = (avg, n) => n < 3 ? 'Needs votes' : avg >= 4.5 ? 'Rock solid' : avg >= 3.5 ? 'Reliable' : avg >= 2.5 ? 'Mixed' : avg >= 1.5 ? 'Shaky' : 'Cursed';
const median = (a) => { if (!a.length) return null; a = a.slice().sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

module.exports = async (req, res) => {
  if (!URL_ || !TOK) return send(res, 503, { error: 'Redis env vars missing' });
  const q = req.query || {};
  try {
    if (req.method === 'GET' && q.queue) {
      if (!process.env.FWCDL_ADMIN_TOKEN || req.headers.authorization !== 'Bearer ' + process.env.FWCDL_ADMIN_TOKEN) return send(res, 401, { error: 'no' });
      const [rows] = await pipe([['LRANGE', 'fw:queue', 0, 199]]);
      return send(res, 200, { queue: rows.map((x) => JSON.parse(x)) });
    }

    if (req.method === 'GET') {
      const [slugs] = await pipe([['SMEMBERS', 'fw:index']]);
      const want = q.slug ? [String(q.slug)] : slugs;
      const reads = await pipe(want.flatMap((s) => [['HVALS', 'fw:rel:' + s], ['HVALS', 'fw:fw:' + s]]));
      const out = {};
      want.forEach((s, i) => {
        const rel = reads[i * 2].map(Number), fw = reads[i * 2 + 1].map(Number);
        const avg = rel.length ? rel.reduce((a, b) => a + b, 0) / rel.length : 0;
        out[s] = { rel: { avg: Math.round(avg * 100) / 100, n: rel.length, label: label(avg, rel.length) }, fw: { med: median(fw), n: fw.length } };
      });
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
      return send(res, 200, out);
    }

    if (req.method !== 'POST') return send(res, 405, { error: 'GET or POST' });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const slug = String(b.slug || '').toLowerCase();
    if (!/^[a-z0-9()]{1,80}$/.test(slug)) return send(res, 400, { error: 'bad slug' });
    const rel = b.rel == null ? null : Math.round(Number(b.rel));
    const fw = b.fw == null ? null : Math.round(Number(b.fw));
    if (rel == null && fw == null) return send(res, 400, { error: 'send rel and/or fw' });
    if (rel != null && !(rel >= 1 && rel <= 5)) return send(res, 400, { error: 'rel must be 1-5' });
    if (fw != null && !(fw >= 1 && fw <= 60)) return send(res, 400, { error: 'fw must be 1-60' });
    const note = String(b.note || '').slice(0, 280);

    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const voter = crypto.createHash('sha256').update(ip + '|' + (process.env.FWCDL_SALT || 'fwcdl')).digest('hex').slice(0, 16);
    const [hits] = await pipe([['INCR', 'fw:rl:' + voter], ['EXPIRE', 'fw:rl:' + voter, 60]]);
    if (hits > 20) return send(res, 429, { error: 'slow down' });

    const cmds = [['SADD', 'fw:index', slug]];
    if (rel != null) cmds.push(['HSET', 'fw:rel:' + slug, voter, rel]);
    if (fw != null) cmds.push(['HSET', 'fw:fw:' + slug, voter, fw]);
    if (note || fw != null) cmds.push(['LPUSH', 'fw:queue', JSON.stringify({ t: Date.now(), slug, rel, fw, note })], ['LTRIM', 'fw:queue', 0, 1999]);
    await pipe(cmds);
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { error: String(e.message || e) });
  }
};