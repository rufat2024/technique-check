/* NookFit: «Круговая». Комплекс с пометкой c.circ идёт по кругу: по одному подходу каждого упражнения подряд,
   отдых (c.circR секунд, по умолчанию 90) только после круга. Кардио в круг не входит и остаётся на своём месте.
   В тренировке S.active.circ={r}; суперсеты внутри круговой не действуют. Выключатель: S.settings.circ (нет ключа = включено). */
const CIRC_R=[45,60,90,120,180];
const circOn=()=>S.settings.circ!==false;
const circEx=a=>a.ex.filter(e=>e.kind!=='cardio');
/* круг сейчас и сколько их всего */
function circLap(a){const L=circEx(a),left=L.filter(e=>e.sets.some(s=>!s.done));const all=Math.max(0,...L.map(e=>e.sets.length));
 return{n:left.length?Math.min(...left.map(e=>e.sets.filter(s=>s.done).length))+1:all,all,ex:L.length}}

/* ----- комплекс: переключатель и отдых после круга ----- */
{const f=window.renderCxe;window.renderCxe=function(){const r=f.apply(this,arguments);try{const c=cxEdit,nm=$('cxeName');if(!c||!nm||!circOn())return r;
  const can=c.items.filter(i=>kindOf(EX(i.ex))!=='cardio').length>=2;if(!can&&!c.circ)return r;const R=c.circR||90;
  nm.insertAdjacentHTML('afterend',`<div class="card" id="cxCirc" style="padding:10px 14px"><div class="srow" style="border:0;padding:0"><div class="sp"><b>Круговая</b><div class="mut xs">упражнения по кругу, отдых после круга</div></div><button class="tg ${c.circ?'on':''}" data-circ="tg" aria-label="круговая тренировка"></button></div>
  ${c.circ?`<div class="mut xs" style="margin-top:8px">Отдых после круга</div><div class="seg" style="margin-top:4px">${CIRC_R.map(v=>`<button class="${R===v?'on':''}" data-circ="${v}">${v<60?v+' с':v%60?fmt(v):v/60+' мин'}</button>`).join('')}</div>`:''}</div>`);
  /* в круговой связки суперсета не действуют: не показываем их */
  if(c.circ)document.querySelectorAll('#cxe .sslk').forEach(b=>b.remove())}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#cxe [data-circ]');if(!b||typeof cxEdit==='undefined'||!cxEdit)return;const c=cxEdit,k=b.dataset.circ;
 if(k==='tg'){if(c.circ){delete c.circ}else{c.circ=1;c.circR=c.circR||90;if(!circOn.told){circOn.told=1;toast('Круговая: по подходу каждого упражнения подряд, отдых после круга')}}}else c.circR=+k;
 if(c.gen){delete c.gen;c.user=true}save();renderCxe()});
{const f=window.cxView;window.cxView=function(id){const r=f.apply(this,arguments);try{const c=S.cx.find(x=>x.id===id);if(c&&c.circ&&circOn()){const h=document.querySelector('#sheetIn h2');if(h)h.insertAdjacentHTML('beforeend',' <span class="pill acc ssp" id="cvCirc">круговая</span>');
  document.querySelectorAll('#sheetIn #cvList .ssp').forEach(x=>x.remove())}}catch(e){}return r}}

/* ----- тренировка ----- */
{const f=window.startItems;window.startItems=async function(title,items,cxId){const t0=Date.now();const r=await f.apply(this,arguments);try{const a=S.active,c=cxId&&S.cx.find(x=>x.id===cxId);
  if(a&&a.start>=t0&&c&&c.circ&&circOn()&&circEx(a).length>=2){a.circ={r:c.circR||90};a.ex.forEach(e=>{delete e.ss});save();if($('wo')&&$('wo').classList.contains('on'))renderWo()}}catch(e){}return r}}
/* следующий подход: упражнение круга, у которого сделано меньше подходов; кардио до круга идёт первым, после круга последним */
{const f=nextSet;nextSet=function(){const nx=f.apply(this,arguments),a=S.active;if(!nx||!a||!a.circ||a.ex[nx[0]].kind==='cardio')return nx;let best=null,bd=1e9;
  a.ex.forEach((e,i)=>{if(e.kind==='cardio')return;const j=e.sets.findIndex(s=>!s.done);if(j<0)return;const d=e.sets.filter(s=>s.done).length;if(d<bd){bd=d;best=[i,j]}});return best||nx}}
/* внутри круга отдыха нет, после круга отдых круга */
{const f=doneSet;doneSet=function(){const a=S.active,E=a&&a.circ&&typeof ed==='object'&&ed&&a.ex[ed.i],i=E?ed.i:-1;let on=false,mid=false,r0=0;
  if(E&&E.kind!=='cardio'&&ed.reps>0&&E.sets[ed.j]&&!E.sets[ed.j].done){const cnt=E.sets.filter(s=>s.done).length+1;on=true;
   mid=a.ex.some((x,k)=>k!==i&&x.kind!=='cardio'&&x.sets.some(s=>!s.done)&&x.sets.filter(s=>s.done).length<cnt);r0=E.rest;E.rest=mid?0:a.circ.r}
  let r;try{r=f.apply(this,arguments)}finally{if(on)E.rest=r0}
  if(on&&S.active===a){if(a.cur===i)a.cur=null;save();if(mid){const nx=nextSet();if(nx)toast('🔁 Дальше: '+EX(a.ex[nx[0]].id).n)}if(!(typeof SR==='object'&&SR))renderWo()}return r}}
{const f=window.woHero;if(typeof f==='function')window.woHero=function(a,nx){const h=f.apply(this,arguments);try{if(!a.circ||!nx||typeof SR==='object'&&SR)return h;const L=circLap(a);
  return h.replace('<div class="wotb">',`<div class="tip" id="woCirc">🔁 <b>Круг ${L.n} из ${L.all}</b> · ${L.ex} упр. подряд, отдых ${a.circ.r} с после круга</div><div class="wotb">`)}catch(x){return h}}}

/* ----- настройки ----- */
{const f=window.renderSet;if(typeof f==='function')window.renderSet=function(){const r=f.apply(this,arguments);try{const at=$('stRestLog');if(at&&!$('stCirc'))at.insertAdjacentHTML('afterend',`<div class="srow" id="stCirc"><span class="sgi" style="width:32px;height:32px;border-radius:10px;font-size:16px;flex:none;margin-right:2px;--c:#19b5a5">🔁</span><div class="sp">Круговая<div class="mut xs">переключатель в комплексе: упражнения по кругу, отдых после круга</div></div><button class="tg ${circOn()?'on':''}" data-xtg="circ" aria-label="переключить"></button></div>`)}catch(e){}return r}}
/* общий обработчик для выключателей, которые по умолчанию включены (data-xtg="ключ настройки") */
if(!window.XTG_BOUND){window.XTG_BOUND=1;document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#stg [data-xtg]');if(!b)return;e.stopPropagation();const k=b.dataset.xtg;S.settings[k]=S.settings[k]===false;save();renderSet();try{render()}catch(x){}})}
/* справка */
try{HELP.find(x=>x.k==='home').h.push('Круговая: открой комплекс и включи «Круговая». Упражнения пойдут по кругу, отдых будет только после круга.')}catch(e){}
