(function(){
var C=window.FWCDL,E=C.esc,A=C.APPLY||{};
var R={founder:['Co-Founder','#3b82f6','Placeholder: runs FWCDL and has the final say.'],head:['Head List Admin','#ef4444','Placeholder: leads the List Admins, with founder permissions.'],admin:['List Admin','#fca5a5','Placeholder: reviews counters. Cannot delete them.'],verifier:['List Verifier','#22c55e','Placeholder: checks counters. Your suggestions and reports go first, and your vote counts 3×.']};
var s=document.createElement('style');
s.textContent='.apl{position:fixed;right:16px;bottom:calc(var(--ft,28px) + 12px);z-index:30;display:flex;flex-direction:column;gap:2px;padding:12px 18px 12px 16px;border:1px solid #262626;border-left:3px solid #00e5ff;border-radius:12px;background:#0b0b0bee;color:#ececec;font:13px/1.35 Barlow,sans-serif;text-decoration:none;box-shadow:0 8px 24px #000a;transition:border-color .2s,transform .2s}.apl:hover,.apl:focus-visible{border-color:#00e5ff;transform:translateY(-2px)}.apl b{font-size:16px}.apl span{color:#00e5ff;font-weight:600}.apl small{color:#8d8d8d}.rq{box-sizing:border-box;width:36px;height:36px;min-height:36px;padding:0;display:inline-flex;align-items:center;justify-content:center;flex:none;border-radius:50%;border:2px solid;background:#0b0b0b;font:800 18px/1 Barlow,sans-serif;cursor:pointer}.rd{margin:auto;background:#0b0b0b;color:#ececec;border:2px solid;border-radius:12px;padding:28px;width:min(380px,85vw);text-align:center;font-family:Barlow,sans-serif}.rd::backdrop{background:#000c}.rd img{width:120px;height:120px;object-fit:contain}img.crn{width:18px!important;height:18px!important;position:static!important;background:none!important;display:inline;object-fit:contain;vertical-align:-3px;margin-right:6px}';
document.head.appendChild(s);
var end=A.closes?new Date(A.closes+'T23:59:59'):null;
if(A.open&&/^https:\/\//i.test(A.url)&&!(end&&Date.now()>end)){var a=document.createElement('a');a.className='apl';a.href=A.url;a.target='_blank';a.rel='noopener';a.innerHTML='<b>Admin applications</b><span>Apply now</span>'+(end?'<small>Closes '+end.toLocaleDateString('en-AU',{day:'numeric',month:'long'})+'</small>':'');document.body.appendChild(a)}
if(!C.configured()||typeof supabase==='undefined')return;
var sb=C.sb(),role=null,MAP={},SRC={};
/* your /crowns/<role>.svg at any size; a plain crown in the role colour if the file is missing */
var ready=Promise.all(Object.keys(R).map(async function(k){
try{var r=await fetch('/crowns/'+k+'.svg');if(!r.ok)throw 0;var d=new DOMParser().parseFromString(await r.text(),'image/svg+xml'),v=d.documentElement;if(v.nodeName!=='svg')throw 0;
var w=parseFloat(v.getAttribute('width')),h=parseFloat(v.getAttribute('height'));if(!v.getAttribute('viewBox')&&w&&h)v.setAttribute('viewBox','0 0 '+w+' '+h);v.setAttribute('width',64);v.setAttribute('height',64);
SRC[k]='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(v))}
catch(e){SRC[k]='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="'+R[k][1]+'"><path d="M2 7l5 4 5-7 5 7 5-4-2 12H4z"/></svg>')}}));
function add(el,k){if(el&&R[k]&&!el.querySelector('.crn'))el.insertAdjacentHTML('afterbegin','<img class="crn" alt="'+R[k][0]+'" title="'+R[k][0]+'" src="'+SRC[k]+'">')}
function scan(){
add(document.querySelector('#pfm .pfn'),role);
document.querySelectorAll('img[src^="/crowns/"]').forEach(function(i){var k=i.getAttribute('src').slice(8,-4);if(SRC[k])i.src=SRC[k]});
document.querySelectorAll('.cn,.ph h1,.au,#vnote a').forEach(function(e){add(e,MAP['c:'+e.textContent.trim().toLowerCase()])});
document.querySelectorAll('#founders .nm,#admins .nm').forEach(function(e){add(e,MAP['n:'+e.textContent.trim().toLowerCase()])});
document.querySelectorAll('#l .r img.av').forEach(function(i){add(i.nextElementSibling,MAP['a:'+i.getAttribute('src')])})}
function popup(){var r=R[role],d=document.createElement('dialog');d.className='rd';d.style.borderColor=r[1];
d.innerHTML='<img alt="" src="'+SRC[role]+'"><h2 style="color:'+r[1]+'">You Are A '+E(r[0])+'</h2><p>'+E(r[2])+'</p><button type="button">Close</button>';
d.querySelector('button').onclick=function(){d.close()};d.onclose=function(){d.remove()};document.body.appendChild(d);d.showModal()}
async function load(){
await ready;
var m=await sb.rpc('crowns');(m.data||[]).forEach(function(x){MAP[x.kind+':'+x.key]=x.role});
role=null;var u=((await sb.auth.getSession()).data.session||{}).user;
if(u&&!u.is_anonymous){var x=await sb.rpc('my_role');role=R[x.data]?x.data:null;
if(!role)role=(await sb.rpc('is_founder')).data===true?'founder':(await sb.rpc('is_admin')).data===true?'admin':null}
var old=document.getElementById('rq'),acct=document.getElementById('acct');if(old)old.remove();
if(role&&acct){var b=document.createElement('button');b.id='rq';b.className='rq';b.type='button';b.textContent='?';b.title='Your role';b.style.color=b.style.borderColor=R[role][1];b.onclick=function(e){e.stopPropagation();popup()};acct.insertBefore(b,acct.firstChild)}
scan();if(!load.on){load.on=true;new MutationObserver(scan).observe(document.body,{childList:true,subtree:true})}}
sb.auth.onAuthStateChange(function(){setTimeout(load,0)});
})();