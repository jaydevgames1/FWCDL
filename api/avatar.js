const UA = 'Mozilla/5.0 (compatible; FWCDL-Avatar/1.0)';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

module.exports = async (req, res) => {
  const v = String((req.query && req.query.v) || '');
  if (!/^[\w-]{11}$/.test(v)) return res.status(400).send('Bad id');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const o = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v), { signal: ctl.signal, headers: { 'User-Agent': UA } });
    if (!o.ok) throw new Error('oembed ' + o.status);
    const j = await o.json();
    const ch = new URL(j.author_url);
    if (ch.protocol !== 'https:' || !/(^|\.)youtube\.com$/.test(ch.hostname)) throw new Error('bad channel url');

    const p = await fetch(ch.href, { signal: ctl.signal, headers: { 'User-Agent': BROWSER, 'Accept-Language': 'en', Cookie: 'CONSENT=YES+1' } });
    if (!p.ok) throw new Error('channel ' + p.status);
    const html = await p.text();
    const m = html.match(/<meta property="og:image" content="([^"]+)"/i);
    if (!m) throw new Error('no image');
    const img = new URL(m[1].replace(/&amp;/g, '&'));
    if (img.protocol !== 'https:' || !/(^|\.)(googleusercontent\.com|ggpht\.com)$/.test(img.hostname)) throw new Error('bad image host');
    img.href = img.href.replace(/=s\d+/, '=s96');

    const pic = await fetch(img.href, { signal: ctl.signal, headers: { 'User-Agent': UA } });
    if (!pic.ok) throw new Error('image ' + pic.status);
    const buf = Buffer.from(await pic.arrayBuffer());
    res.setHeader('Content-Type', pic.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000');
    return res.status(200).send(buf);
  } catch (e) {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600');
    return res.status(404).send('No avatar');
  } finally {
    clearTimeout(timer);
  }
};