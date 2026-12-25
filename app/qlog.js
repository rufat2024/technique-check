/* NookFit 6.23: тренировка на будущую дату. Если в окне правки новой тренировки стоит будущий день, она ложится в S.dated
   ({id,date,title,cx,ex,mt}), видна на этом дне вкладки «Сегодня» (начать, изменить, убрать) и в окне «Комплекс». План недели не меняется,
   в историю попадает только после выполнения или когда её записали прошедшим днём.
   NookFit 6.18: плитка «Комплекс» в окне «+»: выбираешь свой комплекс, и открывается окно правки тренировки (editHist) с уже заполненными
   упражнениями, подходами и весами; день и время меняются там же. В историю попадает только по «Сохранить». Сам комплекс и план недели не меняются.
   NookFit 6.17: «Запись» за любой прошедший день (день выбирается в окне, кнопка на прошедшем дне вкладки «Сегодня»),
   «Записать и ещё» дописывает упражнения в ту же запись истории. План недели не меняется.
   NookFit 5.95 «Удобство записи» (Rufat выбрал карточкой 23.12: «Запись и Отдых»).
   1. «Запись»: плитка в окне «+». Упражнение, подходы, повторы, вес, и запись сразу уходит в историю без запуска тренировки
      (без таймеров и отдыха). В записи истории пометка log:1; в цель недели не идёт, в нагрузку мышц и рекорды идёт.
      Выключатель S.settings.qlog (нет ключа = включено).
   2. «Отдых»: сколько человек на самом деле отдыхал после подхода. В подходе истории поле rs (секунды), у упражнения rp (отдых по плану).
      Отсчёт идёт от отметки подхода до начала следующего: «Начать подход» (srGo), иначе кнопка окна отдыха, иначе отметка следующего
      подхода минус время самого подхода. Дольше 20 минут не пишем: это простой, а не отдых. Выключатель S.settings.restLog. */
function qlOn(){return S.settings.qlog!==false}
function rsOn(){return S.settings.restLog!==false}

/* ===== «Запись» ===== */
let QL=null,QLD='',QLR=null,QLT='',QLX={};/* QLT: время начала 'чч:мм' ('' = сейчас, для прошедшего дня полдень); QLX: необязательные данные тренировки из «Подробнее» */
const qlNow=()=>{const t=new Date();return String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0')};
/* время начала записи: не в будущем */
function qlTs(d){const past=d<today();if(/^\d\d:\d\d$/.test(QLT))return Math.min(+new Date(d+'T'+QLT),Date.now());return past?+new Date(d+'T12:00')+Date.now()%36e5:Date.now()}
/* длительность, калории, пульс и заметка из «Подробнее» ложатся на всю запись */
function qlXApply(rec){const X=QLX;if(X.dur>0)rec.dur=Math.round(X.dur*60);if(X.kcal>0){rec.kcal=Math.round(X.kcal);rec.kcalMan=1}else if(!rec.kcalMan)rec.kcal=kcalEst(rec)||undefined;if(X.ha>0)rec.hrAvg=Math.round(X.ha);if(X.hm>0)rec.hrMax=Math.round(X.hm);if(X.note)rec.note=X.note}/* QLD: день записи ('' = сегодня); QLR: запись истории, в которую «Записать и ещё» дописывает упражнения */
const qlDay=()=>/^\d{4}-\d\d-\d\d$/.test(QLD)&&QLD<today()?QLD:today();
const qlDayTxt=d=>d===today()?'сегодня':d===dAgo(1)?'вчера':dshort(d);
const qlSetTxt=e=>{const k=e.kind,s=e.sets[0]||{};return k==='cardio'?(s.reps||0)+' мин':e.sets.length+' × '+s.reps+(k==='time'?' с':'')+(s.w?' × '+num(Math.abs(s.w))+' кг':'')};
/* упражнение есть в справочнике (удалённое своё живёт только в истории, в «Запись» его не предлагаем) */
const qlLive=id=>allEx().some(e=>e.id===id);
function qlRecent(){const R=[];for(let i=S.hist.length-1;i>=0&&R.length<4;i--)(S.hist[i].ex||[]).forEach(e=>{if(R.length<4&&!R.includes(e.id)&&qlLive(e.id)&&kindOf(EX(e.id))!=='cardio')R.push(e.id)});return R}
function qlPick(id){const E=EX(id),k=kindOf(E),l=lastFor(id),it=newItem(id);
 QL={id,k,sets:k==='cardio'?1:(l&&l.sets.length)||it.sets,reps:(l&&l.sets[0]&&l.sets[0].reps)||it.reps,w:/* гравитрон: в поле помощь без знака */Math.abs((l&&l.sets[0]&&l.sets[0].w)||(isAsst(EX(id))&&!l?asstStart():0)),last:l}}
function qlLast(){for(let i=S.hist.length-1;i>=0;i--)if(S.hist[i].log&&S.hist[i].ex[0])return qlLive(S.hist[i].ex[0].id)?S.hist[i].ex[0].id:null;return null}
function qlOpen(keep,day){if(!keep){/* «+» на вкладке «Сегодня» с выбранным прошедшим днём недели: запись сразу за этот день */
  if(!day)day=qlDay0();QLD=day||'';QLR=null;QLT='';QLX={}}if(QLR&&(!S.hist.includes(QLR)||QLR.date!==qlDay()))QLR=null;
 if(!keep||!QL){const R=qlRecent();qlPick(qlLast()||R[0]||'pushup')}
 const E=EX(QL.id),k=QL.k,R=qlRecent(),chips=[QL.id].concat(R.filter(x=>x!==QL.id)).slice(0,4),l=QL.last;
 const was=l?(k==='cardio'?(l.sets[0].reps||0)+' мин':l.sets.length+' × '+l.sets[0].reps+(k==='time'?' с':'')+wx(l.sets[0].w)):'';
 const st=(f,n,c,v,step)=>`<div class="qlt" style="--c:${c}"><span>${n}</span><input id="ql_${f}" type="number" inputmode="${f==='w'?'decimal':'numeric'}" aria-label="${n}" value="${v}"><div><button data-ql="${f},${-step}" aria-label="меньше">−</button><button data-ql="${f},${step}" aria-label="больше">+</button></div></div>`;
 sheet(`<div class="row"><h2 class="sp" style="margin:0">Запись</h2><span class="${qlDay()<today()?'pill acc':'mut sm'}" id="qlDt">${qlDayTxt(qlDay())}</span></div><div class="mut sm">Упражнение без запуска тренировки: сразу в историю.</div>
 <button class="qle" id="qlEx"><span class="qli">${thumb(E)}</span><span class="sp"><b>${esc(E.n)}</b><span class="mut xs">${was?'в прошлый раз '+was:'ещё не делал'}</span></span><span class="mut">›</span></button>
 <div class="grid2"><div><label class="f">День</label><input id="qlD" type="date" value="${qlDay()}" max="${today()}"></div><div><label class="f">Время</label><input id="qlT" type="time"${QLT?'':' data-d="1"'} value="${QLT||(qlDay()<today()?'':qlNow())}"></div></div>
 <div class="chips" id="qlRec" style="margin-top:10px">${chips.map(id=>`<button class="chip ${id===QL.id?'on':''}" data-qlx="${id}">${esc(EX(id).n)}</button>`).join('')}</div>
 <div class="qlg">${k==='cardio'?st('reps','минуты','#3a9be8',QL.reps,5):st('sets','подходы','#5b6cf0',QL.sets,1)+st('reps',k==='time'?'секунды':'повторы','#f5a623',QL.reps,k==='time'?5:1)+(k==='time'?'':st('w',isAsst(E)?'помощь, кг':'вес, кг','#35c26b',num(QL.w).replace(',','.'),1))}</div>
 <details id="qlX" style="margin-top:12px"${QLX.open?' open':''}><summary class="mut sm" style="cursor:pointer;padding:4px 0">Подробнее: длительность, калории, пульс, заметка</summary>
 <div class="grid2"><div><label class="f">Длительность, мин</label><input id="qlXd" type="number" inputmode="numeric" value="${QLX.dur||''}" placeholder="авто"></div><div><label class="f">Калории, ккал</label><input id="qlXk" type="number" inputmode="numeric" value="${QLX.kcal||''}" placeholder="оценка"></div>
 <div><label class="f">Пульс средний</label><input id="qlXa" type="number" inputmode="numeric" value="${QLX.ha||''}" placeholder="нет данных"></div><div><label class="f">Пульс макс.</label><input id="qlXm" type="number" inputmode="numeric" value="${QLX.hm||''}" placeholder="нет данных"></div></div>
 <label class="f">Заметка</label><textarea id="qlXn" maxlength="300" rows="2" placeholder="Как прошло, что запомнить">${esc(QLX.note||'')}</textarea><div class="mut xs">Эти данные относятся ко всей записи за день. Можно не заполнять.</div></details>
 ${QLR?`<div class="tip up" id="qlDone" style="margin-top:12px">✓ Уже записано за ${qlDayTxt(QLR.date)}: ${QLR.ex.map(e=>esc(EX(e.id).n)+' '+qlSetTxt(e)).join(', ')}</div>`:''}
 <div class="grid2" style="margin-top:14px"><button class="btn sec" id="qlMore">Записать и ещё</button><button class="btn" id="qlOk">Записать</button></div>`,el=>{
  const rd=()=>{['sets','reps','w'].forEach(f=>{const i=el.querySelector('#ql_'+f);if(i){const v=parseFloat(String(i.value).replace(',','.'));QL[f]=isFinite(v)?v:0}});
   const g=id=>el.querySelector(id),n=(id,mx)=>{const v=parseFloat(String(g(id).value).replace(',','.'));return v>0?Math.min(mx,v):0};
   /* подставленное «сейчас» не трогали: время остаётся точным, запись встаёт в конец истории */QLT=/^\d\d:\d\d/.test(g('#qlT').value)&&!(g('#qlT').dataset.d&&g('#qlT').value===g('#qlT').defaultValue)?g('#qlT').value.slice(0,5):'';QLX={open:g('#qlX').open,dur:n('#qlXd',600),kcal:n('#qlXk',5000),ha:n('#qlXa',230),hm:n('#qlXm',230),note:g('#qlXn').value.trim()}};
  el.onclick=e=>{let b;if((b=e.target.closest('[data-ql]'))){rd();const[f,d]=b.dataset.ql.split(',');const mx=f==='sets'?20:f==='w'?500:f==='reps'&&QL.k!=='reps'?3600:999,mn=f==='w'?0:1;QL[f]=Math.min(mx,Math.max(mn,Math.round((QL[f]+ +d)*100)/100));el.querySelector('#ql_'+f).value=QL[f]}
   else if((b=e.target.closest('[data-qlx]'))){/* вписанное время и «Подробнее» относятся ко всей записи: переносим */rd();qlPick(b.dataset.qlx);qlOpen(true)}};
  el.querySelector('#qlEx').onclick=()=>{rd();closeSheet();openPicker(ids=>{qlPick(ids[0]);qlOpen(true)},{one:true,title:'Что записать',ok:'Выбрать',back:()=>qlOpen(true)})};
  el.querySelector('#qlD').onchange=e=>{const v=e.target.value;rd();QLD=/^\d{4}-\d\d-\d\d$/.test(v)&&v<today()?v:'';/* время «сейчас» относилось к сегодня */if(QLT===qlNow())QLT='';qlOpen(true)};
  el.querySelector('#qlOk').onclick=()=>{rd();const r=qlSave();if(r)toast(r)};
  el.querySelector('#qlMore').onclick=()=>{rd();const r=qlSave(true);if(r){toast(r);qlOpen(true)}}})}
/* день по умолчанию: выбранный прошедший день недели на вкладке «Сегодня», иначе сегодня */
function qlDay0(){if(typeof view!=='undefined'&&view==='home'){const sd=weekDates()[selDay];if(sd!==today())return sd}return today()}
/* черновик тренировки из комплекса (c=null: пустая): его ещё нет в истории, editHist добавит по «Сохранить» */
function qlDraft(c,day){const d=/^\d{4}-\d\d-\d\d$/.test(day||'')?day:today(),ts=d!==today()?+new Date(d+'T12:00'):Date.now();
 const ex=c?cxToEx(c):[];
 const rec={_new:1,id:'d'+Date.now().toString(36),date:d,ts,title:c?c.name:'Тренировка',dur:0,ex};if(c)rec.cx=c.id;
 editHist(-1,false,{h:rec,d:rec,isNew:1})}
/* ===== тренировки на дату (6.23) ===== */
const dpDayTxt=d=>d===today()?'сегодня':d===dAgo(-1)?'завтра':d===dAgo(1)?'вчера':new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
/* план поменялся: переставить напоминания (только если они включены, иначе спросили бы разрешение) */
function dpRem(quiet){if(S.settings.remind.on)try{setupRemind(quiet)}catch(e){}}
/* запуск: app.js ставит напоминания раньше, чем загружен этот файл */setTimeout(()=>{if(dpList().length)dpRem(true)},3000);
function dpDel(id){S.dated=dpList().filter(p=>p.id!==id)}
/* черновик окна правки → план на дату (новый или правка прежнего) */
function dpPut(d){const id=d._dp||d.id||'d'+Date.now().toString(36),p={id,date:d.date,title:d.title||'Тренировка',ex:clone(d.ex),mt:Date.now()};if(d.cx)p.cx=d.cx;if(d.note)p.note=d.note;/* только вписанное руками: подставленное время ничего не значит */if(d._tm)p.tm=d._tm;dpDel(id);dpList().push(p);save();dpRem()}
function dpEdit(id){const p=dpList().find(x=>x.id===id);if(!p)return;const rec={_new:1,_dp:p.id,id:'d'+Date.now().toString(36),date:p.date,ts:+new Date(p.date+'T'+(p.tm||'12:00')),title:p.title,dur:0,ex:clone(p.ex)};if(p.cx)rec.cx=p.cx;if(p.note)rec.note=p.note;if(p.tm)rec._tm=p.tm;
 if(rec.date<=today())rec.ts=Math.min(rec.ts,Date.now());editHist(-1,false,{h:rec,d:rec,isNew:1})}
async function dpStart(id){const p=dpList().find(x=>x.id===id);if(!p)return;const items=p.ex.filter(e=>allEx().some(x=>x.id===e.id)).map(e=>{const k=kindOf(EX(e.id)),s0=e.sets[0]||{};const it={ex:e.id,sets:Math.max(1,e.sets.length),reps:s0.reps||e.target||10,w:k==='reps'?(s0.w||0):0,rest:k==='cardio'?0:e.rp||newItem(e.id).rest||90};if(e.ss)it.ss=e.ss;return it}),was=S.active;
 if(!items.length){toast('В этой тренировке нет упражнений');return}await startItems(p.title,items,p.cx||null);if(S.active&&S.active!==was){dpSets(S.active,p);S.active.dp=p.id;p.run=S.active.start;save();if($('wo').classList.contains('on'))renderWo()}}
/* в плане у каждого подхода могли быть свои повторы и вес (10×40, 8×50, 6×60), а startItems знает только первый. Раскладываем по подходам;
   если тренировку при старте облегчили, весь ряд становится легче на столько же. wm: вес подхода задан, прошлый подход его не затирает */
function dpSets(a,p){let q=0;p.ex.forEach(x=>{const k=a.ex.findIndex((e,i)=>i>=q&&e.id===x.id);if(k<0)return;q=k+1;const e=a.ex[k],s0=x.sets[0],L=e.sets[0];if(!s0||e.kind==='cardio'||x.sets.every(s=>s.reps===s0.reps&&(s.w||0)===(s0.w||0)))return;
 const lt=a.light||e.back,dw=lt?(s0.w||0)-(L.w||0):0,dr=lt?s0.reps-L.reps:0;delete e.why;e.target=Math.min(...x.sets.map(s=>s.reps||1));
 e.sets.forEach((s,j)=>{const t=x.sets[j];if(!t)return;s.reps=Math.max(1,(t.reps||1)-dr);if(e.kind==='reps'){const w=t.w||0;s.w=dw&&w>0?Math.max(0,+(w-dw).toFixed(2)):w;if(w)s.wm=1}})})}
/* выполнили: план на дату больше не нужен. Смотрим по истории, а не по концу finishWorkout: тот ещё ждёт ответа в окне итогов.
   Тренировку отменили: план остаётся на своём дне */
/* старше двух недель: уже не вспомнит и не запишет, убираем, чтобы не копились */
const DP_KEEP=14;
function dpSweep(){let ch=false;const old=dAgo(DP_KEEP);if(dpList().some(p=>p.date<old)){S.dated=dpList().filter(p=>!(p.date<old));ch=true}dpList().slice().forEach(p=>{if(!p.run||(S.active&&S.active.dp===p.id))return;if(S.hist.some(h=>(h.ts||0)>=p.run&&h.title===p.title))dpDel(p.id);else delete p.run;ch=true});if(ch){save();dpRem(true)}return ch}
{const f=window.finishWorkout;if(typeof f==='function')window.finishWorkout=function(){const r=f.apply(this,arguments);try{Promise.resolve(r).then(()=>{if(dpSweep())render()},()=>{})}catch(e){}return r}}
function dpCard(p,sd){const td=today(),names=p.ex.slice(0,3).map(e=>EX(e.id).n).join(', ')+(p.ex.length>3?'…':'');
 return`<div class="hero" data-dp="${esc(p.id)}"><span class="pill acc">${sd<td?'Было запланировано':'Запланировано'} · ${dpDayTxt(sd)}</span><h2 style="margin:10px 0 2px">${esc(p.title)}</h2><div class="mut sm">${p.ex.length} упр. · ${esc(names)}</div>
 ${sd>=td&&!S.active?`<button class="btn" style="margin-top:12px" data-dps="${esc(p.id)}">▶ ${sd===td?'Начать тренировку':'Выполнить сегодня'}</button>`:''}
 <div class="grid2" style="margin-top:10px"><button class="btn sec" data-dpe="${esc(p.id)}">${sd<td?'Записать':'Изменить'}</button><button class="btn sec" data-dpx="${esc(p.id)}">Убрать</button></div></div>`}
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);try{dpSweep();const wd=weekDates(),L=dpList();if(L.length){
  document.querySelectorAll('#days button').forEach((b,i)=>{if(L.some(p=>p.date===wd[i])&&wd[i]>=today()&&!b.classList.contains('done'))b.classList.add('plan')});
  const sd=wd[selDay],P=L.filter(p=>p.date===sd),box=$('nextBox');if(P.length&&!box.querySelector('[data-dp]')){const H=box.querySelectorAll('.hero'),act=S.active?H[0]:null,h=P.map(p=>dpCard(p,sd)).join('');if(act)act.insertAdjacentHTML('afterend',h);else box.insertAdjacentHTML('afterbegin',h)}
  /* не сделанные в свой день: на сегодняшнем дне, иначе план с прошлой недели больше нигде не увидеть */
  if(sd===today()&&!S.active)box.insertAdjacentHTML('beforeend',L.filter(p=>p.date<sd&&dpOn(p.date).includes(p)).sort((a,b)=>a.date<b.date?1:-1).slice(0,3).map(p=>dpCard(p,p.date)).join(''))}}catch(e){}return r}}
document.addEventListener('click',async e=>{let b;if((b=e.target.closest('[data-dps]')))dpStart(b.dataset.dps);else if((b=e.target.closest('[data-dpe]')))dpEdit(b.dataset.dpe);
 else if((b=e.target.closest('[data-dpx]'))){const id=b.dataset.dpx;if(await ask('Убрать запланированную тренировку?','Убрать','Отмена')){dpDel(id);save();dpRem();render();toast('Убрано из плана на день')}}});
function qlCxPick(){const day=qlDay0(),L=S.cx.filter(c=>c.items&&c.items.length);
 sheet(`<h2 style="margin-bottom:4px">Комплекс</h2><div class="mut sm">Выбери комплекс: откроется тренировка${day!==today()?(day<today()?' за ':' на ')+qlDayTxt(day):''} с его упражнениями. День, подходы и вес там можно поправить.</div>
 <div id="qlCx" style="margin-top:6px">${L.map(c=>`<button class="qle" data-qlc="${esc(c.id)}"><span class="sp"><b>${esc(c.name)}</b><span class="mut xs">${c.items.length} упр. · ${esc(c.items.slice(0,3).map(i=>EX(i.ex).n).join(', '))}${c.items.length>3?'…':''}</span></span><span class="mut">›</span></button>`).join('')||'<div class="mut" style="margin-top:12px">Своих комплексов пока нет.</div>'}
 <button class="qle" data-qlc="" style="padding:8px 12px"><span class="sp"><b style="font-size:15px">Без комплекса</b><span class="mut xs">пустая тренировка, упражнения добавишь сам</span></span><span class="mut">›</span></button></div>
 ${dpList().filter(p=>p.date>=today()).length?`<div class="mut xs" style="margin-top:14px">Запланировано</div><div id="qlDp">${dpList().filter(p=>p.date>=today()).sort((a,b)=>a.date<b.date?-1:1).map(p=>`<button class="qle" data-dpe="${esc(p.id)}" style="padding:8px 12px"><span class="sp"><b style="font-size:15px">${esc(p.title)}</b><span class="mut xs">${dpDayTxt(p.date)} · ${p.ex.length} упр.</span></span><span class="mut">›</span></button>`).join('')}</div>`:''}`,el=>{
  el.onclick=e=>{const b=e.target.closest('[data-qlc]');if(!b)return;qlDraft(b.dataset.qlc?S.cx.find(c=>c.id===b.dataset.qlc):null,day)}})}
function qlSave(more){const q=QL,E=EX(q.id),k=q.k,sets=k==='cardio'?1:Math.round(q.sets),reps=Math.round(q.reps),w=k==='reps'?Math.round(q.w*100)/100:0;
 if(!(sets>=1&&sets<=20)){toast('Подходы: от 1 до 20');return''}if(!(reps>=1&&reps<=(k==='reps'?999:3600))){toast((k==='cardio'?'Минуты':k==='time'?'Секунды':'Повторы')+': число больше нуля');return''}if(!(w>=0&&w<=500)){toast('Вес: от 0 до 500 кг');return''}
 return qlSave2(q,E,k,sets,reps,isAsst(E)?-w||0:w,more)}
function qlSave2(q,E,k,sets,reps,w,more){
 const d=qlDay(),past=d<today(),P=exPrev(q.id),dur=k==='cardio'?reps*60:k==='time'?sets*reps:sets*Math.max(20,reps*3);
 const ex={id:q.id,kind:k,target:reps,full:true,sets:[...Array(sets)].map(()=>({reps,w}))};if(q.rate)ex.rate=q.rate;/* занятие: легко, обычно, тяжело (act.js) */
 let rec=QLR&&S.hist.includes(QLR)&&QLR.date===d?QLR:null;
 if(rec){/* «Записать и ещё»: то же упражнение второй раз добавляет подходы, новое встаёт следом */
  const o=rec.ex.find(e=>e.id===q.id);if(o){/* у кардио один подход: минуты складываются, правка и итоги показывают только его */if(k==='cardio')o.sets[0].reps+=reps;else o.sets.push(...ex.sets);o.full=true}else rec.ex.push(ex);
  rec.id=rec.id||rvIdH(rec);rec.dur=(rec.dur||0)+dur;if(/^\d\d:\d\d$/.test(QLT))rec.ts=qlTs(d);rec.title=rec.ex.map(e=>EX(e.id).n).join(', ').slice(0,60)}
 else{/* прошедший день: время ставим на полдень того дня, чтобы запись встала в историю по порядку */
  rec={date:d,ts:qlTs(d),title:E.n,log:1,dur,kcal:undefined,ex:[ex]};S.hist.push(rec)}
 /* обычная запись «сейчас» встаёт в конец как раньше; порядок правим только для прошедшего дня или своего времени */
 if(past||QLT){S.hist.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)))}
 qlXApply(rec);
 if(past){(window.ARC_X=window.ARC_X||[]).push(d);if(typeof hcArc==='function')try{hcArc()}catch(e){}}
 save();if(more)QLR=rec;else{QLR=null;closeSheet()}try{render()}catch(e){}if(typeof nfwPush==='function')nfwPush();
 const pr=!past&&P.any&&k!=='cardio'&&(w>P.w||(!w&&reps>P.r));
 return(pr?'🏆 Рекорд! ':'✓ Записано'+(past?' за '+qlDayTxt(d):'')+': ')+E.n+' '+(k==='cardio'?reps+' мин':sets+' × '+reps+(k==='time'?' с':'')+(w?' × '+num(Math.abs(w))+' кг':''))}
/* вкладка «Сегодня»: на прошедшем дне недели кнопка открывает «Запись» сразу с этим днём */
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);try{const sd=weekDates()[selDay];if(qlOn()&&sd<today()){const H=$('nextBox').querySelectorAll('.hero'),h=H[H.length-1];
  if(h&&!h.querySelector('[data-qld]')){const st=h.querySelector('[data-act="start"]'),b=`<button class="btn sec" data-qld="${sd}" style="margin-top:10px">✍️ Записать за ${qlDayTxt(sd)}</button>`;if(st)st.insertAdjacentHTML('afterend',b);else h.insertAdjacentHTML('beforeend',b)}}}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-qld]');if(b)qlOpen(false,b.dataset.qld)});
{const t0=qaTiles;qaTiles=function(){const T=t0(),i=T.findIndex(t=>t[0]==='wo'),N=[['cx','📋','Комплекс','#7a5cf0','tr']];if(qlOn())N.push(['log','✍️','Запись','#e0862f','tr']);T.splice(i<0?T.length:i+1,0,...N);return T};
 const a0=qaAction;qaAction=function(k,fromSheet){if(k==='cx')return qlCxPick();if(k==='log'){closeSheet();return qlOpen()}return a0.apply(this,arguments)}}

/* ===== «Отдых» ===== */
function rsClose(a,end){const r=a.rs;if(!r)return;const s=a.ex[r.i]&&a.ex[r.i].sets[r.j],sec=Math.round((end-r.t)/1000);if(s&&s.done&&sec>=0&&sec<=1200)s.rs=sec;delete a.rs}
{const d0=doneSet;doneSet=function(){const a=S.active,i=ed&&ed.i,j=ed&&ed.j,E=a&&a.ex[i],s=E&&E.sets[j],was=s&&s.done;const out=d0.apply(this,arguments);
  if(!a||S.active!==a||!s||!s.done||was)return out;const now=Date.now();
  /* прошлый отдых не закрыт кнопкой «Начать подход»: берём кнопку окна отдыха, иначе вычитаем время самого подхода */
  if(a.rs)rsClose(a,a.rs.e||now-1000*(s.dur||(E.kind==='time'?s.reps:s.reps*3)));
  if(rsOn()&&E.kind!=='cardio'&&nextSet())a.rs={i,j,t:now};save();return out};
 const g0=srGo;srGo=function(){const had=SR&&SR.t0;const out=g0.apply(this,arguments);if(SR&&SR.t0&&!had&&S.active&&S.active.rs){rsClose(S.active,SR.t0);save()}return out};
 $('rSkip').addEventListener('click',()=>{const a=S.active;if(a&&a.rs&&!a.rs.e&&!rest.cb)a.rs.e=Date.now()},true)}
/* итог по записи истории: [{id,plan,L:[сек]}] */
function rsOf(rec){return(rec.ex||[]).map(e=>({id:e.id,plan:e.rp||0,L:(e.sets||[]).map(s=>s.rs).filter(v=>v>=0)})).filter(x=>x.L.length)}
/* отдых на этом упражнении три раза подряд дольше плана на 20 с и больше: предложить поправить план */
function rsHint(rec){const c=rec.cx&&S.cx.find(x=>x.id===rec.cx);if(!c)return null;
 for(const e of rec.ex||[]){const it=(c.items||[]).find(i=>i.ex===e.id);if(!it||it.rsNo||!(it.rest>0))continue;
  const H=S.hist.filter(h=>h.cx===rec.cx).map(h=>(h.ex||[]).find(x=>x.id===e.id)).filter(x=>x&&x.sets.some(s=>s.rs>=0)).slice(-3);if(H.length<3)continue;
  const av=H.map(x=>{const L=x.sets.map(s=>s.rs).filter(v=>v>=0);return L.reduce((a,b)=>a+b,0)/L.length});if(!av.every(v=>v>=it.rest+20))continue;
  const to=Math.min(600,Math.round(av.reduce((a,b)=>a+b,0)/3/15)*15);if(to>it.rest)return{cx:c.id,ex:e.id,to,now:it.rest}}
 return null}
function rsHtml(rec){if(!rsOn())return'';const R=rsOf(rec);if(!R.length)return'';const all=R.flatMap(x=>x.L),av=Math.round(all.reduce((a,b)=>a+b,0)/all.length),mx=Math.max(...all);
 const pl=R.filter(x=>x.plan>0),pv=pl.length?Math.round(pl.reduce((a,x)=>a+x.plan*x.L.length,0)/pl.reduce((a,x)=>a+x.L.length,0)):0,h=rsHint(rec);
 const t=(c,v,n)=>`<div class="wot" style="--c:${c}"><span class="mut xs">${n}</span><b>${fmt(v)}</b></div>`;
 return`<div class="card" style="text-align:left" id="hvRs"><h3>Отдых между подходами</h3><div class="wotr">${pv?t('#5b6cf0',pv,'по плану'):''}${t('#f5a623',av,'в среднем')}${t('#ef6b5e',mx,'самый долгий')}</div>
 ${R.map(x=>`<div class="row" style="margin-top:8px;align-items:flex-start"><span class="sp">${esc(EX(x.id).n)}</span><span class="rsl">${x.L.map(v=>`<b${x.plan&&v>=x.plan+30?' class="lg"':''}>${fmt(v)}</b>`).join(' · ')}</span></div>`).join('')}
 ${h?`<div class="tip" id="rsTip" style="margin-top:12px">⏱ ${esc(EX(h.ex).n)}: третий раз подряд отдыхаешь дольше плана (${fmt(h.now)}).<div class="chips" style="margin-top:8px"><button class="chip on" data-rsset="${h.cx}|${h.ex}|${h.to}">Поставить ${fmt(h.to)}</button><button class="chip" data-rsno="${h.cx}|${h.ex}">Оставить</button></div></div>`:''}</div>`}
{const h0=histSets;histSets=function(rec){return h0.apply(this,arguments)+rsHtml(rec)}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rsset],[data-rsno]');if(!b)return;const[cx,ex,to]=(b.dataset.rsset||b.dataset.rsno).split('|'),c=S.cx.find(x=>x.id===cx);if(!c)return;
 (c.items||[]).forEach(i=>{if(i.ex!==ex)return;if(b.dataset.rsset)i.rest=+to;else i.rsNo=1});save();const t=$('rsTip');if(t)t.remove();toast(b.dataset.rsset?'Отдых в плане: '+fmt(+to):'Хорошо, больше не предлагаю')});
