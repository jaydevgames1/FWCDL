// run once from the repo root: node patch2.js
const fs=require('fs');let t=fs.readFileSync('config.js','utf8').replace(/\r\n/g,'\n');
function sub(a,b){const p=t.split(a);if(p.length!==2||t.includes(b))throw new Error('config.js not changed: check '+a);t=p[0]+b+p[1]}
sub("    C.mountTip();\n","    C.mountTip();\n    var fx = document.createElement('script'); fx.src = '/fx.js'; fx.defer = true; document.head.appendChild(fx);\n");
sub("['credits', 'Credits', '/credits'],","['contributors', 'Contributors', '/contributors'],\n    ['credits', 'Credits', '/credits'],");
fs.writeFileSync('config.js',t);console.log('Patched config.js');