const SB = 'https://phoreasckcqmxcpcseja.supabase.co';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0';
const AREDL = 'https://api.aredl.net/v2/api/aredl';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tierName = (v) => (v >= 90 ? 'Reliable' : v >= 75 ? 'Semi-unreliable' : v >= 60 ? 'Unreliable' : 'Completely unreliable');
const tierColor = (src, v) => (v >= 90 ? (src === 'nan' ? '#22c55e' : '#86efac') : v >= 75 ? '#facc15' : v >= 60 ? '#f97316' : '#ef4444');
const hasPrec = (p) => p != null && p !== '' && !isNaN(parseFloat(p));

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

module.exports = async (req, res) => {
  const p = parseInt(String((req.query && req.query.p) || ''), 10);
  if (!(p >= 1 && p <= 100000)) { res.statusCode = 302; res.setHeader('Location', '/list'); return res.end(); }
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'fwcdl.com';
  const origin = 'https://' + host;
  let title = 'FWCDL – Frame Window Counter Demon List';
  let desc = 'Frame window counters for Geometry Dash\'s hardest levels: precision scores, frame window tables and reliability ratings.';
  let color = '#00e5ff';
  try {
    const r = await load(p);
    if (r) {
      title = '#' + p + ' ' + r.level.name + ' – FWCDL';
      const bits = [];
      if (r.prec) bits.push('Precision ' + parseFloat(r.prec.precision).toFixed(2) + (r.prec.precision_star ? '*' : '') + ' σ/s');
      if (r.best) {
        bits.push(tierName(+r.best.reliability));
        bits.push((r.best.source === 'nan' ? 'NaN' : 'Alternate') + ' counter by ' + r.best.counter_by);
        color = tierColor(r.best.source, +r.best.reliability);
      } else bits.push('No frame window counter yet');
      desc = bits.join(' · ');
    }
  } catch (e) {}
  const url = origin + '/l/' + p;
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<title>' + esc(title) + '</title>' +
    '<meta name="description" content="' + esc(desc) + '">' +
    '<meta property="og:title" content="' + esc(title) + '">' +
    '<meta property="og:description" content="' + esc(desc) + '">' +
    '<meta property="og:type" content="website">' +
    '<meta property="og:site_name" content="FWCDL">' +
    '<meta property="og:url" content="' + esc(url) + '">' +
    '<meta property="og:image" content="' + esc(origin + '/api/og?p=' + p) + '">' +
    '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' +
    '<meta name="twitter:card" content="summary_large_image">' +
    '<meta name="twitter:title" content="' + esc(title) + '">' +
    '<meta name="twitter:description" content="' + esc(desc) + '">' +
    '<meta name="twitter:image" content="' + esc(origin + '/api/og?p=' + p) + '">' +
    '<meta name="theme-color" content="' + color + '">' +
    '<link rel="canonical" href="' + esc(url) + '">' +
    '<meta http-equiv="refresh" content="0;url=/list/#' + p + '">' +
    '</head><body style="background:#000;color:#ececec;font-family:sans-serif;padding:24px">' +
    '<p>Opening #' + p + '… <a href="/list/#' + p + '" style="color:#00e5ff">Continue</a></p>' +
    '<script>location.replace("/list/#' + p + '")</script></body></html>';
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  return res.end(html);
};