// FWSlug: level links by name.   Tidal Wave (#7)  ->  /list/tidalwave
// Same-name levels get the creator in brackets: /list/tidalwave(zeronix). Brackets are URL-safe, so no %5B ugliness.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FWSlug = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const base = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '');

  // levels: [{ id?, name, creators?:[], position }]  ->  index
  function build(levels, prefix) {
    prefix = prefix || '/list/';
    const groups = new Map();
    levels.forEach((l) => {
      const b = base(l.name) || 'level';
      if (!groups.has(b)) groups.set(b, []);
      groups.get(b).push(l);
    });
    const bySlug = new Map(), ofLevel = new Map(), byBare = new Map();
    const assign = (l, s) => { bySlug.set(s, l); ofLevel.set(l, s); };
    groups.forEach((arr, b) => {
      arr.sort((x, y) => (x.position || 0) - (y.position || 0));
      byBare.set(b, arr[0]);
      if (arr.length === 1) return assign(arr[0], b);
      arr.forEach((l) => {
        const c = base((l.creators || [])[0]) || base(l.level_id || l.id || l.position) || 'x';
        let s = b + '(' + c + ')', n = 2;
        while (bySlug.has(s)) s = b + '(' + c + n++ + ')';
        assign(l, s);
      });
    });
    const byPos = new Map(levels.map((l) => [String(l.position), l]));
    return {
      slugOf: (l) => ofLevel.get(l),
      urlOf: (l) => prefix + ofLevel.get(l),
      find(input, preferSlug) {
        let s = String(input || '');
        try { s = decodeURIComponent(s); } catch (e) {}
        s = s.toLowerCase().replace(/^\/+|\/+$/g, '').replace(/^#/, '');
        if (!s) return null;
        if (/^\d+$/.test(s)) return (preferSlug && bySlug.get(s)) || byPos.get(s) || null;   // old-style #7 links still work
        if (bySlug.has(s)) return bySlug.get(s);
        const bare = s.replace(/\(.*\)$/, '');                     // /tidalwave(wrongcreator) -> best effort
        return byBare.get(base(bare)) || null;
      },
      // Call once after data loads: upgrades /list#7 to /list/tidalwave without a reload, returns the level to open.
      boot() {
        const path = location.pathname.replace(/\/+$/, '');
        const rootP = prefix.replace(/\/$/, '');
        const tail = path.toLowerCase().indexOf(rootP + '/') === 0 ? path.slice(rootP.length + 1) : '';
        const hash = location.hash.replace(/^#/, '');
        const lvl = tail ? this.find(tail, true) : (hash ? this.find(hash) : null);
        if (lvl && (decodeURI(path) !== this.urlOf(lvl) || hash)) history.replaceState(null, '', this.urlOf(lvl));
        return lvl;
      },
      share: (l) => location.origin + prefix + ofLevel.get(l)
    };
  }
  return { build, base };
});