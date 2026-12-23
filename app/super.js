/* NookFit 5.70: суперсет. В комплексе соседние упражнения связываются (item.ss — общий код связки, до трёх упражнений).
   В тренировке они идут по кругу: подход первого, сразу подход второго, отдых только после круга. */
const SS_MAX=3;
const ssOk=i=>!!i&&kindOf(EX(i.ex))!=='cardio';
/* связка — только соседние упражнения, от двух штук; остальное чистим (после перестановки, удаления, замены) */
function ssNorm(items){const used=new Set();let k=0;while(k<items.length){const g=items[k].ss;if(!g||!ssOk(items[k])){delete items[k].ss;k++;continue}
  let e=k;while(e+1<items.length&&items[e+1].ss===g&&ssOk(items[e+1])&&e-k+1<SS_MAX)e++;
  if(e===k)delete items[k].ss;else{const id=used.has(g)?uid():g;used.add(id);for(let j=k;j<=e;j++)items[j].ss=id}k=e+1}return items}
function ssLen(items,k){const g=items[k]&&items[k].ss;return g?items.filter(i=>i.ss===g).length:1}
/* связать упражнение k со следующим или разъединить их */
function ssLink(items,k){const a=items[k],b=items[k+1];if(!a||!b||!ssOk(a)||!ssOk(b))return false;
 if(a.ss&&a.ss===b.ss){const g=a.ss,n=uid();for(let j=k+1;j<items.length&&items[j].ss===g;j++)items[j].ss=n}
 else{if(ssLen(items,k)+ssLen(items,k+1)>SS_MAX)return false;const g=a.ss||uid(),old=b.ss;a.ss=g;if(old){for(let j=k+1;j<items.length&&items[j].ss===old;j++)items[j].ss=g}else b.ss=g}
 ssNorm(items);return true}
function ssNames(a,g){return a.ex.filter(e=>e.ss===g).map(e=>EX(e.id).n)}

/* ----- комплекс: связки между строками ----- */
{const f=window.renderCxe;window.renderCxe=function(){try{if(cxEdit&&cxEdit.items)ssNorm(cxEdit.items)}catch(e){}const r=f.apply(this,arguments);try{const c=cxEdit,rows=[...document.querySelectorAll('#cxe [data-it]')].map(x=>x.closest('.exr'));
  rows.forEach((row,k)=>{if(!row||k>=c.items.length-1||!ssOk(c.items[k])||!ssOk(c.items[k+1]))return;const on=c.items[k].ss&&c.items[k].ss===c.items[k+1].ss;
   row.insertAdjacentHTML('afterend',`<button class="sslk ${on?'on':''}" data-sslk="${k}" aria-label="${on?'разъединить суперсет':'связать в суперсет со следующим'}">${on?'🔗 Суперсет: подряд, без отдыха':'🔗'}</button>`)})}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sslk]');if(!b||typeof cxEdit==='undefined'||!cxEdit)return;const c=cxEdit,k=+b.dataset.sslk;
 if(!ssLink(c.items,k)){toast('В суперсете не больше трёх упражнений');return}if(c.gen){delete c.gen;c.user=true}save();renderCxe();
 if(c.items[k].ss&&!ssLink.told){ssLink.told=1;toast('Суперсет: эти упражнения пойдут подряд, отдых после круга')}});
{const f=window.cxView;window.cxView=function(id){const r=f.apply(this,arguments);try{const c=S.cx.find(x=>x.id===id);if(c)document.querySelectorAll('#sheetIn #cvList .exr').forEach((row,k)=>{const i=c.items[k];if(i&&i.ss&&ssLen(c.items,k)>1){const h=row.querySelector('h3');if(h)h.insertAdjacentHTML('beforeend',' <span class="pill acc ssp">суперсет</span>')}})}catch(e){}return r}}

/* ----- тренировка ----- */
{const f=window.startItems;window.startItems=async function(title,items,cxId){const t0=Date.now();const r=await f.apply(this,arguments);try{const a=S.active;if(a&&a.start>=t0&&Array.isArray(items)&&items.some(i=>i.ss)){let p=0;items.forEach(it=>{const k=a.ex.findIndex((e,q)=>q>=p&&e.id===it.ex);if(k<0)return;p=k+1;if(it.ss&&a.ex[k].kind!=='cardio')a.ex[k].ss=it.ss});
   /* одиночка без пары (остальных убрало «Мало времени») — обычное упражнение */a.ex.forEach(e=>{if(e.ss&&a.ex.filter(x=>x.ss===e.ss).length<2)delete e.ss});save();if($('wo')&&$('wo').classList.contains('on'))renderWo()}}catch(e){}return r}}
/* следующий подход: внутри связки берём упражнение, у которого сделано меньше подходов */
{const f=nextSet;nextSet=function(){const nx=f.apply(this,arguments),a=S.active;if(!nx||!a)return nx;const g=a.ex[nx[0]].ss;if(!g)return nx;let best=null,bd=1e9;
  a.ex.forEach((e,i)=>{if(e.ss!==g)return;const j=e.sets.findIndex(s=>!s.done);if(j<0)return;const d=e.sets.filter(s=>s.done).length;if(d<bd){bd=d;best=[i,j]}});return best||nx}}
/* внутри круга отдыха нет: он только после последнего упражнения связки */
{const f=doneSet;doneSet=function(){const a=S.active,E=a&&typeof ed==='object'&&ed&&a.ex[ed.i],i=E?ed.i:-1;let mid=false,r0=0;
  if(E&&E.ss&&ed.reps>0&&E.sets[ed.j]&&!E.sets[ed.j].done){const cnt=E.sets.filter(s=>s.done).length+1;mid=a.ex.some((x,k)=>k!==i&&x.ss===E.ss&&x.sets.some(s=>!s.done)&&x.sets.filter(s=>s.done).length<cnt);if(mid){r0=E.rest;E.rest=0}}
  let r;try{r=f.apply(this,arguments)}finally{if(mid)E.rest=r0}
  if(E&&E.ss&&S.active===a){if(a.cur===i)a.cur=null;save();if(mid){const nx=nextSet();if(nx)toast('🔗 Суперсет: сразу '+EX(a.ex[nx[0]].id).n)}if(!(typeof SR==='object'&&SR))renderWo()}return r}}
{const f=window.woHero;if(typeof f==='function')window.woHero=function(a,nx){const h=f.apply(this,arguments);try{if(typeof SR==='object'&&SR)return h;const di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1,e=a.ex[di];if(!e||!e.ss)return h;const N=ssNames(a,e.ss);if(N.length<2)return h;
  return h.replace('<div class="wotb">',`<div class="tip" id="woSS">🔗 <b>Суперсет</b>: ${esc(N.join(' + '))}. Без отдыха между ними, отдых после круга.</div><div class="wotb">`)}catch(x){return h}}}
