// if you're reading this the VS code auto ai randomly adds AI comments to my code and i dont know how to turn it off so dont be skeptical
window.FWCDL = {
  SUPABASE_URL: 'https://phoreasckcqmxcpcseja.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0',
  // ====== usually i think you'd leave these alone unless aredl has a meltdown or discord also has a meltdown lol======
  AREDL_BASE: 'https://api.aredl.net/v2/api/aredl',
  DISCORD_URL: 'https://discord.gg/GMFSbhKhMy',
  VERSION: '1.8.2',
  LIST_SIZE: 100000         // cap on levels shown (legacy levels are always excluded) update: it doesn't work, legacy levels are included for some unbeknownst reason
};
(function (C) {
  C.configured = function () { return !/YOUR-/.test(C.SUPABASE_URL + C.SUPABASE_ANON_KEY); };
  C.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // fetch JSON, retrying once or twice if AREDL rate-limits us (429)
  C.getJSON = async function (url, tries) {
    tries = tries == null ? 2 : tries;
    var r = await fetch(url);
    if (r.status === 429 && tries > 0) {
      var w = Math.max(2, parseFloat(r.headers.get('retry-after')) || 2);
      await new Promise(function (f) { setTimeout(f, w * 1000); });
      return C.getJSON(url, tries - 1);
    }
    if (!r.ok) throw new Error('HTTP ' + r.status + ' from ' + url);
    return r.json();
  };
  C.levels = async function () {
    var d = await C.getJSON(C.AREDL_BASE + '/levels');
    var a = Array.isArray(d) ? d : (d.data || d.levels || []);
    return a.filter(function (l) { return l && l.position != null && !l.legacy; })
            .sort(function (x, y) { return x.position - y.position; });
  };
  C.ytId = function (u) {
    try {
      var x = new URL(u);
      if (x.hostname === 'youtu.be') return x.pathname.slice(1).split('/')[0];
      if (/(^|\.)youtube\.com$/.test(x.hostname)) {
        if (x.searchParams.get('v')) return x.searchParams.get('v');
        var m = x.pathname.match(/\/(embed|shorts|live)\/([\w-]{11})/);
        if (m) return m[2];
      }
    } catch (e) {}
    return null;
  };
  C.name = function (o) { return o ? (o.global_name || o.username || o.name || null) : null; };

  // ---------- shared: precision (optional) ----------
  C.hasPrec = function (p) { return p != null && p !== '' && !isNaN(parseFloat(p)); };
  C.precText = function (p, star) { return C.hasPrec(p) ? parseFloat(p).toFixed(2) + (star ? '*' : '') : '—'; };
  C.hasFW = function (d) { return !!(d && Array.isArray(d.windows) && d.windows.length); };

  // ---------- shared: grouping counters per level ----------
  // Alternates are ordered by admin priority first (counters.priority, 1 = shown first),
  // then reliability, then age. Rows without a priority go after the ones that have one.
  C.sortAlts = function (a) {
    return a.slice().sort(function (x, y) {
      var px = x.priority == null ? 1e6 : x.priority, py = y.priority == null ? 1e6 : y.priority;
      return px - py || y.reliability - x.reliability || Date.parse(x.created_at) - Date.parse(y.created_at);
    });
  };
  // rows -> { levelId: { nan: row|null, alts: [rows in priority order] } }
  C.group = function (rows) {
    var m = {};
    (rows || []).forEach(function (r) {
      var b = m[r.aredl_level_id] || (m[r.aredl_level_id] = { nan: null, alts: [] });
      if (r.source === 'nan') b.nan = r; else b.alts.push(r);
    });
    Object.keys(m).forEach(function (k) { m[k].alts = C.sortAlts(m[k].alts); });
    return m;
  };
  // NaN first, then alternates in priority order
  C.ordered = function (b) { return b ? (b.nan ? [b.nan] : []).concat(b.alts) : []; };
  // the first counter (NaN, Alt 1, Alt 2, ...) that actually has a precision score
  C.precD = function (b) {
    var o = C.ordered(b);
    for (var i = 0; i < o.length; i++) if (C.hasPrec(o[i].precision)) return o[i];
    return null;
  };

  // ---------- shared: reliability tiers ----------
  // val = number stored in the DB. Alternates use a slightly lower "Reliable" value so they stay below the NaN counter.
  C.TIERS = [
    { k: 'rel',   name: 'Reliable',              min: 90, val: 96, alt: 92, desc: 'The counter can be trusted.' },
    { k: 'semi',  name: 'Semi-unreliable',       min: 75, val: 82, alt: 82, desc: 'Mostly right, with some doubts.' },
    { k: 'unrel', name: 'Unreliable',            min: 60, val: 67, alt: 67, desc: 'Serious doubts about the numbers.' },
    { k: 'bad',   name: 'Completely unreliable', min: 0,  val: 52, alt: 52, desc: 'Not trustworthy. Shown as red.' }
  ];
  C.tierOf = function (v) {
    v = +v;
    for (var i = 0; i < C.TIERS.length; i++) if (v >= C.TIERS[i].min) return C.TIERS[i];
    return C.TIERS[C.TIERS.length - 1];
  };
  C.tierVal = function (t, src) { return src === 'nan' ? t.val : t.alt; };
  // list / graph colour: NaN green, reliable non-NaN light green, semi yellow, unreliable orange, unusable or none red
  C.rowColor = function (src, rel) {
    if (rel == null) return '#ef4444';
    var k = C.tierOf(rel).k;
    return k === 'rel' ? (src === 'nan' ? '#22c55e' : '#86efac') : k === 'semi' ? '#facc15' : k === 'unrel' ? '#f97316' : '#ef4444';
  };
  C.rgba = function (h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; };

  // ---------- shared: creators (taken from counters.counter_by) + picker ----------
  C.creatorKey = function (n) { return String(n || '').trim().toLowerCase(); };
  C.creatorUrl = function (n) { return '/creator#' + encodeURIComponent(String(n || '').trim()); };
  C.vidOf = function (rows) {
    var best = null;
    (rows || []).forEach(function (r) {
      var id = C.ytId(r.video_url);
      if (id && /^[\w-]{11}$/.test(id) && (best === null || id < best)) best = id;
    });
    return best;
  };
  C.avatarHTML = function (name, vid, cls) {
    var ch = C.esc(String(name || '?').trim().charAt(0).toUpperCase() || '?');
    return '<div class="av' + (cls ? ' ' + cls : '') + '"><span>' + ch + '</span>' + (vid ? '<img src="/api/avatar?v=' + encodeURIComponent(vid) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</div>';
  };
  C.creators = function (rows) {
    var m = {};
    (rows || []).forEach(function (r) {
      var k = String(r.counter_by || '').trim(); if (!k) return;
      var l = k.toLowerCase(); (m[l] = m[l] || { name: k, count: 0 }).count++;
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return b.count - a.count || a.name.localeCompare(b.name); });
  };
  // turns a text input into "pick an existing creator, or type a new one"
  C.creatorPick = function (input, list) {
    if (!input || input._cp) return;
    input._cp = true;
    var wrap = document.createElement('div'), dd = document.createElement('div'), st = document.createElement('div'), items = [], act = -1, skip = false;
    wrap.className = 'cp'; dd.className = 'cpl'; dd.hidden = true; dd.setAttribute('role', 'listbox'); st.className = 'cps';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input); wrap.appendChild(dd); wrap.appendChild(st);
    input.setAttribute('autocomplete', 'off');
    function find(v) { var l = v.trim().toLowerCase(); return list.filter(function (c) { return c.name.toLowerCase() === l; })[0] || null; }
    function status() {
      var v = input.value.trim(), f = find(v);
      st.innerHTML = !v ? '' : f ? '<span class="ok">✓ Existing creator</span> · ' + f.count + ' counter' + (f.count > 1 ? 's' : '') : '<span class="nw">New creator</span> · will be added';
    }
    function mark() { [].forEach.call(dd.children, function (b, i) { b.classList.toggle('on', i === act); }); }
    function paint() {
      var v = input.value.trim(), l = v.toLowerCase();
      items = list.filter(function (c) { return !l || c.name.toLowerCase().indexOf(l) > -1; }).slice(0, 8).map(function (c) { return { name: c.name, sub: c.count + ' counter' + (c.count > 1 ? 's' : ''), nw: false }; });
      if (v && !find(v)) items.push({ name: v, sub: 'Add as new creator', nw: true });
      act = -1;
      dd.innerHTML = items.map(function (it, i) { return '<button type="button" class="cpi' + (it.nw ? ' nw' : '') + '" role="option" data-i="' + i + '"><b>' + (it.nw ? '+ ' : '') + C.esc(it.name) + '</b><small>' + C.esc(it.sub) + '</small></button>'; }).join('');
      dd.hidden = !items.length;
    }
    function choose(i) {
      var it = items[i]; if (!it) return;
      input.value = it.name; dd.hidden = true; skip = true;
      input.dispatchEvent(new Event('input', { bubbles: true })); skip = false;
    }
    dd.addEventListener('mousedown', function (e) { e.preventDefault(); });
    dd.addEventListener('click', function (e) { var b = e.target.closest('.cpi'); if (b) choose(+b.dataset.i); });
    input.addEventListener('focus', paint);
    input.addEventListener('blur', function () { dd.hidden = true; });
    input.addEventListener('input', function () { status(); if (!skip && document.activeElement === input) paint(); });
    input.addEventListener('keydown', function (e) {
      if (dd.hidden) { if (e.key === 'ArrowDown') paint(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; mark(); }
      else if (e.key === 'Enter' && act > -1) { e.preventDefault(); choose(act); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dd.hidden = true; }
    });
    status();
  };

    // ---------- shared: creator score ----------
  // per counter: (base + top-150 bonus + completeness) x reliability multiplier
  C.TIER_MULT = { rel: 1, semi: 0.6, unrel: 0.25, bad: 0 };
  C.counterPts = function (r, pos) {
    var base = r.source === 'nan' ? 75 : 60;
    var bonus = pos != null && pos <= 150 ? Math.round((151 - pos) / 3) : 0;
    var full = (C.hasFW(r) ? 10 : 0) + (C.hasPrec(r.precision) ? 5 : 0);
    return Math.round((base + bonus + full) * C.TIER_MULT[C.tierOf(r.reliability).k]);
  };
  C.creatorScore = function (rows, POS) {
    return (rows || []).reduce(function (s, r) { return s + C.counterPts(r, POS && POS[r.aredl_level_id]); }, 0);
  };
  C.RANKS = [['Legend', 2000], ['Master', 1000], ['Expert', 500], ['Skilled', 250], ['Apprentice', 100], ['Rookie', 0]];
  C.creatorRank = function (s) {
    for (var i = 0; i < C.RANKS.length; i++) if (s >= C.RANKS[i][1]) return C.RANKS[i][0];
    return 'Rookie';
  };

  // ---------- shared: logo, favicon, header + nav ----------
  C.LOGO = '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 12V4h8M28 4h8v8M36 28v8h-8M12 36H4v-8" stroke="#ececec" stroke-width="2.5"/><g fill="#ececec" opacity=".55"><rect x="8.5" y="15" width="3" height="10"/><rect x="13.5" y="13" width="3" height="14"/><rect x="23.5" y="13" width="3" height="14"/><rect x="28.5" y="15" width="3" height="10"/></g><rect x="18.5" y="9" width="3" height="22" fill="#00e5ff"/></svg>';
  C.favicon = function () {
    var l = document.createElement('link');
    l.rel = 'icon'; l.type = 'image/svg+xml';
    l.href = 'data:image/svg+xml,' + encodeURIComponent(C.LOGO.replace('width="36" height="36" ', 'xmlns="http://www.w3.org/2000/svg" width="64" height="64" '));
    document.head.appendChild(l);
  };
 C.NAV = [['home', 'Home', '/home'], ['list', 'List', '/list'], ['graph', 'Graph', '/graph'], ['compare', 'Compare', '/compare'], ['queue', 'Queue', '/queue'], ['creators', 'Creators', '/creator'], ['credits', 'Credits', '/credits']];
  // one shared Supabase client for the whole page
  C.sb = function () {
    if (!C._sb) C._sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce' } });
    return C._sb;
  };
  C.mountHeader = function (active) {
    C.favicon();
    var xs = document.createElement('script'); xs.src = '/xmas.js'; xs.defer = true; document.head.appendChild(xs);
    var s = document.createElement('style');
    s.textContent =
      ".bar{height:64px;display:flex;align-items:center;gap:28px;padding:0 24px;border-bottom:1px solid #1c1c1c;background:#000;position:sticky;top:0;z-index:20}" +
      ".brand{display:flex;align-items:center;gap:12px;color:#ececec;text-decoration:none}" +
      ".brand b{font:800 30px/1 'Barlow Condensed',sans-serif;letter-spacing:.03em}.brand b i{font-style:normal;color:#00e5ff}" +
      ".nav{display:flex;height:100%;gap:6px;margin-right:auto}" +
      ".nav a{display:flex;align-items:center;padding:0 14px;height:100%;color:#fff;font:600 16px 'Barlow',sans-serif;border-bottom:3px solid transparent;text-decoration:none}" +
      ".nav a:hover{background:#0b0b0b}.nav a[aria-current='page']{border-bottom-color:#00e5ff}" +
      ".acct{display:flex;align-items:center;gap:12px}" +
      ".dsc{min-height:36px;padding:0 14px;border-radius:999px;background:#5865F2;color:#fff;display:inline-flex;align-items:center;font:600 13px 'Barlow',sans-serif;text-decoration:none;white-space:nowrap}.dsc:hover{filter:brightness(1.12)}.dsc .sm{display:none}" +
      ".cp{position:relative}.cpl{position:absolute;left:0;right:0;top:100%;margin-top:4px;background:#0b0b0b;border:1px solid #2c2c2c;border-radius:8px;z-index:60;max-height:260px;overflow-y:auto;padding:4px;box-shadow:0 8px 24px rgba(0,0,0,.7)}.cpl[hidden]{display:none}" +
      ".cpi{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:40px;padding:0 10px;background:none;border:0;border-radius:4px;color:#ececec;font:500 14px 'Barlow',sans-serif;text-align:left;cursor:pointer}.cpi b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cpi small{color:#8d8d8d;font-size:12px;flex:none}.cpi:hover,.cpi.on{background:#151515}.cpi.nw b{color:#00e5ff}" +
      ".cps{margin-top:6px;font:13px 'Barlow',sans-serif;color:#8d8d8d}.cps:empty{display:none}.cps .ok{color:#4ade80}.cps .nw{color:#00e5ff}" +
      ".hc{min-height:36px;padding:0 14px;border-radius:999px;border:0;background:#00e5ff;color:#000;font:600 13px 'Barlow',sans-serif;cursor:pointer}.hc:hover{filter:brightness(1.1)}.hc .sm{display:none}" +
      ".pf,.bellw{position:relative}.pfb,.bell{width:40px;height:40px;border-radius:50%;border:2px solid #2c2c2c;background:#0b0b0b;padding:0;cursor:pointer;overflow:visible;color:#00e5ff;font:700 18px 'Barlow Condensed',sans-serif;display:flex;align-items:center;justify-content:center}" +
      ".pfb{overflow:hidden}.bell{color:#ececec}" +
      ".pfb:hover,.pfb[aria-expanded='true'],.bell:hover,.bell[aria-expanded='true']{border-color:#00e5ff}.bell:hover,.bell[aria-expanded='true']{color:#00e5ff}.pfb img{width:100%;height:100%;object-fit:cover}" +
      ".bell .bd{position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:#ef4444;color:#fff;font:700 11px 'Barlow',sans-serif;display:flex;align-items:center;justify-content:center;border:2px solid #000}.bell .bd[hidden]{display:none}" +
      ".pfm,.np{position:absolute;right:0;top:48px;background:#0b0b0b;border:1px solid #2c2c2c;border-radius:8px;z-index:40}.pfm[hidden],.np[hidden]{display:none}" +
      ".pfm{min-width:200px;padding:6px;display:flex;flex-direction:column;z-index:30}" +
      ".pfm .pfn{padding:10px 12px;font:600 15px 'Barlow',sans-serif;border-bottom:1px solid #1c1c1c;margin-bottom:4px;overflow-wrap:anywhere;color:#ececec}" +
      ".pfm a,.pfm button{min-height:44px;display:flex;align-items:center;padding:0 12px;background:none;border:0;border-radius:4px;text-align:left;cursor:pointer;font:600 14px 'Barlow',sans-serif;width:100%;color:#ececec;text-decoration:none}" +
      ".pfm a:hover,.pfm button:hover{background:#151515;color:#00e5ff}" +
      ".np{width:min(380px,92vw);max-height:70vh;overflow-y:auto}" +
      ".nph{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-bottom:1px solid #1c1c1c;position:sticky;top:0;background:#0b0b0b}" +
      ".nph b{font:800 20px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.03em;color:#ececec}.nph button{background:none;border:0;color:#00e5ff;font:600 13px 'Barlow',sans-serif;cursor:pointer;min-height:36px}" +
      ".ni{display:flex;gap:12px;padding:12px 14px;border-bottom:1px solid #1c1c1c;color:#ececec;text-decoration:none;font:400 14px/1.35 'Barlow',sans-serif}.ni:hover{background:#111}.ni.u{background:#07161a}" +
      ".ni i{flex:none;width:10px;height:10px;border-radius:50%;margin-top:5px}.ni b{display:block;font-weight:600}.ni span{display:block;color:#8d8d8d;font-size:13px;overflow-wrap:anywhere}" +
      ".ne{padding:16px 14px;color:#8d8d8d;font:14px 'Barlow',sans-serif}" +
      "@media(max-width:1000px){.bar{gap:16px}.nav a{padding:0 10px}}" +
      "@media(max-width:700px){.bar{flex-wrap:wrap;height:auto;gap:0;padding:0 12px}.brand{height:56px}.acct{margin-left:auto;height:56px;gap:10px}" +
      ".nav{order:3;width:100%;height:46px;margin:0;border-top:1px solid #1c1c1c;overflow-x:auto;scrollbar-width:none}.nav a{flex:1 0 auto;justify-content:center;padding:0 12px;font-size:13.5px}" +
      ".hc .lg,.dsc .lg{display:none}.hc .sm,.dsc .sm{display:inline}.np{position:fixed;left:8px;right:8px;top:60px;width:auto}.pfm{min-width:180px}}";
    s.textContent += ":root{--ft:calc(28px + env(safe-area-inset-bottom,0px))}body{padding-bottom:var(--ft)}" +
      ".ftr{position:fixed;left:0;right:0;bottom:0;z-index:15;box-sizing:border-box;height:var(--ft);padding:0 16px env(safe-area-inset-bottom,0px);display:flex;align-items:center;justify-content:space-between;gap:12px;background:#000;border-top:1px solid #1c1c1c;font:12px 'Barlow',sans-serif;color:#8d8d8d}" +
      ".ftr .ftx{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ftr .sm{display:none}.ftr b{flex:none;color:#ececec;font-weight:600;letter-spacing:.04em}" +
      "@media(max-width:700px){.ftr .lg{display:none}.ftr .sm{display:inline}}";
          s.textContent += ".fwb{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px 22px}.fwb .fw{margin-top:16px}.fwc{flex:1 1 200px;min-width:200px;max-width:340px;margin-top:10px}.fwc svg{display:block;width:100%;height:auto;overflow:visible}";
    document.head.appendChild(s);
    var ft = document.createElement('div');
    ft.className = 'ftr';
    ft.innerHTML = '<span class="ftx"><span class="lg">FWCDL is a fan-made project and is not affiliated with or endorsed by RobTop Games AB, AREDL, Pointercrate or any related party.</span><span class="sm">Not affiliated with RobTop Games AB, AREDL or Pointercrate.</span></span><b>Version ' + C.esc(C.VERSION) + '</b>';
    document.body.appendChild(ft);
    var el = document.getElementById('hdr');
    el.className = 'bar';
    el.innerHTML = '<a class="brand" href="/home" aria-label="FWCDL home">' + C.LOGO + '<b>FWC<i>DL</i></b></a><nav class="nav" aria-label="Pages">' +
      C.NAV.map(function (n) { return '<a href="' + n[2] + '"' + (n[0] === active ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') +
      '</nav><div class="acct" id="acct"><a class="dsc" id="dsc" href="' + C.esc(C.DISCORD_URL || '#') + '" target="_blank" rel="noopener noreferrer"><span class="lg">Official Discord Server</span><span class="sm">Discord</span></a><div class="bellw" id="bellw"></div><div id="acctp"></div></div>';
    if (!C.configured() || typeof supabase === 'undefined') return;
    var sb = C.sb(), acct = document.getElementById('acctp');

    // ---------- notification bell ----------
    var bellw = document.getElementById('bellw'), NOTES = [], SIGNED = false, SEEN = 'fwcdl_seen_anon', busy = false;
    bellw.innerHTML = '<button type="button" class="bell" id="bellb" aria-haspopup="true" aria-expanded="false" aria-label="Notifications"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="bd" id="bd" hidden></span></button><div class="np" id="np" hidden></div>';
    var bellb = document.getElementById('bellb'), np = document.getElementById('np'), bd = document.getElementById('bd');
    var COL = { 'new': '#00e5ff', star: '#facc15', ok: '#22c55e', no: '#ef4444', wait: '#8d8d8d', adm: '#f97316' };
    function seen() { var v = parseInt(localStorage.getItem(SEEN), 10); return isNaN(v) ? Date.now() - 7 * 864e5 : v; }
    function ago(t) { var d = (Date.now() - t) / 1000; return d < 60 ? 'just now' : d < 3600 ? Math.floor(d / 60) + 'm ago' : d < 86400 ? Math.floor(d / 3600) + 'h ago' : Math.floor(d / 86400) + 'd ago'; }
    function markSeen() { try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) {} paint(); }
    function paint() {
      var sn = seen(), un = NOTES.filter(function (n) { return !n.pend && n.t > sn; }).length;
      bd.hidden = !un; bd.textContent = un > 9 ? '9+' : un;
      np.innerHTML = '<div class="nph"><b>Notifications</b><button type="button" id="mar">Mark all read</button></div>' +
        (NOTES.length ? NOTES.map(function (n) {
          return '<a class="ni' + (!n.pend && n.t > sn ? ' u' : '') + '" href="' + C.esc(n.href) + '"><i style="background:' + COL[n.k] + '"></i><div><b>' + C.esc(n.h) + '</b><span>' + C.esc(n.s) + '</span><span>' + ago(n.t) + '</span></div></a>';
        }).join('') : '<div class="ne">Nothing yet. New counters, and decisions on your suggestions, will show up here.</div>') +
        (SIGNED ? '' : '<div class="ne">Sign in with Discord to hear back about your suggestions.</div>');
      document.getElementById('mar').onclick = function (e) { e.stopPropagation(); markSeen(); };
    }
    async function loadNotes(user, adm) {
      if (busy) return; busy = true;
      SIGNED = !!(user && !user.is_anonymous); SEEN = 'fwcdl_seen_' + (SIGNED ? user.id : 'anon');
      var items = [], stars = [];
      try { stars = JSON.parse(localStorage.getItem('fwcdl_stars') || '[]'); } catch (e) {}
      try {
        var c = await sb.from('counters').select('aredl_level_id,level_name,source,counter_by,precision,created_at').order('created_at', { ascending: false }).limit(8);
        (c.data || []).forEach(function (r) {
          var st = stars.indexOf(r.aredl_level_id) > -1;
          items.push({ t: Date.parse(r.created_at), k: st ? 'star' : 'new', href: '/list#' + r.aredl_level_id,
            h: (st ? '★ ' : '') + (r.source === 'nan' ? 'New NaN counter: ' : 'New alternate video: ') + r.level_name,
            s: 'by ' + r.counter_by + (C.hasPrec(r.precision) ? ' · ' + Number(r.precision).toFixed(2) + ' σ/s' : '') + (st ? ' · a level you starred' : '') });
        });
        if (SIGNED) {
          var m = await sb.from('suggestions').select('level_name,aredl_level_id,status,review_note,reviewed_at,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10);
          (m.data || []).forEach(function (r) {
            var href = '/list#' + r.aredl_level_id;
            if (r.status === 'pending') items.push({ t: Date.parse(r.created_at), k: 'wait', pend: true, href: href, h: 'Waiting for review: ' + r.level_name, s: 'Your suggestion is in the queue.' });
            else { var ok = r.status !== 'rejected';
              items.push({ t: Date.parse(r.reviewed_at || r.created_at), k: ok ? 'ok' : 'no', href: href, h: (ok ? 'Accepted: ' : 'Rejected: ') + r.level_name,
                s: r.review_note ? 'Reason: ' + r.review_note : (ok ? 'Your video was added to the list.' : 'No reason was given.') }); }
          });
        }
        if (adm) {
          var p = await sb.from('suggestions').select('id,created_at', { count: 'exact' }).eq('status', 'pending').order('created_at', { ascending: false }).limit(1);
          if (p.count) items.push({ t: Date.parse(p.data[0].created_at), k: 'adm', href: '/admin', h: p.count + ' suggestion' + (p.count > 1 ? 's' : '') + ' waiting for review', s: 'Open the admin page to approve or reject.' });
        }
      } catch (e) {}
      NOTES = items.sort(function (a, b) { return b.t - a.t; });
      busy = false; paint();
    }
    function closeNp() { if (!np.hidden) { np.hidden = true; bellb.setAttribute('aria-expanded', 'false'); markSeen(); } }
    bellb.onclick = function (e) {
      e.stopPropagation();
      if (!np.hidden) { closeNp(); return; }
      var mn = document.getElementById('pfm'); if (mn) mn.hidden = true;
      np.hidden = false; bellb.setAttribute('aria-expanded', 'true'); paint();
      sb.auth.getSession().then(function (r) { var u = r.data.session && r.data.session.user; if (u) loadNotes(u, !!document.getElementById('adl') && !document.getElementById('adl').hidden); });
    };
    np.onclick = function (e) { e.stopPropagation(); };
    paint();

    // ---------- profile ----------
    function render(user) {
      var h = '';
      if (user && !user.is_anonymous) {
        var m = user.user_metadata || {}, nm = (m.custom_claims && m.custom_claims.global_name) || m.full_name || m.name || 'Signed in';
        h = '<div class="pf"><button type="button" class="pfb" id="pfb" aria-haspopup="true" aria-expanded="false" aria-label="Account menu">' + (m.avatar_url ? '<img src="' + C.esc(m.avatar_url) + '" alt="">' : C.esc(nm.charAt(0).toUpperCase())) + '</button><div class="pfm" id="pfm" hidden><div class="pfn">' + C.esc(nm) + '</div><a href="/admin" id="adl" hidden>Admin page</a><button type="button" id="so">Sign out</button></div></div>';
      } else h = '<button class="hc" id="si" type="button"><span class="lg">Sign in with Discord</span><span class="sm">Sign in</span></button>';
      acct.innerHTML = h;
      var pfb = document.getElementById('pfb'), si = document.getElementById('si');
      if (pfb) {
        pfb.onclick = function (e) { e.stopPropagation(); closeNp(); var mn = document.getElementById('pfm'), o = mn.hidden; mn.hidden = !o; pfb.setAttribute('aria-expanded', o); };
        document.getElementById('so').onclick = function () { sb.auth.signOut(); };
      }
      if (si) si.onclick = function () { sb.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin + location.pathname } }); };
      setTimeout(async function () {
        var adm = false;
        if (user && !user.is_anonymous) {
          var r = await sb.rpc('is_admin'); adm = r.data === true;
          var a = document.getElementById('adl'); if (adm && a) a.hidden = false;
        }
        loadNotes(user, adm);
      }, 0);
    }
    var lastUid;
    sb.auth.onAuthStateChange(function (_e, s) {
      var u = s && s.user, id = u ? u.id + (u.is_anonymous ? ':anon' : '') : null;
      if (id === lastUid && _e !== 'USER_UPDATED') return;
      lastUid = id; render(u);
    });
    document.addEventListener('click', function () {
      var mn = document.getElementById('pfm'); if (mn && !mn.hidden) { mn.hidden = true; document.getElementById('pfb').setAttribute('aria-expanded', 'false'); }
      closeNp();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      closeNp();
      var mn = document.getElementById('pfm'); if (mn && !mn.hidden) { mn.hidden = true; document.getElementById('pfb').setAttribute('aria-expanded', 'false'); document.getElementById('pfb').focus(); }
    });
  };

  // ---------- shared: ranks + colours ----------
  C.rankLabel = function (p) { return '#' + p + (p <= 150 ? ' ON POINTERCRATE' : ' ON THE AREDL'); };
  C.rankText = function (p) { return '#' + p + ' on ' + (p <= 150 ? 'Pointercrate' : 'the AREDL'); };
  C.okc = function (c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : null; };
  C.PALETTE = [['Pink', '#ff6b8a'], ['Red', '#ef4444'], ['Orange', '#fb923c'], ['Yellow', '#fde047'], ['Green', '#4ade80'], ['Cyan', '#22d3ee'], ['Blue', '#60a5fa'], ['Blurple', '#0014ec'], ['Purple', '#a78bfa'], ['White', '#ffffff'], ['Black', '#000000']];
  // colour picker: preset list + custom. cls = extra class so i can find it again
  C.colHTML = function (cls, autoLabel) {
    return '<span class="col ' + cls + '"><select aria-label="Colour"><option value="">' + C.esc(autoLabel) + '</option>' +
      C.PALETTE.map(function (p) { return '<option value="' + p[1] + '">' + p[0] + '</option>'; }).join('') +
      '<option value="custom">Custom…</option></select><input type="color" value="#ffffff" aria-label="Custom colour" hidden></span>';
  };
  C.colSet = function (w, val) {
    if (!w) return;
    var sel = w.querySelector('select'), inp = w.querySelector('input'), v = C.okc(val);
    if (!v) sel.value = '';
    else if (C.PALETTE.some(function (p) { return p[1] === v.toLowerCase(); })) sel.value = v.toLowerCase();
    else { sel.value = 'custom'; inp.value = v; }
    inp.hidden = sel.value !== 'custom';
    sel.onchange = function () { inp.hidden = sel.value !== 'custom'; };
  };
  C.colGet = function (w) {
    if (!w) return null;
    var sel = w.querySelector('select'), inp = w.querySelector('input');
    return sel.value === 'custom' ? inp.value : (sel.value || null);
  };

  // ---------- shared: frame window table ----------
  // windows = [{a:0,b:1,n:28,c:'#ff6b8a'}, {a:1,b:null,n:5}, {a:12,p:true,n:3}]
  // b null = single frame count, p true = open-ended "12+"
  C.fwLabel = function (w) { return w.p ? w.a + '+' : ((w.b == null || w.b === w.a) ? String(w.a) : w.a + '-' + w.b); };
  C.fwSort = function (ws) {
    return (ws || []).slice().sort(function (x, y) {
      return x.a - y.a || (x.p ? 1 : 0) - (y.p ? 1 : 0) || (x.b == null ? x.a : x.b) - (y.b == null ? y.a : y.b);
    });
  };
  C.fwHTML = function (ws) {
    var a = C.fwSort(ws), n = a.length;
    if (!n) return '';
    return '<div class="fw" aria-label="Frame windows">' + a.map(function (w, i) {
      var h = (350 + i * (n > 1 ? 280 / (n - 1) : 0)) % 360, col = C.okc(w.c) || 'hsl(' + h + ',90%,70%)';
      return '<span style="color:' + col + '">' + C.esc(C.fwLabel(w)) + ':</span><span>' + C.esc(w.n) + '</span>';
    }).join('') + '</div>';
  };

    // ---------- shared: frame window distribution curve ----------
  C._fid = 0;
    C.fwCurve = function (ws) {
    var a = C.fwSort(ws), n = a.length;
    if (n < 2) return '';
    var id = 'fc' + (++C._fid), W = 240, H = 130, L = 10, R = 10, T = 16, B = 26, pw = W - L - R, ph = H - T - B, base = T + ph;
    var mx = Math.max.apply(0, a.map(function (w) { return +w.n || 0; })) || 1;
    var cols = a.map(function (w, i) { return C.okc(w.c) || 'hsl(' + ((350 + i * 280 / (n - 1)) % 360) + ',90%,70%)'; });
    var slot = pw / n, bw = Math.min(30, slot * 0.72), step = Math.ceil(n / 8), showN = n <= 12;
    var bars = '', tips = '', lab = '';
    a.forEach(function (w, i) {
      var v = +w.n || 0, h = v ? Math.max(1.5, v / mx * ph) : 0, x = L + slot * i + (slot - bw) / 2;
      bars += '<rect x="' + x.toFixed(1) + '" y="' + (base - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + cols[i] + '"/>';
      tips += '<rect x="' + (L + slot * i).toFixed(1) + '" y="' + T + '" width="' + slot.toFixed(1) + '" height="' + ph + '" fill="transparent"><title>' + C.esc(C.fwLabel(w)) + ': ' + C.esc(w.n) + '</title></rect>';
      var cx = L + slot * (i + 0.5);
      if (showN && v) lab += '<text x="' + cx.toFixed(1) + '" y="' + (base - h - 3).toFixed(1) + '" fill="' + cols[i] + '" font-size="9" text-anchor="middle" font-family="Barlow,sans-serif">' + v + '</text>';
      if (i % step === 0 || i === n - 1) lab += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" fill="#8d8d8d" font-size="10" text-anchor="middle" font-family="Barlow,sans-serif">' + C.esc(C.fwLabel(w)) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Frame window distribution"><defs>' +
      '<linearGradient id="' + id + 'v" gradientUnits="userSpaceOnUse" x1="0" y1="' + T + '" x2="0" y2="' + base + '"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient>' +
      '<mask id="' + id + 'm"><rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#' + id + 'v)"/></mask>' +
      '<filter id="' + id + 'b" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="4"/></filter></defs>' +
      '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + base + '" y2="' + base + '" stroke="#2a2a2a"/>' +
      '<g filter="url(#' + id + 'b)" opacity=".55">' + bars + '</g>' +
      '<g mask="url(#' + id + 'm)">' + bars + '</g>' +
      tips + lab +
      '<text x="' + L + '" y="10" fill="#8d8d8d" font-size="10" font-family="Barlow,sans-serif">' + mx + ' inputs max</text></svg>';
  };
  // table on the left, curve on the right (curve hidden when there are fewer than 2 rows)
  C.fwBlock = function (ws) {
    var t = C.fwHTML(ws);
    if (!t) return '';
    var c = C.fwCurve(ws);
    return c ? '<div class="fwb">' + t + '<div class="fwc">' + c + '</div></div>' : t;
  };
})(window.FWCDL);