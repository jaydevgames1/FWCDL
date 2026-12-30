(function(){
var C=window.FWCDL,$=function(i){return document.getElementById(i)};
var s=document.createElement('style');
s.textContent='.fx.fx{display:inline-flex;flex:none;align-items:center;padding:0;border:0;background:none;min-height:44px;cursor:pointer}.fx .ic{position:relative;z-index:1;width:44px;height:44px;flex:none;border-radius:50%;background:#0b0b0b;border:2px solid var(--k);display:grid;place-items:center;transition:transform .3s}.fx svg{width:22px;height:22px;fill:none;stroke:var(--k);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;overflow:visible}'+
'.fx .tx,#cpt{max-width:0;margin:0;padding:0;border:0;overflow:hidden;white-space:nowrap;height:32px;line-height:32px;background:var(--k);color:#000;font:600 13px/32px Barlow,sans-serif;opacity:0;transition:max-width .3s,padding .3s,margin .3s,opacity .2s}.fx .tx{border-radius:0 99px 99px 0}'+
'.fx:hover .tx,.fx:focus-visible .tx,.fxg:hover .tx,.fxg:focus-within .tx{max-width:160px;margin-left:-22px;padding:0 12px 0 28px;opacity:1}.fx:hover .ic{transform:scale(1.08)}'+
'.fxg{display:inline-flex;align-items:center}#cpt{cursor:pointer;border-radius:99px}.fxg:hover #cpt,.fxg:focus-within #cpt{max-width:140px;margin-left:4px;padding:0 12px;opacity:1}'+
'.fx-stb svg path{transition:fill .35s}.fx-stb.on svg path{fill:var(--k)}.fx-stb.pop.on svg{animation:fxpop .6s}.fx-stb:hover svg{animation:fxpop .6s}.fx-rpt:hover svg{animation:fxshake .5s}.fx-vote:hover svg,.fx-cp:hover svg{animation:fxhop .5s}.fx-cmp:hover svg{animation:fxtilt 1.2s infinite}'+
'@keyframes fxpop{0%{transform:scale(.4) rotate(-72deg)}60%{transform:scale(1.35)}}@keyframes fxshake{25%{transform:rotate(-14deg)}75%{transform:rotate(12deg)}}@keyframes fxhop{50%{transform:translateY(-4px)}}@keyframes fxtilt{25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}@media(prefers-reduced-motion:reduce){.fx *{animation:none!important;transition:none!important}}.dcb{width:18px;height:18px;margin-left:6px;vertical-align:-3px}';
document.head.appendChild(s);
var clip='<path d="M8 4H5v17h14V4h-3M9 2.5h6v4H9z"/>';
var I={stb:['#facc15','<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>','Star Counter'],
cp:['#a78bfa',clip+'<path d="M8.5 11h7M8.5 15h7"/>','Copy link'],
cmp:['#00e5ff','<path d="M12 4v17M7 21h10M4 6h16M4 6l-2.5 7h5zM20 6l-2.5 7h5z"/>','Compare'],
vote:['#60a5fa',clip+'<path d="M8.5 14l2.5 2.5 4.5-5"/>','Voting'],
rpt:['#ef4444','<path d="M12 3L2 20.5h20zM12 10v4.5M12 17.5v.1"/>','Report']};
Object.keys(I).forEach(function(id){var el=$(id),d=I[id];if(!el)return;
function paint(){if(el.querySelector('.ic'))return;var t=el.textContent,label=/Copied/.test(t)?'Copied!':/Starred/.test(t)?'Starred':d[2];
el.classList.add('fx','fx-'+id);el.classList.remove('btn');el.style.setProperty('--k',d[0]);el.classList.toggle('on',label==='Starred');el.setAttribute('aria-label',label);
el.innerHTML='<i class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+d[1]+'</svg></i><span class="tx">'+label+'</span>'}
el.addEventListener('click',function(){el.classList.add('pop');setTimeout(function(){el.classList.remove('pop')},700)});
new MutationObserver(paint).observe(el,{childList:true});paint()});
function copy(t,done){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(done,function(){prompt('Copy this',t)})}
var cp=$('cp');
if(cp&&$('list')){
var g=document.createElement('span');g.className='fxg';cp.before(g);g.appendChild(cp);
var tb=document.createElement('button');tb.type='button';tb.id='cpt';tb.textContent='Copy table';tb.style.setProperty('--k','#a78bfa');g.appendChild(tb);
tb.onclick=function(){var d=cur&&(cur.upcoming?cur.u:dOf(cur,src)),say=function(m){tb.textContent=m;setTimeout(function(){tb.textContent='Copy table'},1500)};
if(!d||!C.hasFW(d))return say('No table yet');
copy([cur.name+(d.counter_by?' (counter by '+d.counter_by+')':'')].concat(C.hasPrec(d.precision)?['Precision: '+C.precFull(d.precision,d.precision_star)+' σ/s']:[],C.fwSort(d.windows).map(function(w){return C.fwLabel(w)+': '+w.n}),d.cbf?['CBF on']:[]).join('\n'),function(){say('Copied!')})};
/* random level (R) and counter coverage */
function random(){var a=document.querySelectorAll('#list .item');if(a.length)a[Math.floor(Math.random()*a.length)].click()}
var rb=document.createElement('button');rb.type='button';rb.className='chip';rb.textContent='Random';rb.title='Random level (R)';rb.onclick=random;document.querySelector('.srch').appendChild(rb);
document.addEventListener('keydown',function(e){if(e.key.toLowerCase()==='r'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&!document.querySelector('dialog[open]'))random()});
var cov=document.createElement('p');cov.className='srcn';$('list').before(cov);
function count(){var a=[].slice.call(document.querySelectorAll('#list .au')),n=a.filter(function(x){return x.textContent!=='No counter'}).length;cov.textContent=a.length?n+' of '+a.length+' levels shown have a counter ('+Math.round(n/a.length*100)+'%)':''}
new MutationObserver(count).observe($('list'),{childList:true});count()}
function profileLink(){var p=$('pfm');if(p&&!p.querySelector('[href="/profile"]'))p.querySelector('.pfn').insertAdjacentHTML('afterend','<a href="/profile">Profile</a>')}
var ac=$('acctp');if(ac){new MutationObserver(profileLink).observe(ac,{childList:true,subtree:true});profileLink()}
if(location.pathname.indexOf('/creator')===0&&C.configured())C.sb().rpc('discord_badges').then(function(x){var has=x.data||[],main=$('main');
function badge(){main.querySelectorAll('.cn,.ph h1').forEach(function(n){if(!n.querySelector('.dcb')&&has.indexOf(C.creatorKey(n.textContent))>-1)n.insertAdjacentHTML('beforeend','<img class="dcb" src="/discord.svg" alt="In the Discord server">')})}
new MutationObserver(badge).observe(main,{childList:true,subtree:true});badge()});
})();