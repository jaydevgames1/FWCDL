import { ImageResponse } from '@vercel/og';

export const config = { runtime: 'edge' };

const SB = 'https://phoreasckcqmxcpcseja.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';
const AREDL = 'https://api.aredl.net/v2/api/aredl';
const CYAN = '#00e5ff';

const tierName = (v) => (v >= 90 ? 'Reliable' : v >= 75 ? 'Semi-unreliable' : v >= 60 ? 'Unreliable' : 'Completely unreliable');
const tierColor = (src, v) => (v >= 90 ? (src === 'nan' ? '#22c55e' : '#86efac') : v >= 75 ? '#facc15' : v >= 60 ? '#f97316' : '#ef4444');
const hasPrec = (p) => p != null && p !== '' && !isNaN(parseFloat(p));
const h = (type, style, children) => ({ type, props: { style, children } });

async function load(p) {
  const lr = await fetch(AREDL + '/levels');
  if (!lr.ok) throw new Error('aredl ' + lr.status);
  const d = await lr.json();
  const a = Array.isArray(d) ? d : (d.data || d.levels || []);
  const l = a.find((x) => x && !x.legacy && x.position === p);
  if (!l) return null;
  let rows = [];
  try {
    const cr = await fetch(SB + '/rest/v1/counters?select=source,counter_by,precision,precision_star,reliability,priority,created_at&aredl_level_id=eq.' + encodeURIComponent(l.id), { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
    if (cr.ok) rows = await cr.json();
  } catch (e) {}
  const nan = rows.find((r) => r.source === 'nan') || null;
  const alts = rows.filter((r) => r.source !== 'nan').sort((x, y) => {
    const px = x.priority == null ? 1e6 : x.priority, py = y.priority == null ? 1e6 : y.priority;
    return px - py || y.reliability - x.reliability || Date.parse(x.created_at) - Date.parse(y.created_at);
  });
  const ordered = (nan ? [nan] : []).concat(alts);
  return { level: l, best: ordered[0] || null, prec: ordered.find((r) => hasPrec(r.precision)) || null };
}

function card(kick, name, precText, relText, relColor, byText, accent) {
  const size = name.length > 30 ? 62 : name.length > 20 ? 80 : 100;
  return h('div', { display: 'flex', width: '100%', height: '100%', background: '#000', color: '#ececec' }, [
    h('div', { display: 'flex', width: 18, height: '100%', background: accent }, ''),
    h('div', { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1, padding: '56px 64px' }, [
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, [
        h('div', { display: 'flex', fontSize: 40, color: CYAN, letterSpacing: 4 }, 'FWCDL'),
        h('div', { display: 'flex', fontSize: 22, color: '#8d8d8d', letterSpacing: 3 }, 'FRAME WINDOW COUNTER DEMON LIST'),
      ]),
      h('div', { display: 'flex', flexDirection: 'column' }, [
        h('div', { display: 'flex', fontSize: 30, color: CYAN, letterSpacing: 3 }, kick),
        h('div', { display: 'flex', fontSize: size, lineHeight: 1.05, color: '#ffffff', marginTop: 10, maxHeight: size * 2.2, overflow: 'hidden' }, name),
      ]),
      h('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }, [
        h('div', { display: 'flex', flexDirection: 'column' }, [
          h('div', { display: 'flex', fontSize: 22, color: '#8d8d8d', letterSpacing: 3 }, 'PRECISION SCORE'),
          h('div', { display: 'flex', fontSize: 120, lineHeight: 1, color: CYAN }, precText),
        ]),
        h('div', { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', maxWidth: 480 }, [
          h('div', { display: 'flex', fontSize: 40, color: relColor }, relText),
          h('div', { display: 'flex', fontSize: 28, color: '#b5b5b5', marginTop: 6, textAlign: 'right' }, byText),
        ]),
      ]),
    ]),
  ]);
}

export default async function handler(req) {
  const p = parseInt(new URL(req.url).searchParams.get('p') || '', 10);
  const opts = { width: 1200, height: 630, headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } };
  try {
    if (!(p >= 1 && p <= 100000)) throw new Error('bad level');
    const r = await load(p);
    if (!r) throw new Error('not found');
    const kick = '#' + p + (p <= 150 ? ' ON POINTERCRATE' : ' ON THE AREDL');
    const b = r.best;
    if (!b) return new ImageResponse(card(kick, r.level.name, '---.--', 'No counter yet', '#ef4444', 'Be the first to submit one', '#ef4444'), opts);
    const col = tierColor(b.source, +b.reliability);
    const prec = r.prec ? parseFloat(r.prec.precision).toFixed(2) + (r.prec.precision_star ? '*' : '') : 'N/A';
    return new ImageResponse(card(kick, r.level.name, prec, tierName(+b.reliability), col, (b.source === 'nan' ? 'NaN counter by ' : 'Alternate counter by ') + b.counter_by, col), opts);
  } catch (e) {
    return new ImageResponse(
      h('div', { display: 'flex', width: '100%', height: '100%', background: '#000', color: CYAN, alignItems: 'center', justifyContent: 'center', fontSize: 120, letterSpacing: 8 }, 'FWCDL'),
      { width: 1200, height: 630, headers: { 'Cache-Control': 'public, s-maxage=60' } }
    );
  }
}