const fs=require('fs');const p=x=>{const o=[];let c='',q=0;for(const h of x){if(h=='"')q=!q;else if(h==','&&!q){o.push(c);c=''}else c+=h}o.push(c);return o};
const R=fs.readFileSync('C:/Pikachu/cards.csv','utf8').trimEnd().split('\r\n').slice(1).map(p),O=JSON.parse(fs.readFileSync('order-one.json','utf8')).res;const out=[];const L=l=>/Chinese/.test(l)?'Chinese':l;
const add=(b,i,j)=>{const [l,n,s,c,v,u,x,h]=R[i];const o={b,l:L(l),n,s,c:c=='none'?'':c,v};if(u)o.u=u;if(h&&!/^proxy/.test(h))o.h=1;if(/^proxy/.test(h))o.p=h.replace(/^proxy \(|\)$/g,'');if(j)o.j=1;if(x)o.x=/^1st/.test(x)?2:1;out.push(o)};
for(const b of ['Binder']){O[b].g.flat().forEach(i=>add(b,i));O[b].j.forEach(i=>add(b,i,1))}
if(new Set(out.map(o=>JSON.stringify(o))).size!=1003||out.length!=1003)throw 'count '+out.length;
const m=(n,v)=>out.push({b:'Miscellaneous',l:'Japanese',n,s:'Japanese card game',c:'',v,h:1});
m('Pikachu','ピ~カ~');m('Pikachu','"5" card');m('Pikachu','Rule card');for(let k=1;k<5;k++)m('Pikachu','Rank '+k+'位');m('Raichu','Raichu card');
for(const [s,c,v] of [['Evolutions','35/','Standard'],['Evolving Skies','049/','Standard'],['Ascended Heroes','055/','Standard'],['Ascended Heroes','055/','Friend Ball Holo']]){const r=out.find(o=>o.l=='English'&&o.b=='Binder'&&o.s==s&&o.c.startsWith(c)&&o.v==v);if(!r)throw s+v;out.push({...r,b:'Dupes'})}
const L2=require('./label.cjs');out.forEach(o=>{const [h,n]=L2.badges(o.v);if(h)o.f=h;if(/1st Edition/.test(o.v)&&!/no 1st Edition/.test(o.v))o.e=1;const t=L2.set(o.s);if(t!=o.s)o.t=t;if(o.s!='Japanese card game')o.k=L2.code(o)});fs.writeFileSync('src/data.json','[\n'+out.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n');console.log('ok',out.length,'have',out.filter(o=>o.h&&/Binder/.test(o.b)).length,'proxy',out.filter(o=>o.p).length)
