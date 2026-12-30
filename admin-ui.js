(function(){
var $=function(i){return document.getElementById(i)},main=$('main');
var s=document.createElement('style');
s.textContent='.ed{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:32px;align-items:start}@media(max-width:1200px){.ed{grid-template-columns:1fr}}'+
'#pvw .embed{max-width:none;margin:0}#pvw:empty,#pvw:has(>p){aspect-ratio:16/9;border:2px dashed #2c2c2c;display:grid;place-items:center;text-align:center;padding:12px}#pvw:empty::before{content:"PASTE A LINK AND THE VIDEO SHOWS HERE";color:#5f5f5f;font-weight:600;letter-spacing:.1em}'+
'#prec{font:800 clamp(48px,6vw,88px)/1 var(--fd);color:var(--a);background:none;border:0;border-bottom:2px dashed #2c2c2c;border-radius:0;padding:0;height:auto}#prec:focus{border-color:var(--a)}#prec::placeholder{color:#24515a}#prec::-webkit-inner-spin-button{display:none}'+
'#tiers{display:none}#rs{-webkit-appearance:none;appearance:none;width:100%;height:10px;min-height:0;padding:0;border:0;border-radius:99px;margin:14px 0 6px;cursor:pointer;background:linear-gradient(90deg,#ef4444,#f97316 33%,#facc15 66%,#22c55e)}#rs::-webkit-slider-thumb{-webkit-appearance:none;width:8px;height:28px;border-radius:3px;background:#fff;box-shadow:0 0 0 3px #000}#rs::-moz-range-thumb{width:8px;height:28px;border:0;border-radius:3px;background:#fff}'+
'#cnotes{border-style:dashed}.sv{position:sticky;bottom:0;background:#0b0b0b;padding:12px 0;z-index:5}';
document.head.appendChild(s);
function build(){
var save=$('save'),url=$('vurl');if(!save||!url)return;
var card=save.closest('.card');if(card.querySelector('.ed'))return;
function f(el){return el&&el.closest('.f')}
var g=document.createElement('div');g.className='ed';var L=document.createElement('div'),R=document.createElement('div');g.append(L,R);
var cbf=f($('cbf')),notes=f($('cnotes'));
[$('pvw'),f(url),f($('by')),f($('tiers')),f($('tN'))].forEach(function(e){if(e)L.appendChild(e)});
var prec=f($('prec'));prec.querySelector('label').textContent='PRECISION SCORE (σ/s)';
[prec,f($('pstar')),f($('fw')),f(document.querySelector('.col.dc')),cbf].forEach(function(e){if(e)R.appendChild(e)});
card.querySelector('h2').after(g);if(notes)g.after(notes);
var row=save.closest('.row');row.classList.add('sv');save.title='Ctrl/Cmd + Enter';
/* reliability slider drives the hidden tier buttons */
var keys=['bad','unrel','semi','rel'],rs=document.createElement('input'),d=document.createElement('p');
rs.type='range';rs.id='rs';rs.min=0;rs.max=3;rs.step=1;rs.setAttribute('aria-label','Reliability');d.className='note';
$('tiers').before(rs,d);
function sync(){var on=$('tiers').querySelector('[aria-checked="true"]');if(!on)return;rs.value=keys.indexOf(on.dataset.k);rs.setAttribute('aria-valuetext',on.querySelector('b').textContent);d.textContent=on.querySelector('small').textContent}
rs.oninput=function(){$('tiers').querySelector('[data-k="'+keys[rs.value]+'"]').click()};
new MutationObserver(sync).observe($('relo'),{childList:true});sync();
/* paste a whole frame window table */
var box=document.createElement('details');box.innerHTML='<summary class="note">Paste a whole table</summary><textarea aria-label="Frame window table" placeholder="0-1: 5&#10;2: 14&#10;12+: 28"></textarea><button type="button" class="chip">Replace rows</button><p class="note" role="status"></p>';
$('fw').before(box);
box.querySelector('button').onclick=function(){
var re=/(\d+)\s*(?:(\+)|[-–]\s*(\d+))?\s*[:=]\s*(\d+)/g,t=box.querySelector('textarea').value,list=[],x;
while((x=re.exec(t)))list.push(x);
var msg=box.querySelector('p');if(!list.length){msg.textContent='No rows found. Use lines like 2-3: 14';return}
$('fw').querySelectorAll('.x').forEach(function(b){b.click()});
list.forEach(function(x){var r=$('fw').lastElementChild;r.querySelector('.a').value=x[1];if(x[2])r.querySelector('.pl').click();else r.querySelector('.b').value=x[3]||'';
var n=r.querySelector('.n');n.value=x[4];n.dispatchEvent(new Event('input',{bubbles:true}))});
msg.textContent='Filled '+list.length+' rows. Check them before saving.'};
}
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&(e.key==='Enter'||e.key.toLowerCase()==='s')&&$('save')&&!$('app').hidden){e.preventDefault();if(!e.repeat)$('save').click()}});
new MutationObserver(build).observe(main,{childList:true});build();
})();