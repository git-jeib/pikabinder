const {X,d,find}=require('./match.cjs');
// which finish of the card it is; undefined: we don't know it, so no price
const want=v=>/^(Standard|Normal|Unlimited Edition|Alolan Raichu Deck)$/.test(v)?{t:'normal',tcg:['unlimited','normal','holofoil']}:/^Holo$/.test(v)?{t:'holo',tcg:['holofoil','unlimited-holofoil','normal']}:/^Reverse Holo$/.test(v)?{t:'reverse',tcg:['reverse-holofoil']}:/^1st Edition( \(Holo\))?$/.test(v)?{t:'any',stamp:'1st-edition',tcg:['1st-edition','1st-edition-holofoil']}:/^(Friend|Pok[eé]|Master) ?Ball/.test(v)?{foil:v.toLowerCase().replace(/é/,'e').match(/^(\w+) ?ball/)[1]+'ball',tcg:['reverse-holofoil']}:/^Cosmos Holo$/.test(v)?{foil:'cosmos',tcg:['holofoil']}:/^Holiday Calendar 2023$/.test(v)?{t:'any',stamp:'snowflake',tcg:['holofoil']}:null;
const pick=c=>{const [l,x]=find(c);if(!x||c.j)return null;const w=want(c.v)||(c.p&&{t:'normal',tcg:['normal']});if(!w)return null;const V=(x.v||[]).filter(v=>v.size!=='jumbo');
const plain=v=>!(v.stamp||[]).length&&(!v.subtype||v.subtype==='unlimited');
let one=w.foil?V.filter(v=>v.foil===w.foil):w.stamp?V.filter(v=>(v.stamp||[]).includes(w.stamp)):V.filter(v=>v.type===w.t&&plain(v)&&(!v.foil||v.foil==='30th-anniversary'));
if(!one.length&&!w.foil&&!w.stamp&&w.t!=='reverse')one=V.length===1?V:V.filter(plain).length===1?V.filter(plain):[]; // only one version was made
one=one.sort((a,b)=>!!b.pricing?.tcgplayer-!!a.pricing?.tcgplayer)[0];
const base=one?.pricing?{p:one.pricing,at:`$.variants_detailed[*] ? (@.variantId == "${one.variantId}").pricing`}:!w.foil&&!w.stamp&&x.p&&(one||w.t==='reverse')?{p:x.p,at:'$.pricing'}:null;if(!base)return null;
const k=w.tcg.find(k=>base.p.tcgplayer?.[k]?.marketPrice),cm=base.p.cardmarket,h=w.t==='reverse'||(w.foil&&cm?.['trend-holo']>0)?'-holo':'';
// a Cardmarket number for a version that shares its product with other versions isn't sure enough
const shared=cm&&V.filter(v=>v!==one&&v.pricing?.cardmarket?.idProduct===cm.idProduct&&(v.stamp||[]).join()!==(one?.stamp||[]).join()).length;
const cmv=cm&&!shared&&[cm['trend'+h],cm['avg7'+h],cm['avg30'+h]].filter(n=>n>0).sort((a,b)=>a-b);
const eur=cmv?.length===3?cmv[1]:null;if(!k&&!eur)return null;
return {l,id:x.id,usd:k?base.p.tcgplayer[k].marketPrice:null,eur,tp:k?`${base.at}.tcgplayer."${k}".marketPrice`:null,cm:eur?`${base.at}.cardmarket`:null,holo:!!h}};
module.exports={pick,d};
if(require.main===module){const idOf=c=>[c.b,c.l,c.n,c.s,c.c,c.v].join('|');let n=0;const none={};for(const c of d){const p=pick(c);if(p)n++;else if(!(c.h||c.p)&&find(c)[1]&&!c.j)none[c.v]=(none[c.v]||0)+1;if(c.h||c.p)console.log(p?(p.usd!=null?'$'+p.usd:'€'+p.eur)+(p.usd!=null&&p.eur?' (€'+p.eur+')':''):'----',idOf(c),c.p||'',p?.id||'')}console.log('priced on the whole list',n,'of',d.length);console.log(none);
const s={};for(const c of d)if(!find(c)[1]&&['English','Japanese'].includes(c.l)&&c.b=='Binder')s[c.l+' '+c.s]=(s[c.l+' '+c.s]||0)+1;console.log(Object.entries(s).sort((a,b)=>b[1]-a[1]).slice(0,70).map(e=>e.join(' x')).join('; '))}
