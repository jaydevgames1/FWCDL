(function () {
  var C = window.FWCDL; if (!C) return;
  var now = new Date(), m = now.getMonth(), d = now.getDate();
  var qp = ''; try { qp = new URLSearchParams(location.search).get('xmas') || ''; } catch (e) {}
  // season: all of December plus Jan 1-6. ?xmas=1 forces it, ?xmas=day previews Christmas Day
  if (!(m === 11 || (m === 0 && d <= 6) || qp === '1' || qp === 'day')) return;
  var isDay = qp === 'day' || (m === 11 && d === 25);
  var KEY = 'fwcdl_xmas', on = true;
  try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg', raf = 0, rt = 0, saved404 = null;

  var s = document.createElement('style');
  s.textContent =
    '.xt{flex:none;width:36px;height:36px;border-radius:50%;border:2px solid #2c2c2c;background:#0b0b0b;font-size:16px;line-height:1;padding:0;cursor:pointer}' +
    '.xt:hover{border-color:#ef4444}.xt[aria-pressed="true"]{border-color:#22c55e}' +
    '.xt{display:flex;align-items:center;justify-content:center}.xt img{display:block;width:20px;height:20px;filter:brightness(0) invert(1)}' +
    'html.xmas{background:#000}html.xmas body{background:transparent}' +
    '#xs{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}' +
    '.xl{position:absolute;left:0;right:0;top:100%;height:20px;pointer-events:none;overflow:hidden;z-index:1}' +
    '.xl::before{content:"";position:absolute;left:0;right:0;top:0;height:2px;background:#262626}' +
    '.xl i{position:absolute;width:8px;height:11px;border-radius:50% 50% 50% 50%/40% 40% 60% 60%;background:var(--c);box-shadow:0 0 8px 2px var(--c);animation:xtw 2s infinite ease-in-out;animation-delay:var(--d)}' +
    'html.xday .xl i{animation-duration:.9s}' +
    '@keyframes xtw{0%,100%{opacity:1}50%{opacity:.3}}' +
    '@media(prefers-reduced-motion:reduce){.xl i{animation:none}}' +
    '.xl.xin::before{transform-origin:left;animation:xwire 1.4s ease-out both}' +
'.xl.xin i{animation:xdrop .5s cubic-bezier(.3,1.6,.5,1) var(--in) both}' +
'@keyframes xwire{from{transform:scaleX(0)}to{transform:scaleX(1)}}' +
'@keyframes xdrop{from{opacity:0;transform:translateY(-16px) scale(.3)}to{opacity:1;transform:none}}' +
    '.xhero{margin:14px 0 0;font:600 15px "Barlow",sans-serif;letter-spacing:.04em;color:#ef4444}';
  document.head.appendChild(s);

  /* ---------- toggle ---------- */
  var acct = document.getElementById('acct'), bellw = document.getElementById('bellw');
  var t = document.createElement('button');
  t.type = 'button'; t.className = 'xt'; t.innerHTML = '<img src="/tree.svg" alt="" width="20" height="20">';
  t.title = 'Christmas mode'; t.setAttribute('aria-label', 'Christmas mode');
  if (acct) acct.insertBefore(t, bellw || acct.firstChild);
  t.onclick = function () {
    on = !on;
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
    apply();
  };

  /* ---------- snow ---------- */
  var loop = null, szfn = null;
  function startSnow() {
    if (reduce || document.getElementById('xs')) return;
    var c = document.createElement('canvas'); c.id = 'xs'; c.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(c, document.body.firstChild);
    var x = c.getContext('2d'), W = 0, H = 0, F = [];
    function mk(any) {
      var r = .8 + Math.random() * 1.9;
      return { x: Math.random() * W, y: any ? Math.random() * H : -5, r: r, v: .3 + r * .35, p: Math.random() * 6.28, a: .35 + Math.random() * .45 };
    }
    szfn = function () {
      W = c.width = window.innerWidth; H = c.height = window.innerHeight;
      var n = Math.max(40, Math.min(120, Math.round(W / 14))) * (isDay ? 2 : 1);
      while (F.length < n) F.push(mk(true));
      F.length = n;
    };
    loop = function (ts) {
      x.clearRect(0, 0, W, H);
      for (var i = 0; i < F.length; i++) {
        var f = F[i];
        f.y += f.v; f.x += Math.sin(ts / 1400 + f.p) * .35;
        if (f.y > H + 5) F[i] = f = mk(false);
        x.globalAlpha = f.a; x.fillStyle = '#fff';
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.2832); x.fill();
      }
      raf = requestAnimationFrame(loop);
    };
    szfn(); window.addEventListener('resize', szfn);
    raf = requestAnimationFrame(loop);
  }
  function stopSnow() {
    cancelAnimationFrame(raf); raf = 0;
    var c = document.getElementById('xs');
    if (c) c.remove();
    if (szfn) { window.removeEventListener('resize', szfn); szfn = null; }
  }
  // pause the snow while the tab is hidden
  document.addEventListener('visibilitychange', function () {
    if (!document.getElementById('xs')) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf && loop) raf = requestAnimationFrame(loop);
  });

  /* ---------- lights under the header ---------- */
  function lights() {
    var h = document.getElementById('hdr'); if (!h) return;
    var l = document.getElementById('xl');
    if (!l) { l = document.createElement('div'); l.id = 'xl'; l.className = 'xl'; l.setAttribute('aria-hidden', 'true'); h.appendChild(l); }
    var col = ['#ef4444', '#22c55e', '#facc15', '#00e5ff'], n = Math.ceil(window.innerWidth / 34), o = '';
    for (var i = 0; i < n; i++) {
      var sag = Math.round(5 * Math.sin(Math.PI * (i % 8) / 7));
      o += '<i style="left:' + (i * 34 + 12) + 'px;top:' + (2 + sag) + 'px;--c:' + col[i % 4] + ';--d:-' + ((i * 0.37) % 2).toFixed(2) + 's;--in:' + ((i * 34 + 12) / window.innerWidth * 1.4).toFixed(2) + 's"></i>';
    }
    l.innerHTML = o;
  }
  function onResize() { clearTimeout(rt); rt = setTimeout(function () { if (on) lights(); }, 150); }
  window.addEventListener('resize', onResize);

  /* ---------- santa hat on the logo ---------- */
  function hat(add) {
    var svg = document.querySelector('.brand svg'); if (!svg) return;
    var old = svg.querySelector('.xh'); if (old) old.remove();
    if (!add) return;
    var g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'xh');
    g.innerHTML = '<path d="M14.5 10.5C15 4.5 19 .5 25.5 2c-2 2-2 6 .5 8.5z" fill="#ef4444"/><rect x="13.5" y="9.5" width="14" height="3.4" rx="1.7" fill="#fff"/><circle cx="26" cy="2.2" r="2.3" fill="#fff"/>';
    svg.appendChild(g);
  }

  /* ---------- ??? tab ---------- */
  function tab(add) {
    var nav = document.querySelector('.nav'), old = document.getElementById('xn');
    if (old) old.remove();
    if (!add || !nav) return;
    var a = document.createElement('a'); a.id = 'xn'; a.href = '/xmas'; a.textContent = '???';
    if (/^\/xmas\/?$/.test(location.pathname)) a.setAttribute('aria-current', 'page');
    nav.appendChild(a);
  }

  /* ---------- festive text (home hero + 404) ---------- */
  function text(add) {
    var lead = document.querySelector('.hero .lead'), old = document.getElementById('xh');
    if (old) old.remove();
    if (add && lead) {
      var p = document.createElement('p'); p.id = 'xh'; p.className = 'xhero';
      p.textContent = (isDay ? 'Merry Christmas' : 'Happy holidays') + ' from the FWCDL team 🎄';
      lead.parentNode.insertBefore(p, lead.nextSibling);
    }
    var m4 = document.getElementById('nf');
    if (m4) {
      if (saved404 === null) saved404 = m4.textContent;
      m4.textContent = add ? 'That page got lost on the sleigh. Santa has been notified.' : saved404;
    }
  }

  function apply() {
    t.setAttribute('aria-pressed', on);
    var h = document.documentElement;
    h.classList.toggle('xmas', on); h.classList.toggle('xday', on && isDay);
    if (on) { startSnow(); lights(); } else { stopSnow(); var l = document.getElementById('xl'); if (l) l.remove(); }
    hat(on); tab(on); text(on);
  }
  var SEEN = 'fwcdl_xmas_seen', first = false;
try {
  var last = parseInt(localStorage.getItem(SEEN), 10);
  first = isNaN(last) || Date.now() - last > 6 * 36e5;   // 6 hours away = play it again
  localStorage.setItem(SEEN, String(Date.now()));
} catch (e) {}
if (qp === 'intro') first = true;                         // ?xmas=intro to test it
apply();
if (first && on && !reduce) {
  var xl = document.getElementById('xl');
  if (xl) { xl.classList.add('xin'); setTimeout(function () { xl.classList.remove('xin'); }, 2600); }
}
})();