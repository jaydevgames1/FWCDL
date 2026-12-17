// Reliability badges for the List page + suggestion box.
// Each level row needs  data-slug="tidalwave"  (use FWSlug.slugOf(level)).  Then:
//   FWRel.init({ rows: '[data-slug]', mount: '.level-meta' })   // mount = where the badge goes inside a row (default: the row)
(function () {
  const COLORS = ['#e5484d', '#f76b15', '#f5d90a', '#46a758', '#30a46c'];
  const css = `
  .fwrel{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;border:1px solid #8884;background:#8881;font:600 12px system-ui;cursor:pointer;user-select:none}
  .fwrel:hover{background:#8882}
  .fwrel .bars{display:inline-flex;gap:2px;align-items:flex-end;height:12px}
  .fwrel .bars i{width:3px;border-radius:1px;background:#8885}
  .fwrel .fw{opacity:.7;font-weight:500}
  .fwpop{position:fixed;inset:0;background:#0008;display:grid;place-items:center;z-index:9999}
  .fwpop>div{background:#16161c;color:#eee;border-radius:14px;padding:20px;width:min(360px,92vw);font:14px system-ui;box-shadow:0 20px 60px #000a}
  .fwpop h3{margin:0 0 4px}.fwpop small{opacity:.6}
  .fwpop .stars{display:flex;gap:6px;margin:12px 0}
  .fwpop .stars button{flex:1;padding:10px 0;border-radius:8px;border:1px solid #fff3;background:#fff1;color:inherit;cursor:pointer;font-weight:700}
  .fwpop .stars button.on{background:var(--c);color:#111;border-color:transparent}
  .fwpop input,.fwpop textarea{width:100%;box-sizing:border-box;margin-top:6px;padding:8px;border-radius:8px;border:1px solid #fff3;background:#0003;color:inherit;font:inherit}
  .fwpop .go{margin-top:12px;width:100%;padding:10px;border:0;border-radius:8px;background:#7c5cff;color:#fff;font-weight:700;cursor:pointer}`;

  function bars(avg, n) {
    const lit = n < 3 ? 0 : Math.round(avg);
    return '<span class="bars">' + [1, 2, 3, 4, 5].map((i) =>
      `<i style="height:${4 + i * 1.6}px;${i <= lit ? 'background:' + COLORS[lit - 1] : ''}"></i>`).join('') + '</span>';
  }
  function badge(d) {
    d = d || { rel: { avg: 0, n: 0, label: 'Needs votes' }, fw: { med: null, n: 0 } };
    return bars(d.rel.avg, d.rel.n) + '<span>' + d.rel.label + '</span>' +
      (d.fw.med ? `<span class="fw">${d.fw.med}f</span>` : '');
  }

  async function popup(slug, name, onDone) {
    const el = document.createElement('div');
    el.className = 'fwpop';
    let rel = null;
    el.innerHTML = `<div><h3>${name}</h3><small>How reliable is this level's frame window?</small>
      <div class="stars">${[1, 2, 3, 4, 5].map((i) => `<button data-v="${i}" style="--c:${COLORS[i - 1]}">${i}</button>`).join('')}</div>
      <small>1 = cursed, 5 = rock solid</small>
      <label><br>Suggest the FW (frames, optional)<input type="number" min="1" max="60" id="fwv"></label>
      <label><br>Note for the mods (optional)<textarea id="fwn" rows="2" maxlength="280"></textarea></label>
      <button class="go">Send</button></div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target === el) return el.remove();
      const v = e.target.closest('[data-v]');
      if (v) { rel = +v.dataset.v; el.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', b === v)); }
      if (e.target.classList.contains('go')) {
        const fw = el.querySelector('#fwv').value, note = el.querySelector('#fwn').value;
        if (rel == null && !fw) return;
        fetch('/api/reliability', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, rel, fw: fw ? +fw : null, note }) })
          .then((r) => r.ok ? (el.remove(), onDone()) : r.json().then((j) => alert(j.error || 'Failed')));
      }
    });
  }

  async function init(opt) {
    opt = Object.assign({ rows: '[data-slug]', mount: null }, opt);
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const paint = async () => {
      let data = {};
      try { data = await (await fetch('/api/reliability')).json(); } catch (e) { /* badges just show "Needs votes" */ }
      document.querySelectorAll(opt.rows).forEach((row) => {
        const slug = row.dataset.slug;
        let b = row.querySelector('.fwrel');
        if (!b) {
          b = document.createElement('span'); b.className = 'fwrel'; b.title = 'Vote on reliability / suggest an FW';
          b.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault();
            popup(slug, row.dataset.name || slug, paint); });
          (opt.mount && row.querySelector(opt.mount) || row).appendChild(b);
        }
        b.innerHTML = badge(data[slug]);
      });
    };
    paint();
    return { refresh: paint };
  }
  window.FWRel = { init };
})();