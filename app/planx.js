/* NookFit 5.64: план — акцент на выбранные мышцы (по фигуре), счётчик упражнений под инвентарь, несколько планов.
   Планы лежат в S.settings.plans (уходят в облако вместе с настройками), акцент — в S.profile.fm. */
const PX_LOW=['quads','hams','glutes','calves'],PX_CORE=['abs','obliques','lowback'];
const PX_FIT={push:['chest','shoulders','triceps','abs','obliques'],pull:['lats','biceps','traps','forearms','lowback'],legs:PX_LOW.concat('abs','obliques')};
const PX_MAX=3,PL_MAX=6;
function pxFits(tp,m){return tp==='full'?true:tp==='upper'?!PX_LOW.includes(m):tp==='lower'?PX_LOW.includes(m)||PX_CORE.includes(m):(PX_FIT[tp]||[]).includes(m)}
/* выбранные мышцы идут в тренировке первыми; в длинной тренировке главная из них получает второе упражнение */
function pxSlots(slots,tp,a,cnt){const f=(a.fm||[]).filter(m=>MUS[m]&&pxFits(tp,m)).slice(0,Math.max(1,Math.floor(cnt/2)));if(!f.length)return slots;
 const out=f.concat(slots.filter(m=>!f.includes(m)));if(cnt>=5)out.splice(Math.min(cnt-1,f.length+2),0,f[0]);return out}
function pxCount(lv){const L=allEx().filter(e=>e.t!=='cardio'&&e.m&&e.m.length),okL=L.filter(e=>{try{return planOk(e,lv)}catch(x){return false}});
 return{n:okL.length,all:L.length,none:Object.keys(MUS).filter(m=>!okL.some(e=>e.m[0]===m))}}
const pxNames=fm=>(fm||[]).filter(m=>MUS[m]).map(m=>MUS[m].n).join(', ');
function pxWiz(){const el=$('sheetIn'),a=PW;if(!el||!a)return;const x=el.querySelector('#pwX');if(x&&!el.querySelector('#pxF')){const fm=a.fm||[];
  x.insertAdjacentHTML('afterend',`<div id="pxF" class="row wrapf" style="gap:6px;margin-top:8px"><button class="chip ${fm.length?'on':''}" id="pxPick">💪 ${fm.length?esc(pxNames(fm)):'Свои мышцы'}</button>${fm.length?'<button class="chip" id="pxClr0" aria-label="убрать акцент на мышцы">×</button>':''}</div>`);
  el.querySelector('#pxPick').onclick=()=>pxPickSheet();const c=el.querySelector('#pxClr0');if(c)c.onclick=()=>{a.fm=[];planWizard()}}
 const iv=el.querySelector('#pwInv');if(iv&&!el.querySelector('#pwCnt')){const C=pxCount(a.lv||1);
  iv.insertAdjacentHTML('afterend',`<div class="sm" id="pwCnt" style="margin-top:6px"><b>${C.n} из ${C.all}</b> упражнений подходят под инвентарь и опыт${C.none.length?`<div class="xs" style="color:var(--warn);margin-top:2px">Нет упражнений на: ${esc(C.none.map(m=>MUS[m].n.toLowerCase()).join(', '))}</div>`:''}</div>`)}}
function pxPickSheet(){const a=PW;if(!a)return;const fm=a.fm||(a.fm=[]);
 const fig=bodySvg({}).replace(/data-m="(\w+)"([^>]*?)fill="[^"]*"/g,(s,m,r)=>`data-m="${m}"${r}fill="${fm.includes(m)?'#5b6cf0':'#b9bec8'}" style="cursor:pointer"`);
 sheet(`<h2>Акцент на мышцы</h2><div class="mut sm">Нажми на фигуру или на название, до трёх мышц. В плане они пойдут первыми и получат больше подходов.</div><div id="pxFig" style="margin-top:8px">${fig}</div>
 <div class="row wrapf" style="gap:6px;margin-top:10px" id="pxCh">${Object.keys(MUS).map(m=>`<button class="chip ${fm.includes(m)?'on':''}" data-m="${m}">${MUS[m].n}</button>`).join('')}</div>
 <button class="btn" id="pxOk" style="margin-top:14px">Готово</button>${fm.length?'<button class="btn sec" id="pxClr" style="margin-top:10px">Сбросить</button>':''}`,el=>{
  el.addEventListener('click',e=>{const t=e.target.closest('[data-m]');if(t){const m=t.dataset.m,i=fm.indexOf(m);if(i>=0)fm.splice(i,1);else{if(fm.length>=PX_MAX)return toast('Не больше трёх мышц');fm.push(m)}return pxPickSheet()}
   if(e.target.closest('#pxOk'))return planWizard();if(e.target.closest('#pxClr')){a.fm=[];pxPickSheet()}})})}
{const f=planDefaults;planDefaults=function(){const r=f.apply(this,arguments);r.fm=Array.isArray(S.profile.fm)?S.profile.fm.filter(m=>MUS[m]).slice(0,PX_MAX):[];return r}}
{const f=planWizard;planWizard=function(){const r=f.apply(this,arguments);try{pxWiz()}catch(e){}return r}}
{const f=planPreview;planPreview=function(){const r=f.apply(this,arguments);try{const el=$('sheetIn'),a=PW;if(el&&a&&a.fm&&a.fm.length&&!el.querySelector('#pxLine')){const h=el.querySelector('h2');if(h)h.insertAdjacentHTML('afterend',`<div class="pill acc" id="pxLine" style="margin-bottom:6px">💪 Акцент: ${esc(pxNames(a.fm))}</div>`)}}catch(e){}return r}}

/* ===== несколько планов ===== */
function plList(){const s=S.settings;if(!Array.isArray(s.plans))s.plans=[];return s.plans}
const plClean=c=>{const o=clone(c);delete o._s0;(o.items||[]).forEach(i=>delete i.sw);return o};
function plCur(){const week={};[0,1,2,3,4,5,6].forEach(d=>week[d]=S.week[d]&&S.cx.some(c=>c.id===S.week[d])?S.week[d]:null);
 const ids=[...new Set(Object.values(week).filter(Boolean))];return{week,cx:ids.map(id=>plClean(S.cx.find(c=>c.id===id)))}}
function plSig(p){return JSON.stringify([[0,1,2,3,4,5,6].map(d=>{const c=p.week[d]&&p.cx.find(x=>x.id===p.week[d]);return c?cxSig(c):null})])}
function plDays(p){return[0,1,2,3,4,5,6].filter(d=>p.week[d]).map(d=>DAYN[d]).join(', ')}
/* сохранить текущее расписание как план; такой же уже есть — второй не создаём */
function plSave(name,auto){const c=plCur();if(!c.cx.length)return null;const L=plList(),sig=plSig(c),same=L.find(p=>plSig(p)===sig);if(same){if(!auto&&name){same.name=name;delete same.auto;save()}return same}
 if(L.length>=PL_MAX){const i=L.findIndex(p=>p.auto);if(i<0||!auto&&L.filter(p=>!p.auto).length>=PL_MAX)return false;L.splice(i,1)}
 const p={id:uid(),name:String(name||'').trim().slice(0,40)||'План от '+dshort(today()),at:today(),week:c.week,cx:c.cx};if(auto)p.auto=1;L.push(p);save();return p}
function plUse(id){const p=plList().find(x=>x.id===id);if(!p)return false;plSave('План до '+dshort(today()),true);if(typeof cxKeepMine==='function')cxKeepMine();
 p.cx.forEach(c=>{if(!S.cx.some(x=>x.id===c.id))S.cx.push(plClean(c))});[0,1,2,3,4,5,6].forEach(d=>S.week[d]=p.week[d]&&S.cx.some(c=>c.id===p.week[d])?p.week[d]:null);
 S.planFrom=today();save();try{if(typeof setupRemind==='function')setupRemind()}catch(e){}return true}
function plDel(id){const L=plList(),i=L.findIndex(x=>x.id===id);if(i>=0){L.splice(i,1);save()}}
function plSheet(){const L=plList(),cur=plCur(),sig=cur.cx.length?plSig(cur):'',saved=L.some(p=>plSig(p)===sig);
 sheet(`<h2>📚 Мои планы</h2><div class="mut sm">Храни несколько планов и переключайся: например обычный и для отпуска. Комплексы и дни сохраняются вместе с планом.</div>
 <div class="card" style="margin-top:12px" id="plCur"><h3>Сейчас</h3>${cur.cx.length?`<div class="sm" style="margin-top:4px">${esc(plDays(cur))}</div><div class="mut xs">${esc(cur.cx.map(c=>c.name).join(' · '))}</div>
  ${saved?'<div class="mut xs" style="margin-top:8px">✓ Этот план уже сохранён</div>':`<input id="plName" maxlength="40" placeholder="Название плана" style="margin-top:10px"><button class="btn" id="plAdd" style="margin-top:8px">Сохранить текущий</button>`}`:'<div class="mut sm" style="margin-top:4px">Расписание пустое. Собери план на неделю, и его можно будет сохранить.</div>'}</div>
 ${L.slice().reverse().map(p=>{const on=plSig(p)===sig;return`<div class="card" style="margin-top:10px" data-pl="${p.id}"><div class="row" style="gap:8px"><b class="sp">${esc(p.name)}</b>${on?'<span class="pill acc">сейчас</span>':''}</div><div class="sm" style="margin-top:4px">${esc(plDays(p))}</div><div class="mut xs">${esc(p.cx.map(c=>c.name).join(' · '))} · от ${dshort(p.at)}${p.auto?' · сохранён сам':''}</div>
  <div class="row" style="gap:8px;margin-top:10px">${on?'':`<button class="btn s sp" data-plu="${p.id}">Включить</button>`}<button class="btn s sec" data-pld="${p.id}" aria-label="удалить план">🗑</button></div></div>`}).join('')}
 ${L.length?'':'<div class="mut xs" style="margin:10px 2px">Сохранённых планов пока нет. Когда соберёшь новый план, прежний сохранится здесь сам.</div>'}
 <button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`,el=>{
  el.addEventListener('click',async e=>{let b;if(e.target.closest('#plAdd')){const r=plSave(el.querySelector('#plName').value);if(r===false)return toast('Планов уже '+PL_MAX+'. Удали лишний');toast('План сохранён');return plSheet()}
   if((b=e.target.closest('[data-plu]'))){plUse(b.dataset.plu);closeSheet();try{cxTab='mine';render()}catch(x){}toast('План включён');return}
   if((b=e.target.closest('[data-pld]'))){const id=b.dataset.pld,p=plList().find(x=>x.id===id);if(p&&await ask('Удалить план «'+esc(p.name)+'»? Комплексы из списка не пропадут.','Удалить'))plDel(id);plSheet()}})})}
/* новый план из мастера заменяет прежние комплексы: прежний план сначала сам сохраняется в «Мои планы» */
{const f=planApply;planApply=function(a){try{plSave('План до '+dshort(today()),true)}catch(e){}if(a&&Array.isArray(a.fm))S.profile.fm=a.fm.slice(0,PX_MAX);return f.apply(this,arguments)}}
{const b=$('cxPlans');if(b)b.onclick=()=>plSheet()}
