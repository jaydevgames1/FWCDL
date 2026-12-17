(function (C) {
  var DIRECT = {
    ill: ['https://api.impossiblelevels.com/api/Levels/details', 'https://api.impossiblelevels.com/api/levels/details', 'https://api.impossiblelevels.com/api/Levels'],
    cl: ['https://challengelist.gd/api/v2/demons/listed/']
  };
  var TTL = 10 * 60 * 1000;
  function arr(j) { return Array.isArray(j) ? j : ((j && (j.data || j.levels || j.demons || j.items || j.results)) || []); }
  async function J(url) {
    var r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' from ' + url);
    return r.json();
  }
  async function direct(k) {
    var last;
    for (var b = 0; b < DIRECT[k].length; b++) {
      var base = DIRECT[k][b];
      try {
        var rows = [];
        if (k === 'cl') {
          var after = 0, seen = {};
          for (var i = 0; i < 30; i++) {
            var page = arr(await J(base + '?limit=100&after=' + after)).filter(function (x) { return x && !seen[x.id == null ? 'p' + x.position : 'i' + x.id]; });
            if (!page.length) break;
            page.forEach(function (x) { seen[x.id == null ? 'p' + x.position : 'i' + x.id] = 1; });
            rows = rows.concat(page);
            var lp = page[page.length - 1];
            if (!lp || lp.position == null || page.length < 100) break;
            after = lp.position;
          }
        } else rows = arr(await J(base));
        if (rows.length) return rows;
      } catch (e) { last = e; }
    }
    throw last || new Error('no data');
  }
  function prep(rows) {
    return rows.filter(function (x) {
      var l = x && (x.level || x);
      return l && l.visible !== false && l.hidden !== true;
    }).map(function (x) {
      var l = x.level || x;
      if (l.creators || !l.uploader) return x;
      var c = Object.assign({}, l, { creators: [l.uploader] });
      return x.level ? Object.assign({}, x, { level: c }) : c;
    });
  }
  function cacheGet(k, any) {
    try {
      var c = JSON.parse(sessionStorage.getItem('fwcdl_ext_' + k) || 'null');
      if (c && Array.isArray(c.d) && c.d.length && (any || Date.now() - c.t < TTL)) return c;
    } catch (e) {}
    return null;
  }
  function cachePut(k, d) { try { sessionStorage.setItem('fwcdl_ext_' + k, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {} }
  function tag(a, via, partial, stale) { a.via = via; a.partial = !!partial; a.stale = !!stale; return a; }

  C.extList = async function (k) {
    var c = cacheGet(k, false);
    if (c) return tag(c.d, 'cache', false, false);
    var err;
    try {
      var d = await C.getJSON('/api/extlist?l=' + k, 0), a = C.extNormalize(k, d.data || d);
      if (a.length) { if (!d.partial) cachePut(k, a); return tag(a, 'proxy', d.partial, d.stale); }
      err = new Error('the list came back empty');
    } catch (e) { err = e; }
    try {
      var b = C.extNormalize(k, prep(await direct(k)));
      if (b.length) { cachePut(k, b); return tag(b, 'direct', false, false); }
    } catch (e2) { err = new Error((err && err.message || err) + '. Asking the list API directly also failed: ' + (e2.message || e2)); }
    var old = cacheGet(k, true);
    if (old) return tag(old.d, 'cache', false, true);
    throw err;
  };
})(window.FWCDL);