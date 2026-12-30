// run once from the repo root: node patch.js
const fs=require('fs'),out={};
function sub(f,find,make){out[f]=out[f]||fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const p=out[f].split(find);if(p.length!==2)throw new Error(f+': expected one match for '+find+', found '+(p.length-1));
out[f]=p[0]+make(find)+p[1]}
const before=(f,a,t)=>sub(f,a,m=>t+m),after=(f,a,t)=>sub(f,a,m=>m+t),swap=(f,a,t)=>sub(f,a,()=>t);
let f='config.js';
before(f,"  gamesAvailable: false,",`  APPLY: { open: false, url: 'https://example.com', closes: '2027-01-31' },\n`);
after(f,"    C.mountTip();\n",`    var ex = document.createElement('script'); ex.src = '/extras.js'; ex.defer = true; document.head.appendChild(ex);\n`);
f='list.html';
before(f,'<div class="f"><label for="srel">',`<div class="f"><label style="justify-content:flex-start;gap:8px"><input type="checkbox" id="scbf" style="width:auto;min-height:0">Counter was made with CBF on</label></div>\n`);
swap(f,"suggested_windows:ws.length?ws:null});","suggested_windows:ws.length?ws:null,cbf:$('scbf').checked});");
after(f,"+(src==='nan'?' (reference)':'')","+(d.cbf?' <b style=\"border:1px solid;border-radius:3px;padding:0 5px;color:#facc15\">CBF</b>':'')");
after(f,'<dl class="stats" id="stats"></dl>','\n<p class="note" id="lnote" style="white-space:pre-wrap" hidden></p>');
after(f,"d=dOf(l,src),none=!b.nan&&!b.alts.length;","\n$('lnote').hidden=!(d&&d.notes);$('lnote').textContent=d&&d.notes?'Notes: '+d.notes:'';");
after(f,"cancelAnimationFrame(raf);showScore(true);","$('lnote').hidden=true;");
swap(f,"' vote'+(tot>1?'s':'')","' weighted vote'+(tot>1?'s':'')");
before(f,'<p class="note err" id="rerr" hidden></p>','<div class="f"><label for="rimgs">Screenshots (up to 5, JPEG or PNG, 5 MB each)</label><input id="rimgs" type="file" accept="image/jpeg,image/png" multiple></div>\n');
before(f,"var res=await sb.from('reports').insert({",`var files=[].slice.call($('rimgs').files),imgs=[],exts=[];
if(files.length>5)throw new Error('Choose 5 images at most.');
for(const file of files){const h=Array.from(new Uint8Array(await file.slice(0,8).arrayBuffer())).join(',');
const x=h.startsWith('255,216,255')?'jpg':h==='137,80,78,71,13,10,26,10'?'png':null;
if(!x||file.size>5242880)throw new Error(file.name+' is not a JPEG or PNG under 5 MB.');exts.push(x)}
const me=(await sb.auth.getSession()).data.session.user.id;
for(let i=0;i<files.length;i++){const path=me+'/'+crypto.randomUUID()+'.'+exts[i];
const u=await sb.storage.from('report-images').upload(path,files[i],{contentType:exts[i]==='png'?'image/png':'image/jpeg'});
if(u.error)throw u.error;imgs.push(path)}
`);
swap(f,"details:det||null});","details:det||null,images:imgs});");
f='admin.html';
before(f,`if(!o.nofw)h+='<div class="f"><div class="lbl">FRAME WINDOWS</div>`,`if(!o.fixed)h+='<div class="f"><label><input type="checkbox" id="cbf" style="width:auto;min-height:0"'+(o.cbf?' checked':'')+'> CBF was on</label></div><div class="f"><label for="cnotes">Level notes</label><textarea id="cnotes" maxlength="1000">'+E(o.notes||'')+'</textarea></div>';\n`);
after(f,"star:editing.precision_star,rel:editing.reliability",",cbf:editing.cbf,notes:editing.notes");
after(f,"windows:ws,colour:C.colGet(document.querySelector('.col.dc'))",",cbf:$('cbf').checked,notes:$('cnotes').value.trim()||null");
after(f,"windows:prev.windows,colour:prev.colour",",cbf:prev.cbf,notes:prev.notes");
before(f,"function bindCtl(){",`function fwPresets(){var n={};allRows().forEach(function(r){if(!C.hasFW(r))return;var k=JSON.stringify(C.fwSort(r.windows).map(function(w){return {a:w.a,b:w.b,p:w.p}}));n[k]=(n[k]||0)+1});
var top=Object.keys(n).sort(function(a,b){return n[b]-n[a]}).slice(0,6);if(!top.length)return;
var s=document.createElement('select');s.innerHTML='<option value="">Table preset (most used)</option>'+top.map(function(k,i){return '<option value="'+i+'">'+E(JSON.parse(k).map(C.fwLabel).join(' · '))+' ('+n[k]+')</option>'}).join('');
s.onchange=function(){if(s.value==='')return;$('fw').innerHTML='';JSON.parse(top[s.value]).forEach(function(w){w.n='';addFW(w)});fwEnsure()};$('fw').before(s)}
`);
swap(f,"fwEnsure()}\nif(document.querySelector('.col.dc'))","fwEnsure();fwPresets()}\nif(document.querySelector('.col.dc'))");
swap(f,".eq('status','pending').order('created_at')",".eq('status','pending').order('vip',{ascending:false}).order('created_at')");
swap(f,".eq('status','open').order('created_at')",".eq('status','open').order('vip',{ascending:false}).order('created_at')");
swap(f,`">'+E(who(s))+'</span>';`,`">'+(s.vip?'★ ':'')+E(who(s))+'</span>';`);
after(f,"+creatorNote(s.counter_by)","+(s.cbf?'<p class=\"note\"><b>CBF on</b></p>':'')");
before(f,"if(made&&sugWin(sg).length&&","if(made&&sg.cbf){await sb.from('counters').update({cbf:true}).eq('id',made.id);made.cbf=true}\n");
after(f,`:'<p class="note">No details given.</p>')`,`+'<div class="row" id="rimg"></div>'`);
after(f,"var r=curR;if(!r)return;",`\nif(r.images&&r.images.length)sb.storage.from('report-images').createSignedUrls(r.images,3600).then(function(x){if(curR===r&&$('rimg'))$('rimg').innerHTML=(x.data||[]).map(function(i){return '<a href="'+E(i.signedUrl)+'" target="_blank" rel="noopener"><img src="'+E(i.signedUrl)+'" alt="Report screenshot" style="max-width:180px"></a>'}).join('')});`);
for(const k in out)fs.writeFileSync(k,out[k]);
console.log('Patched: '+Object.keys(out).join(', '));