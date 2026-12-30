// run once from the repo root: node patch5.js
const fs = require('fs');
let t = fs.readFileSync('games.html', 'utf8').replace(/\r\n/g, '\n');
function swap(find, repl) {
  const p = t.split(find);
  if (p.length !== 2) throw new Error('games.html: expected one match for ' + find);
  t = p.join(repl);
}
swap('/* ---------- scoring ---------- */', `/* ---------- account sync ---------- */
async function me(){var u=((await sb.auth.getSession()).data.session||{}).user;return u&&!u.is_anonymous?u:null}
async function saveGuesses(date,list){
if(!list.length||!await me())return;
var r=await sb.from('gtw_guesses').upsert(list,{onConflict:'user_id,play_date,round',ignoreDuplicates:true});
if(r.error)toast('Could not sync your score: '+r.error.message,true)}
async function syncGuesses(){
var local=lsGet(),date=DATE;
if(!await me())return local;
var r=await sb.from('gtw_guesses').select('round,guess').eq('play_date',date);
if(r.error)return local;
var db={};r.data.forEach(function(x){db[x.round]=+x.guess});
var out=[],add=[];
for(var i=0;i<N;i++){var v=db[i]!=null?db[i]:local[i];if(v==null)break;out.push(v);if(db[i]==null)add.push({play_date:date,round:i,guess:v})}
await saveGuesses(date,add);
return out}
/* ---------- scoring ---------- */`);
swap('G=lsGet();RV=[];', 'G=await syncGuesses();lsSet();RV=[];');
swap('RV[i]=out[0];FRESH=true', 'RV[i]=out[0];FRESH=true;saveGuesses(DATE,[{play_date:DATE,round:i,guess:G[i]}])');
// replaying can't change a saved score, so the clear button goes
swap('<button class="btn" type="button" id="rpl">Clear my answers</button>', '');
swap("$('rpl').onclick=function(){if(!confirm('Clear your answers for this puzzle and play it again?'))return;G=[];RV=[];lsSet();cur=0;shown=-1;draw()}}", '}');
swap('Your guesses stay on this device.', 'Sign in with Discord to keep your stats on every device.');
fs.writeFileSync('games.html', t);
console.log('Patched games.html');