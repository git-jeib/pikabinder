const fs=require('fs');const p=x=>{const o=[];let c='',q=0;for(const h of x){if(h=='"')q=!q;else if(h==','&&!q){o.push(c);c=''}else c+=h}o.push(c);return o};
const R=fs.readFileSync('C:/Pikachu/cards.csv','utf8').trimEnd().split('\r\n').slice(1).map(p),O=JSON.parse(fs.readFileSync('order-one.json','utf8')).res;const out=[];const L=l=>/Chinese/.test(l)?'Chinese':l;
const add=(b,i,j)=>{const [l,n,s,c,v,u,x,h]=R[i];const o={b,l:L(l),n,s,c:c=='none'?'':c,v};if(u)o.u=u;if(h&&!/^proxy/.test(h))o.h=1;if(/^proxy/.test(h))o.p=h.replace(/^proxy \(|\)$/g,'');if(j)o.j=1;if(x)o.x=/^1st/.test(x)?2:1;out.push(o)};
for(const b of ['Binder']){O[b].g.flat().forEach(i=>add(b,i));O[b].j.forEach(i=>add(b,i,1))}
if(new Set(out.map(o=>JSON.stringify(o))).size!=1003||out.length!=1003)throw 'count '+out.length;
const m=(n,v)=>out.push({b:'Miscellaneous',l:'Japanese',n,s:'Japanese card game',c:'',v,h:1});
m('Pikachu','ピ~カ~');m('Pikachu','"5" card');m('Pikachu','Rule card');for(let k=1;k<5;k++)m('Pikachu','Rank '+k+'位');m('Raichu','Raichu card');
for(const [s,c,v] of [['Evolutions','35/','Standard'],['Evolving Skies','049/','Standard'],['Ascended Heroes','055/','Standard'],['Ascended Heroes','055/','Friend Ball Holo']]){const r=out.find(o=>o.l=='English'&&o.b=='Binder'&&o.s==s&&o.c.startsWith(c)&&o.v==v);if(!r)throw s+v;out.push({...r,b:'Dupes'})}
// release date and artist, from the same list that sorts the cards. Dates that are only a guess are left out; the 1st of a month (or January 1st) means only the month (or year) is known
const D=JSON.parse(fs.readFileSync('order-one.json','utf8')).D,key=o=>[o.lang,o.set,o.num,o.ver].join('|'),by=new Map(D.map(o=>[key(o),o])),pic=new Map(D.filter(o=>o.url).map(o=>[o.url,o]));
R.forEach((r,i)=>{const d=by.get([r[0],r[1+1],r[3],r[4]].join('|'))||pic.get(r[5]);if(d)R[i].d=d});
for(const o of out){const r=R.find(r=>L(r[0])==o.l&&r[2]==o.s&&(r[3]=='none'?'':r[3])==o.c&&r[4]==o.v&&r[1]==o.n),d=r&&r.d;if(!d)continue;if(d.exact)o.r=d.date.replace(/-01-01$/,'').replace(/-01$/,'');if(d.artist)o.a=d.artist}
const L2=require('./label.cjs');out.forEach(o=>{const [h,n]=L2.badges(o.v);if(h)o.f=h;if(/1st Edition/.test(o.v)&&!/no 1st Edition/.test(o.v))o.e=1;const t=L2.set(o.s);if(t!=o.s)o.t=t;if(o.s!='Japanese card game')o.k=L2.code(o)});
// q: the normal one of a card that was also made as 1st Edition, so it's Unlimited
const same=o=>[o.l,o.n,o.s,o.c].join('|'),first=new Set(out.filter(o=>o.e).map(same));for(const o of out)if(!o.e&&!o.j&&first.has(same(o))&&/^(Standard|Holo|Unlimited.*)$|\(Standard\)$/.test(o.v))o.q=1
// the ones I have in another language, shown as that card: [short text, set, year if it's sure, its own picture if I found one]. Their place on the list stays, it is their name in the online list
const MINE={
'Chinese 001/028':['S8aF 001/028','25th Anniversary Collection','2021','https://assets.tcgdex.net/zh-tw/S/S8a/001/high.webp'],
'Chinese 045/103':['M6aF 045/103','30th Celebration','2026','https://cdn.shopify.com/s/files/1/0719/8434/9485/files/tw00019957.png?v=1797513729&width=733'],
'Chinese VMAX 020/024':['CSDC 020/024','CSDC',''],
'Chinese 001/SV-P':['001/SV-P','SV-P Promo','2022'],
'Korean 024/098':['S12 024/098','Paradigm Trigger','']};
for(const o of out){const m=MINE[o.p];if(m){o.i=[m[1],m[2]];o.k=m[0];if(m[3])o.u=m[3]}else if(o.p)throw 'no own version: '+o.p}
fs.writeFileSync('src/data.json','[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n');console.log('ok',out.length,'have',out.filter(o=>o.h&&/Binder/.test(o.b)).length,'proxy',out.filter(o=>o.p).length)
