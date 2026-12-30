// run once from the repo root: node patch4.js
const fs = require('fs'), out = {};
const load = (f) => out[f] || (out[f] = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
function swap(f, find, repl) {
  const p = load(f).split(find);
  if (p.length !== 2) throw new Error(f + ': expected one match for ' + find + ', found ' + (p.length - 1));
  out[f] = p.join(repl);
}

// 1. fx labels stuck to the top (the font shorthand was resetting line-height)
swap('fx.js', 'font:600 13px Barlow,sans-serif;opacity:0', 'font:600 13px/32px Barlow,sans-serif;opacity:0');

// 2. editing a counter lost its precision (broken placeholder swallowed value="")
swap('admin.html', 'placeholder="If none leave empty="', 'placeholder="None" value="');

// 3. ? button squished / off centre
swap('extras.js', '.rq{width:36px;height:36px;flex:none;', '.rq{box-sizing:border-box;width:36px;height:36px;min-height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center;flex:none;');
swap('extras.js', 'font:800 18px Barlow,sans-serif;cursor:pointer}', 'font:800 18px/1 Barlow,sans-serif;cursor:pointer}');
// the cause: this page style was hitting the header buttons too
swap('contributors.html', 'button,input,.b{min-height:40px;', 'main button,main input,.b{min-height:40px;');

// 4. admin applications: small stacked card
swap('extras.js', '.apl{position:fixed;right:16px;bottom:calc(var(--ft,28px) + 12px);z-index:30;padding:10px 20px;border-radius:999px;background:#00e5ff;color:#000;font:700 14px Barlow,sans-serif;text-decoration:none}',
  '.apl{position:fixed;right:16px;bottom:calc(var(--ft,28px) + 12px);z-index:30;display:flex;flex-direction:column;gap:2px;padding:12px 18px 12px 16px;border:1px solid #262626;border-left:3px solid #00e5ff;border-radius:12px;background:#0b0b0bee;color:#ececec;font:13px/1.35 Barlow,sans-serif;text-decoration:none;box-shadow:0 8px 24px #000a;transition:border-color .2s,transform .2s}.apl:hover,.apl:focus-visible{border-color:#00e5ff;transform:translateY(-2px)}.apl b{font-size:16px}.apl span{color:#00e5ff;font-weight:600}.apl small{color:#8d8d8d}');
swap('extras.js', "a.textContent='Admin Applications are Now Open! Apply Now'+(end?' · Closes '+end.toLocaleDateString('en-AU',{day:'numeric',month:'long'}):'')+' →';",
  "a.innerHTML='<b>Admin applications</b><span>Apply now</span>'+(end?'<small>Closes '+end.toLocaleDateString('en-AU',{day:'numeric',month:'long'})+'</small>':'');");

// 5. remove Rated+
const cfg = load('config.js'), at = cfg.lastIndexOf(';(function (C)');
if (at < 0 || !cfg.slice(at).includes('fwcdl_rp')) throw new Error('config.js: Rated+ block not found');
out['config.js'] = cfg.slice(0, at).trimEnd() + '\n';

for (const f in out) fs.writeFileSync(f, out[f]);
for (const f of ['api/ratedplus.js', 'patch3.js']) fs.rmSync(f, { force: true });
console.log('Patched: ' + Object.keys(out).join(', ') + '. Removed Rated+ files.');