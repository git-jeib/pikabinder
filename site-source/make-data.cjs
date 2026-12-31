const fs=require('fs');const p=x=>{const o=[];let c='',q=0;for(const h of x){if(h=='"')q=!q;else if(h==','&&!q){o.push(c);c=''}else c+=h}o.push(c);return o};
const R=fs.readFileSync('C:/Pikachu/cards.csv','utf8').trimEnd().split('\r\n').slice(1).map(p),O=JSON.parse(fs.readFileSync('order-one.json','utf8')).res;const out=[];const L=l=>/Chinese/.test(l)?'Chinese':l;
const add=(b,i,j)=>{const [l,n,s,c,v,u,x,h]=R[i];const o={b,l:L(l),n,s,c:c=='none'?'':c,v};if(u)o.u=u;if(h&&!/^proxy/.test(h))o.h=1;if(/^proxy/.test(h))o.p=h.replace(/^proxy \(|\)$/g,'');if(j)o.j=1;if(x)o.x=/^1st/.test(x)?2:1;out.push(o)};
for(const b of ['Binder']){O[b].g.flat().forEach(i=>add(b,i));O[b].j.forEach(i=>add(b,i,1))}
if(new Set(out.map(o=>JSON.stringify(o))).size!=1003||out.length!=1003)throw 'count '+out.length;
// the non-TCG ones: u is the picture, w the picture of its back (their backs are not the Pokémon TCG one)
// #cut: how much of the picture isn't the card (left, top, right, bottom) and how round its corners are, see src/cut.ts
const CUT={'slAAAeSwGzlrMu2M': '22,22,24,23,41', 'sHEAAeSwCvVq7UI-': '52,47,42,52,60', 'oloAAeSwX8xrMu2M': '22,23,22,23,41', 'eeYAAeSwF-xo2Xdw': '67,69,57,61,82', 'mV0AAeSwCYho2Xe9': '57,61,74,54,82', 'nmIAAeSw6l5o2XfZ': '51,61,55,60,82', 'pnsAAeSwEZho2XfL': '57,61,53,61,82', 'crYAAeSwDqFo2Xdq': '148,121,127,130,36', 'ml4AAeSwTAdq2~Pc': '68,69,106,69,92', 'mf8AAeSwyhVq2~Pd': '68,71,69,69,92', '2YkAAeSwB-dqT4N1': '54,53,55,54,74', '1-UAAeSw-jdqT4N1': '55,56,55,56,74'};
const eb=g=>'https://i.ebayimg.com/images/g/'+g+'/s-l1600.webp#cut='+CUT[g],m=(l,s,n,v,u,w)=>out.push({b:'Miscellaneous',l,n,s,c:'',v,h:1,...(u&&{u:eb(u)}),...(w&&{w:eb(w)})});
const TA=(v,u,w)=>m('Japanese','Pokémon Taruka','Pikachu',v,u,w),MAID='oloAAeSwX8xrMu2M',MEDAL='crYAAeSwDqFo2Xdq';
m('Japanese','Pokémon Old Maid','Pikachu','ピ~カ~','slAAAeSwGzlrMu2M',MAID);m('Japanese','Pokémon Old Maid','Raichu','ライラ~イ','sHEAAeSwCvVq7UI-',MAID);
TA('1st place','eeYAAeSwF-xo2Xdw',MEDAL);TA('2nd place','mV0AAeSwCYho2Xe9',MEDAL);TA('3rd place','nmIAAeSw6l5o2XfZ',MEDAL);TA('4th place','pnsAAeSwEZho2XfL',MEDAL);TA('Upside down','ml4AAeSwTAdq2~Pc','mf8AAeSwyhVq2~Pd');
m('Korean','Pokémon 99','Pikachu','"5" card','2YkAAeSwB-dqT4N1','1-UAAeSw-jdqT4N1');
for(const [s,c,v] of [['Evolutions','35/','Standard'],['Ascended Heroes','055/','Standard'],['Ascended Heroes','055/','Friend Ball Holo']]){const r=out.find(o=>o.l=='English'&&o.b=='Binder'&&o.s==s&&o.c.startsWith(c)&&o.v==v);if(!r)throw s+v;out.push({...r,b:'Dupes'})}
// release date and artist, from the same list that sorts the cards. Dates that are only a guess are left out; the 1st of a month (or January 1st) means only the month (or year) is known
const D=JSON.parse(fs.readFileSync('order-one.json','utf8')).D,key=o=>[o.lang,o.set,o.num,o.ver].join('|'),by=new Map(D.map(o=>[key(o),o])),pic=new Map(D.filter(o=>o.url).map(o=>[o.url,o]));
R.forEach((r,i)=>{const d=by.get([r[0],r[1+1],r[3],r[4]].join('|'))||pic.get(r[5]);if(d)R[i].d=d});
for(const o of out){const r=R.find(r=>L(r[0])==o.l&&r[2]==o.s&&(r[3]=='none'?'':r[3])==o.c&&r[4]==o.v&&r[1]==o.n),d=r&&r.d;if(!d)continue;if(d.exact)o.r=d.date.replace(/-01-01$/,'').replace(/-01$/,'');if(d.artist)o.a=d.artist}
// the real holo of a card: g = [the picture that marks where it shines, which kind of shine]. From the card data of Pokémon TCG Live, on malie.io
const shine=(set,file,kind)=>['https://cdn.malie.io/file/malie-io/tcgl/cards/png/en/'+set+'/'+set+'_en_'+file+'.foil.png',kind];
// Sword & Shield and McDonald's aren't in that data: those get soft colors only, their pictures show the texture already. McDonald's blocks and pillars of light are drawn
const KINDS={'English|Sword & Shield Promos|SWSH061':'plain','English|Sword & Shield Promos|SWSH285':'plain','Japanese|VMAX Climax|045/184':'plain','English|Vivid Voltage|044/185':'ridges',
'English|Celebrations|005/025':'plain','English|Celebrations|006/025':'plain','English|Celebrations|007/025':'ridges','English|Celebrations|008/025':'plain','English|Pokémon GO|028/078':'stripes',
'English|Scarlet & Violet Promos|SVP027':'pillar','Japanese|MEGA Dream ex|044/193':'pillar',"English|McDonald's Collection 2023|006/015":'confetti',"English|McDonald's Collection 2024|002/015":'confetti'};
// sets of that data with cards that had no holo yet: sun pillars on the ex and art cards, a flat mirror on the reverse ones
const TCGL={'Paldea Evolved':'sv2','Paldean Fates':'sv4-5','151':'sv3-5','Temporal Forces':'sv5','Scarlet & Violet Promos':'svbsp','Surging Sparks':'sv8','Prismatic Evolutions':'sv8-5','Ascended Heroes':'me2-5'};
out.forEach(o=>{
if(o.v=='Holo'&&KINDS[[o.l,o.s,o.c].join('|')])o.g=['',KINDS[[o.l,o.s,o.c].join('|')]];
// the Japanese 30th cards have the same art as the English ones, 6 numbers later
if(o.s=='30th Celebration'&&o.v=='Holo'&&(o.l=='English'||o.l=='Japanese')){const n=+o.c.split('/')[0],e=o.l=='English'?n:n>=126?n+23:n+6;
if(e>=23&&e<=52)o.g=shine('me5-5',String(e).padStart(3,'0')+'_std',o.l=='English'?'bursts':'fireworks');else if([53,54,149,150].includes(e))o.g=shine('me5-5',String(e).padStart(3,'0')+'_std','pillar')}
if(o.l!='English')return;
{const a={'Pokémon GO':'go',"McDonald's Collection 2023":'mcd23',"McDonald's Collection 2024":'mcd24'}[o.s];if(a&&o.g)o.g[0]='art:'+a} // only the art shines, behind Pikachu
if(o.s=='30th Celebration: Classic Collection')o.g=[o.c=='1/30'?'art:classic':'','dust']; // sparkle dust all over the card
if(!o.g&&TCGL[o.s]&&/Holo/.test(o.v)){const n=o.c.replace(/\D*(\d+).*/,'$1').padStart(3,'0'),back=/Reverse|Cosmos/.test(o.v);o.g=shine(TCGL[o.s],n+(back?'_ph':'_std'),/Cosmos/.test(o.v)?'cosmos':back?'mirror':'pillar')}
if(o.s=='Prismatic Evolutions'&&o.c=='028/131'&&o.g)o.g[1]='stars'; // stars in three shapes
if(o.s=='Evolving Skies'&&o.c=='049/203'&&o.v=='Reverse Holo')o.g=['art:reverse','plain']; // its picture has the lightning tiles in it already
if(o.s=='Paldea Evolved'&&o.c=='062/193'&&o.v=='Reverse Holo')o.g=shine('sv2','062_ph','mirror');
if(o.s=='Ascended Heroes'&&o.c=='055/217'&&o.v=='Friend Ball Holo')o.g=shine('me2-5','055_ph','friend')});
for(const o of out)if(o.s=='Gem Pack Vol. 5'&&o.c=='01 04/07')o.g=['art:reverse','gems'];
const L2=require('./label.cjs');out.forEach(o=>{const [h,n]=L2.badges(o.v);if(h)o.f=h;if(/1st Edition/.test(o.v)&&!/no 1st Edition/.test(o.v))o.e=1;const t=L2.set(o.s);if(t!=o.s)o.t=t;if(o.b!='Miscellaneous')o.k=L2.code(o)});
// q: the normal one of a card that was also made as 1st Edition, so it's Unlimited
for(const o of out)if(o.v=='Holiday Calendar 2023'&&o.s=='Silver Tempest'){o.f='Holo';o.g=['art:calendar','cosmos']} // a cosmos holo with a snowflake stamp
const same=o=>[o.l,o.n,o.s,o.c].join('|'),first=new Set(out.filter(o=>o.e).map(same));for(const o of out)if(!o.e&&!o.j&&first.has(same(o))&&/^(Standard|Holo|Unlimited.*)$|\(Standard\)$/.test(o.v))o.q=1
// the ones I have in another language, shown as that card: [short text, set, year if it's sure, its own picture if I found one, its version]. Their place on the list stays, it is their name in the online list
const MINE={
'Chinese 001/028':['S8aF 001/028','25th Anniversary Collection','2021','https://assets.tcgdex.net/zh-tw/S/S8a/001/high.webp'],
'Chinese 045/103':['M6aF 045/103','30th Celebration','2026','https://cdn.shopify.com/s/files/1/0719/8434/9485/files/tw00019957.png?v=1797513729&width=733'],
'Chinese VMAX 020/024':['CSDC 020/024','CSDC','','https://tcg.mik.moe/static/img/CSDC/020.png'],
'Chinese 001/SV-P':['001/SV-P','SV-P Promo','2022','https://pokumon.com/wp-content/uploads/2026/03/CN_001SV-P.png','Scarlet & Violet logo stamp'],
'Korean 024/098':['S12 024/098','Paradigm Trigger','','https://i.ebayimg.com/images/g/aUkAAeSwIgFrBhJ3/s-l1600.webp#cut=38,36,35,39,34']};
// the English 25th one is on its way, so the Chinese one gets a place of its own right after it
{const i=out.findIndex(o=>o.p=='Chinese 001/028'),o=out[i],[k,set,year,u]=MINE[o.p];
out.splice(i+1,0,{...o,l:'Chinese',s:set,c:'001/028',u,h:1,r:year,k,p:undefined});delete o.p;delete MINE['Chinese 001/028']}
// the 25th full art shows the Base Set Pikachu again, so it goes with those: after their last one, before Jungle
{const full=o=>o.b=='Binder'&&o.n=='Pikachu'&&(o.s=='Celebrations'&&o.c=='005/025'||o.s=='25th Anniversary Collection'&&o.c=='001/028'),four=out.filter(full);if(four.length!=4)throw '25th '+four.length
for(const o of four)out.splice(out.indexOf(o),1);out.splice(out.findIndex(o=>o.s=='Pokémon Jungle'),0,...four)}
for(const o of out){const m=MINE[o.p];if(m){o.i=[m[1],m[2]];o.k=m[0];if(m[3])o.u=m[3];if(m[4])o.i.push(m[4])}else if(o.p)throw 'no own version: '+o.p}
fs.writeFileSync('src/data.json','[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n');console.log('ok',out.length,'have',out.filter(o=>o.h&&/Binder/.test(o.b)).length,'proxy',out.filter(o=>o.p).length)
