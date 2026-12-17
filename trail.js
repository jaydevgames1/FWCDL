// FWTrail: a fading comet tail for Guess the Window (fwcdl.com/games/guessthewindow).
// Works with any 2D canvas. Hook it up like this:
//
//   const tail = FWTrail.create({ max: 40, life: 600 });
//   canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); tail.add(e.clientX - r.left, e.clientY - r.top); });
//   (function loop(){ ctx.clearRect(0,0,canvas.width,canvas.height); /* ...draw game... */ tail.draw(ctx); requestAnimationFrame(loop); })();
//
//   tail.burst(x, y, '#46a758')  // call on a correct guess for a spark burst
//   tail.setHue(hue)             // e.g. tie hue to how close the guess is
(function (root) {
  function create(opt) {
    opt = Object.assign({ max: 40, life: 600, width: 10, hue: 265 }, opt);
    let pts = [], sparks = [];
    const now = () => performance.now();
    return {
      setHue(h) { opt.hue = h; },
      add(x, y) {
        const last = pts[pts.length - 1];
        if (last && Math.abs(last.x - x) + Math.abs(last.y - y) < 2) return;
        pts.push({ x, y, t: now() });
        if (pts.length > opt.max) pts.shift();
      },
      burst(x, y, color) {
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3.5;
          sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: now(), color: color || '#fff' });
        }
      },
      draw(ctx) {
        const t = now();
        pts = pts.filter((p) => t - p.t < opt.life);
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const k = 1 - (t - b.t) / opt.life;               // 1 = fresh head, 0 = gone
          ctx.strokeStyle = `hsla(${opt.hue + (1 - k) * 60},95%,${55 + k * 20}%,${k * 0.9})`;
          ctx.lineWidth = Math.max(0.5, opt.width * k);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        sparks = sparks.filter((s) => t - s.t < 700);
        sparks.forEach((s) => {
          s.x += s.vx; s.y += s.vy; s.vy += 0.06;
          ctx.globalAlpha = 1 - (t - s.t) / 700;
          ctx.fillStyle = s.color;
          ctx.fillRect(s.x, s.y, 3, 3);
        });
        ctx.restore();
        return pts.length > 0 || sparks.length > 0;
      },
      clear() { pts = []; sparks = []; }
    };
  }

  function hexHue(hex) {
    const n = parseInt(String(hex || '').slice(1), 16);
    if (isNaN(n)) return 190;
    const r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 190;
    const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (Math.round(h * 60) + 360) % 360;
  }

  function mount(opt) {
    opt = Object.assign({ z: 150, width: 12, life: 650 }, opt);
    const noop = { setHue() {}, setColor() {}, add() {}, burst() {}, clear() {}, destroy() {} };
    if (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches) return noop;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:' + opt.z;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d'), tail = create(opt);
    let raf = 0;
    function size() {
      const d = Math.min(2, root.devicePixelRatio || 1);
      canvas.width = Math.round(root.innerWidth * d);
      canvas.height = Math.round(root.innerHeight * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    function frame() {
      ctx.clearRect(0, 0, root.innerWidth, root.innerHeight);
      raf = tail.draw(ctx) ? requestAnimationFrame(frame) : 0;
    }
    function wake() { if (!raf) raf = requestAnimationFrame(frame); }
    function move(e) { tail.add(e.clientX, e.clientY); wake(); }
    size();
    root.addEventListener('resize', size);
    root.addEventListener('pointermove', move, { passive: true });
    return {
      setHue(h) { tail.setHue(h); },
      setColor(hex) { tail.setHue(hexHue(hex)); },
      add(x, y) { tail.add(x, y); wake(); },
      burst(x, y, c) { tail.burst(x, y, c); wake(); },
      clear() { tail.clear(); ctx.clearRect(0, 0, root.innerWidth, root.innerHeight); },
      destroy() {
        cancelAnimationFrame(raf); raf = 0;
        root.removeEventListener('resize', size);
        root.removeEventListener('pointermove', move);
        canvas.remove();
      }
    };
  }
  root.FWTrail = { create, mount, hexHue };
})(typeof self !== 'undefined' ? self : this);