window.FWCDL = {
  SUPABASE_URL: 'https://phoreasckcqmxcpcseja.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBob3JlYXNja2NxbXhjcGNzZWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NjMxNDMsImV4cCI6MjExMTQzOTE0M30.OsXvplUiOdV6Cma-hPQcoCK9XoewR7iW4QVAgWUURd0',
  // ====== usually leave these alone ======
  AREDL_BASE: 'https://api.aredl.net/v2/api/aredl',
  LIST_SIZE: 100000        
};
(function (C) {
  C.configured = function () { return !/YOUR-/.test(C.SUPABASE_URL + C.SUPABASE_ANON_KEY); };
  C.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // fetch JSON, retrying once or twice if AREDL rate-limits for some damn reason (429)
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

  // ---------- shared: logo, favicon, header + nav ----------
  C.LOGO = '<svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 12V4h8M28 4h8v8M36 28v8h-8M12 36H4v-8" stroke="#ececec" stroke-width="2.5"/><g fill="#ececec" opacity=".55"><rect x="8.5" y="15" width="3" height="10"/><rect x="13.5" y="13" width="3" height="14"/><rect x="23.5" y="13" width="3" height="14"/><rect x="28.5" y="15" width="3" height="10"/></g><rect x="18.5" y="9" width="3" height="22" fill="#00e5ff"/></svg>';
  C.favicon = function () {
    var l = document.createElement('link');
    l.rel = 'icon'; l.type = 'image/svg+xml';
    l.href = 'data:image/svg+xml,' + encodeURIComponent(C.LOGO.replace('width="36" height="36" ', 'xmlns="http://www.w3.org/2000/svg" width="64" height="64" '));
    document.head.appendChild(l);
  };
  C.NAV = [['home', 'Home', '/home'], ['list', 'List', '/list'], ['graph', 'Graph', '/graph'], ['credits', 'Credits', '/credits']];
  // one shared Supabase client for the whole page
  C.sb = function () {
    if (!C._sb) C._sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce' } });
    return C._sb;
  };
  C.mountHeader = function (active) {
    C.favicon();
    var s = document.createElement('style');
    s.textContent =
      ".bar{height:64px;display:flex;align-items:center;gap:28px;padding:0 24px;border-bottom:1px solid #1c1c1c;background:#000;position:sticky;top:0;z-index:20}" +
      ".brand{display:flex;align-items:center;gap:12px;color:#ececec;text-decoration:none}" +
      ".brand b{font:800 30px/1 'Barlow Condensed',sans-serif;letter-spacing:.03em}.brand b i{font-style:normal;color:#00e5ff}" +
      ".nav{display:flex;height:100%;gap:6px;margin-right:auto}" +
      ".nav a{display:flex;align-items:center;padding:0 14px;height:100%;color:#fff;font:600 16px 'Barlow',sans-serif;border-bottom:3px solid transparent;text-decoration:none}" +
      ".nav a:hover{background:#0b0b0b}.nav a[aria-current='page']{border-bottom-color:#00e5ff}" +
      ".acct{display:flex;align-items:center;gap:12px}" +
      ".hc{min-height:36px;padding:0 14px;border-radius:999px;border:0;background:#00e5ff;color:#000;font:600 13px 'Barlow',sans-serif;cursor:pointer}.hc:hover{filter:brightness(1.1)}" +
      ".pf{position:relative}.pfb{width:40px;height:40px;border-radius:50%;border:2px solid #2c2c2c;background:#0b0b0b;padding:0;cursor:pointer;overflow:hidden;color:#00e5ff;font:700 18px 'Barlow Condensed',sans-serif;display:flex;align-items:center;justify-content:center}" +
      ".pfb:hover,.pfb[aria-expanded='true']{border-color:#00e5ff}.pfb img{width:100%;height:100%;object-fit:cover}" +
      ".pfm{position:absolute;right:0;top:48px;min-width:200px;background:#0b0b0b;border:1px solid #2c2c2c;border-radius:8px;padding:6px;display:flex;flex-direction:column;z-index:30}.pfm[hidden]{display:none}" +
      ".pfm .pfn{padding:10px 12px;font:600 15px 'Barlow',sans-serif;border-bottom:1px solid #1c1c1c;margin-bottom:4px;overflow-wrap:anywhere;color:#ececec}" +
      ".pfm a,.pfm button{min-height:44px;display:flex;align-items:center;padding:0 12px;background:none;border:0;border-radius:4px;text-align:left;cursor:pointer;font:600 14px 'Barlow',sans-serif;width:100%;color:#ececec;text-decoration:none}" +
      ".pfm a:hover,.pfm button:hover{background:#151515;color:#00e5ff}" +
      "@media(max-width:640px){.bar{gap:10px;padding:0 10px}.brand b{display:none}.nav a{padding:0 9px;font-size:14px}.hc{padding:0 10px}}";
    document.head.appendChild(s);
    var el = document.getElementById('hdr');
    el.className = 'bar';
    el.innerHTML = '<a class="brand" href="/home" aria-label="FWCDL home">' + C.LOGO + '<b>FWC<i>DL</i></b></a><nav class="nav" aria-label="Pages">' +
      C.NAV.map(function (n) { return '<a href="' + n[2] + '"' + (n[0] === active ? ' aria-current="page"' : '') + '>' + n[1] + '</a>'; }).join('') +
      '</nav><div class="acct" id="acct"></div>';
    if (!C.configured() || typeof supabase === 'undefined') return;
    var sb = C.sb(), acct = document.getElementById('acct');
    function render(user) {
      var h = '';
      if (user && !user.is_anonymous) {
        var m = user.user_metadata || {}, nm = (m.custom_claims && m.custom_claims.global_name) || m.full_name || m.name || 'Signed in';
        h = '<div class="pf"><button type="button" class="pfb" id="pfb" aria-haspopup="true" aria-expanded="false" aria-label="Account menu">' + (m.avatar_url ? '<img src="' + C.esc(m.avatar_url) + '" alt="">' : C.esc(nm.charAt(0).toUpperCase())) + '</button><div class="pfm" id="pfm" hidden><div class="pfn">' + C.esc(nm) + '</div><a href="/admin" id="adl" hidden>Admin page</a><button type="button" id="so">Sign out</button></div></div>';
      } else h = '<button class="hc" id="si" type="button">Sign in with Discord</button>';
      acct.innerHTML = h;
      var pfb = document.getElementById('pfb'), si = document.getElementById('si');
      if (pfb) {
        pfb.onclick = function (e) { e.stopPropagation(); var mn = document.getElementById('pfm'), o = mn.hidden; mn.hidden = !o; pfb.setAttribute('aria-expanded', o); };
        document.getElementById('so').onclick = function () { sb.auth.signOut(); };
        setTimeout(function () { sb.rpc('is_admin').then(function (r) { var a = document.getElementById('adl'); if (r.data === true && a) a.hidden = false; }); }, 0);
      }
      if (si) si.onclick = function () { sb.auth.signInWithOAuth({ provider: 'discord', options: { redirectTo: location.origin + location.pathname } }); };
    }
    sb.auth.onAuthStateChange(function (_e, s) { render(s && s.user); });
    document.addEventListener('click', function () { var mn = document.getElementById('pfm'); if (mn && !mn.hidden) { mn.hidden = true; document.getElementById('pfb').setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var mn = document.getElementById('pfm'); if (mn && !mn.hidden) { mn.hidden = true; document.getElementById('pfb').setAttribute('aria-expanded', 'false'); document.getElementById('pfb').focus(); } } });
  };

  // ---------- shared: ranks and colours ----------
  C.rankLabel = function (p) { return '#' + p + (p <= 150 ? ' ON POINTERCRATE' : ' ON THE AREDL'); };
  C.rankText = function (p) { return '#' + p + ' on ' + (p <= 150 ? 'Pointercrate' : 'the AREDL'); };
  C.okc = function (c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : null; };
  C.PALETTE = [['Pink', '#ff6b8a'], ['Red', '#ef4444'], ['Orange', '#fb923c'], ['Yellow', '#fde047'], ['Green', '#4ade80'], ['Cyan', '#22d3ee'], ['Blue', '#60a5fa'], ['Purple', '#a78bfa'], ['White', '#ffffff'], ['Black', '#000000']];
  // colour picker: preset list + custom. cls = extra class so you can find it again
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
})(window.FWCDL);

// if you're reading this this NOT AI THIS IS MADE BY A HUMAN