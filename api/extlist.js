// FWCDL external list proxy: Impossible Levels List (ill) + Challenge List (cl).
// /api/extlist?l=ill | cl      -> { source, updated, partial, stale, data:[...] }
// /api/extlist?l=cl&debug=1    -> what every upstream answered (raw + slimmed sample)
//
// v2 changes: tolerant field names, partial pages survive, retry, stale-cache fallback,
// JSON errors everywhere, video links normalised, CORS/OPTIONS handled.

const UA = 'Mozilla/5.0 (compatible; FWCDL-Lists/2.0)';
const UP = {
  ill: [
    'https://api.impossiblelevels.com/api/Levels/details',
    'https://api.impossiblelevels.com/api/levels/details',
    'https://api.impossiblelevels.com/api/Levels'
  ],
  cl: ['https://challengelist.gd/api/v2/demons/listed/']
};
const MAX = { ill: 100 };
const FRESH_MS = 30 * 60 * 1000;
const PARTIAL_MS = 2 * 60 * 1000;
const BUDGET_MS = 24000;
const MEM = {}; // survives warm invocations: { ill: {t, source, data}, cl: {...} }

const pick = (o, ...ks) => { for (const k of ks) if (o && o[k] != null) return o[k]; return null; };
const arr = (j) => (Array.isArray(j) ? j : (j && (j.data || j.levels || j.demons || j.items)) || []);
const json = (res, code, body) => res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8').send(JSON.stringify(body));
const nm = (o) => (o == null ? null : typeof o === 'object' ? (o.name || o.username || o.global_name || o.playerName || o.player || null) : String(o));

async function get(url, until, tries = 2) {
  let err;
  for (let i = 0; i < tries; i++) {
    const left = until - Date.now();
    if (left < 1500) break;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), Math.min(12000, left));
    try {
      const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'application/json' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      err = e;
      if (/HTTP 4\d\d/.test(String(e.message))) break; // retrying a 404 is pointless
    } finally { clearTimeout(t); }
  }
  throw err || new Error('ran out of time');
}

// Any YouTube flavour -> one canonical watch URL, so the site can embed them all the same way.
function video(u) {
  if (!u) return null;
  u = String(u).trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  const m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#]*&)?v=))([\w-]{11})/i);
  return m ? 'https://www.youtube.com/watch?v=' + m[1] : u;
}

// ILL: { level:{id,name,rank,levelId,uploader,showcaseLink,levelPoints,visible,selectedWrRecordId}, records:[...] }
function slimIll(x) {
  const l = x && (x.level || x);
  if (!l) return null;
  const rank = Number(pick(l, 'rank', 'position', 'placement'));
  if (!isFinite(rank) || l.visible === false || l.hidden === true) return null;
  const recs = Array.isArray(x.records) ? x.records : [];
  const wr = recs.find((r) => r.id != null && r.id === l.selectedWrRecordId)
    || recs.slice().sort((a, b) => (b.runLength || 0) - (a.runLength || 0))[0] || null;
  const gdRaw = String(pick(l, 'levelId', 'level_id', 'gdId') || '');
  const pts = pick(l, 'levelPoints', 'points');
  const cr = Array.from(new Set([].concat(pick(l, 'creators', 'creator', 'uploader') || []).map(nm).filter(Boolean)));
  return {
    id: l.id, position: rank, name: l.name,
    level_id: /^\d+$/.test(gdRaw) ? parseInt(gdRaw, 10) : null,
    creators: cr,
    verifier: wr ? nm(pick(wr, 'player', 'playerName', 'user')) : null,
    video: video((wr && (wr.videoUrl || wr.video)) || l.showcaseLink),
    tags: [],
    points: pts != null && isFinite(pts) ? Math.round(pts * 100) / 100 : null
  };
}

// CL (pointercrate): { id, position, name, video, publisher:{name}, verifier:{name}, level_id, fps, hidden }
function slimCl(x) {
  if (!x || x.hidden === true || x.position == null) return null;
  return {
    id: x.id, position: x.position, name: x.name, level_id: x.level_id || null,
    creators: x.publisher && x.publisher.name ? [x.publisher.name] : [],
    verifier: nm(x.verifier),
    video: video(x.video),
    tags: x.fps ? ['FPS ' + x.fps] : [],
    points: null
  };
}

// CL is paged pointercrate-style. A page failing half way no longer throws the pages we already have away.
async function read(base, paged, until) {
  const seen = new Set();
  let out = [], after = 0, partial = false;
  for (let i = 0; i < 30; i++) {
    if (Date.now() > until - 1500) { partial = true; break; }
    const url = paged ? base + (base.includes('?') ? '&' : '?') + 'limit=100&after=' + after : base;
    let j;
    try { j = arr(await get(url, until)); }
    catch (e) { if (!out.length) throw e; partial = true; break; }
    const fresh = j.filter((x) => {
      const k = x && x.id != null ? 'i' + x.id : x && x.position != null ? 'p' + x.position : JSON.stringify(x);
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    if (!fresh.length) break;
    out = out.concat(fresh);
    const last = j[j.length - 1];
    if (!paged || !last || last.position == null) break;
    after = last.position;
  }
  return { rows: out, partial };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'GET only' });

  const q = req.query || {};
  const k = String(q.l || '');
  const bases = UP[k];
  if (!bases) return json(res, 400, { error: 'Unknown list "' + k + '". Use l=ill or l=cl.' });
  const debug = !!q.debug;
  const slim = k === 'ill' ? slimIll : slimCl;
  const until = Date.now() + BUDGET_MS;

  const hit = MEM[k];
  if (hit && !debug && Date.now() - hit.t < (hit.partial ? PARTIAL_MS : FRESH_MS)) {
    res.setHeader('X-FWCDL-Cache', 'hit');
    res.setHeader('Cache-Control', hit.partial ? 'public, s-maxage=60' : 'public, s-maxage=1800, stale-while-revalidate=86400');
    return json(res, 200, { source: hit.source, updated: hit.t, partial: hit.partial, stale: false, data: hit.data });
  }

  const log = [];
  for (const base of bases) {
    if (Date.now() > until - 1500) break;
    try {
      const { rows, partial } = await read(base, k === 'cl', until);
      const data = rows.map(slim).filter(Boolean).filter((x) => !MAX[k] || x.position <= MAX[k]).sort((a, b) => a.position - b.position);
      log.push({ url: base, ok: true, raw: rows.length, kept: data.length, partial, rawSample: rows[0] || null, sample: data[0] || null });
      if (data.length && !debug) {
        if (partial && hit && !hit.partial && hit.data.length > data.length) break;
        MEM[k] = { t: Date.now(), source: base, data, partial };
        res.setHeader('Cache-Control', partial ? 'public, s-maxage=60' : 'public, s-maxage=1800, stale-while-revalidate=86400');
        return json(res, 200, { source: base, updated: MEM[k].t, partial, stale: false, data });
      }
    } catch (e) { log.push({ url: base, ok: false, error: String(e.message || e) }); }
  }

  if (debug) return json(res, 200, { tried: log });
  if (hit) { // upstream is down: an old list beats an empty page
    res.setHeader('X-FWCDL-Cache', 'stale');
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    return json(res, 200, { source: hit.source, updated: hit.t, partial: hit.partial, stale: true, data: hit.data });
  }
  res.setHeader('Cache-Control', 'no-store');
  return json(res, 502, { error: 'Could not reach the ' + k.toUpperCase() + ' API.', tried: log.map((l) => ({ url: l.url, ok: l.ok, error: l.error })) });
};