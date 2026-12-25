/* ===== Мастер: план на неделю по правилам (без платного ИИ) + замена на аналог ===== */
const PLAN_DAYS={1:[2],2:[0,3],3:[0,2,4],4:[0,1,3,4],5:[0,1,2,4,5],6:[0,1,2,3,4,5],7:[0,1,2,3,4,5,6]};
const SPLITS={full:['quads','chest','lats','shoulders','hams','abs','biceps','triceps','glutes'],upper:['chest','lats','shoulders','lats','biceps','triceps','abs','traps'],lower:['quads','hams','glutes','calves','abs','lowback'],
 push:['chest','shoulders','triceps','chest','abs','shoulders'],pull:['lats','biceps','traps','lats','lowback','forearms'],legs:['quads','hams','glutes','calves','abs','quads']};
const SPLIT_N={full:'Всё тело',upper:'Верх тела',lower:'Низ тела',push:'Грудь, плечи, трицепс',pull:'Спина и бицепс',legs:'Ноги и пресс'};
const FOCUS={all:'Всё тело равномерно',upper:'Больше верх',lower:'Больше ноги и ягодицы',core:'Больше пресс'};
const SCHEME={lose:{sets:3,reps:15,rest:60},muscle:{sets:4,reps:10,rest:90},strength:{sets:5,reps:6,rest:150},keep:{sets:3,reps:12,rest:75}};
let PW=null;
/* после 50 лет и при ограничениях по здоровью самые сложные упражнения (уровень 3: выход силой, пистолет, отжимания на одной руке) в автоплан не идут, даже если выбран «Опытный» */
function planSoft(){return(S.profile.age||0)>=50||(S.med.limits||[]).length>0}
function planDefaults(){const p=S.profile,m=S.settings.planA||{},fr=Math.min(6,Math.max(2,p.freq||3));/* мастер помнит прошлые ответы: уровень из профиля, длительность, акцент и дни из прошлой сборки */return{goal:p.goal||'keep',freq:fr,days:Array.isArray(m.days)&&m.days.length===fr?m.days.slice():null,dur:m.dur||45,lv:p.lv||m.lv||1,focus:m.focus||'all',cardio:S.profile.equip.some(x=>['bike','tread','ellip','rower'].includes(x))?'rest':'none',time:(S.settings.remind&&S.settings.remind.time)||'19:00',seed:1}}
/* 6.33: растяжка, занятия и упражнения «по желанию» в автоплан, подборки и замены не идут: приведения, вис, снаряды, которых обычно нет, жим и тяга за голову */
const NO_PLAN=new Set(['x_m_add','x_band_hip_adductions','x_cable_hip_adduction','n_hang','n_trapbar','n_sled','n_gripper','n_pendulum','n_pulldown_neck','n_press_neck','n_torso_mach','n_mach_kickback','n_mach_bridge','n_mach_lateral','n_shrug_mach','n_hack_reverse','n_balance','n_push_weight','n_pullover_bar','n_sissy','n_handstand','n_lsit','n_plate_raise','n_wall_angel']);
const noPlan=e=>e.t==='cardio'||e.t==='stretch'||e.t==='act'||NO_PLAN.has(e.id);
function planOk(e,lv){if(lv>=3&&planSoft())lv=2;return!noPlan(e)&&e.lv<=lv&&eqOk(e)&&!invLimit(e).length&&(S.inv.incline||/* в зале наклонная скамья есть, а переключатель о ней спрашивает только про дом */placeNow()==='gym'||!/на наклонной|вниз головой/i.test(e.n))}
function planScore(e,seed){let h=0;const s=e.id+seed;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;/* «Другой вариант»: номер в конце строки сдвигал числа всем одинаково, порядок не менялся. Перемешиваем */if(seed>1){h^=Math.imul(seed,0x9E3779B1);h=Math.imul(h^h>>>15,0x85EBCA6B);h=(h^h>>>13)>>>0}
 const lv=planScore.lv||1;/* опытному сначала упражнения с весом и своего уровня, а не «с колен» */return(lv>=2?(e.eq.some(x=>x!=='none'&&x!=='bench')?5:0)+(e.lv>=2?3:0)-(lv===3&&e.lv===1&&!e.eq.some(x=>x!=='none'&&x!=='bench')?6:0):0)-(/* удержание вместо силового (сжатие ладоней) только когда больше нечего */e.t==='strength'&&kindOf(e)==='time'?8:0)+gymPref(e)+(hasAnim(e)?3:0)+(e.chk?2:0)+(S.fav.includes(e.id)?2:0)+(lastFor(e.id)?1:0)+((e.m2||[]).length?1:0)+(h%1000)/1000*(seed>1?4:.5)}
function planCands(m,lv,seed){return allEx().filter(e=>e.m[0]===m&&planOk(e,lv)).sort((a,b)=>planScore(b,seed)-planScore(a,seed))}
/* 6.28: сколько упражнений, подходов и отдыха помещается в выбранное время. Раньше менялось только число упражнений (3–8): 20 минут «на силу» выходили на 41–51 минуту, а 75 минут на похудение на 47.
   Мало времени: сначала меньше подходов, потом короче отдых. Много: больше подходов, а если их уже хватит (после 50 не больше 3), до 10 упражнений */
function planFit(a){const sc=SCHEME[a.goal]||SCHEME.keep,top=(S.profile.age||0)>=50?3:a.lv===1?4:5,work=Math.max(8,a.dur-(a.cardio==='after'?12:0)),lo=Math.min(sc.rest,a.goal==='strength'?90:60);let sets=Math.min(sc.sets,top),rest=sc.rest;
 const per=s=>s*(40+rest)+60;while(3*per(sets)>work*60+60){if(sets>3)sets--;else if(rest>lo)rest=Math.max(lo,rest-30);else if(sets>2)sets--;else break}
 const free=(work-5)*60;let cnt=Math.floor(free/per(sets));if(cnt>8){const s0=sets;while(sets<top&&8*per(sets+1)<=free)sets++;cnt=Math.min(cnt,sets===s0&&a.dur>=75?10:8)}
 return{sets,rest,cnt:Math.max(3,cnt)}}
function planItem(e,a,fit){const it=newItem(e.id);const sc=Object.assign({},SCHEME[a.goal]||SCHEME.keep,fit);if(kindOf(e)==='reps'){it.sets=a.lv===1?Math.min(sc.sets,4):sc.sets;it.reps=e.t==='core'?15:(a.goal==='strength'&&a.lv===1?8:sc.reps);it.rest=e.t==='core'?Math.min(45,sc.rest):sc.rest;/* новичку упражнения со своим весом на грудь, плечи и трицепс даём короче; после 50 лет тоже */if(a.lv===1&&!e.eq.some(x=>x!=='none'&&x!=='bench')&&['chest','triceps','shoulders'].includes(e.m[0]))it.reps=Math.min(it.reps,8);if((S.profile.age||0)>=50)it.sets=Math.min(it.sets,3);/* сложные упражнения со своим весом: не больше 6 повторов в плане */if(e.lv===3&&!e.eq.some(x=>x!=='none'&&x!=='bench'&&x!=='bar'&&x!=='dipbar'))it.reps=Math.min(it.reps,6);
  {const L=lastFor(e.id);if(!L)it.w=invStart(e,a.lv);else{/* вес берём из последней тренировки с этим упражнением, а не из старого комплекса */const mw=lastW(L);if(mw>0||mw<0)it.w=mw}}const o=invOptions(e);if(o&&it.w&&!o.includes(it.w)){const lo=o.filter(v=>v<=it.w);it.w=lo.length?lo[lo.length-1]:o[0]}}return it}
function planBuild(a){planScore.lv=a.lv||1;const days=(a.days&&a.days.length?a.days:PLAN_DAYS[a.freq]).slice().sort();const n=days.length;
 const fit=planFit(a),cnt=fit.cnt,cardioAfter=a.cardio==='after'?12:0,CM={},cands=m=>CM[m]||(CM[m]=planCands(m,a.lv,a.seed)),main=m=>!PX_CORE.includes(m);
 /* 6.28: день сплита нужен, только если под него хватает упражнений: на две мышцы кроме пресса и не меньше пяти. Иначе дни выходили из одного-двух упражнений, а «Спина и бицепс» собиралась из ног */
 const dayOk=tp=>{const L=Object.keys(MUS).filter(m=>pxFits(tp,m)&&cands(m).length);return L.filter(main).length>=2&&L.reduce((s,m)=>s+cands(m).length,0)>=Math.min(cnt,5)};
 const types=n<=3?Array(n).fill('full'):(n===4?[]:[['push','pull','legs','push','pull','legs','full']]).concat([['upper','lower','upper','lower','upper','lower','full']]).map(t=>t.slice(0,n)).find(t=>[...new Set(t)].every(dayOk))||Array(n).fill('full');
 const used=new Set();/* есть велотренажёр: кардио на нём, а не ходьба */const cOk=e=>kindOf(e)==='cardio'&&e.t!=='act'&&e.eq.every(x=>S.profile.equip.includes(x)),bike=allEx().find(e=>cOk(e)&&e.eq.includes('bike')&&!invLimit(e).length)||allEx().find(cOk);
 const out=[];const names={};
 types.forEach((tp,k)=>{let slots=SPLITS[tp].slice();
  if(tp==='full'){/* A/B/C: чередуем порядок, чтобы дни отличались */const rot=k%3;if(rot===1)slots=['hams','lats','chest','shoulders','quads','abs','triceps','biceps','glutes'];if(rot===2)slots=['glutes','lats','chest','shoulders','quads','abs','biceps','triceps','hams'];
   if(a.focus==='upper')slots=slots.filter(m=>!['glutes','hams'].includes(m)||m===slots[0]).concat('traps');if(a.focus==='lower')slots=['quads','glutes','hams'].concat(slots.filter(m=>!['quads','glutes','hams','biceps'].includes(m)));if(a.focus==='core')slots.splice(3,0,'abs')}
  else if(a.focus==='core'){slots=slots.filter(m=>m!=='abs');slots.splice(2,0,'abs')}
  if(typeof pxSlots==='function')slots=pxSlots(slots,tp,a,cnt);
  const items=[];const dayUsed=new Set();
  for(const m of slots){if(items.length>=cnt)break;const c=cands(m).filter(e=>!dayUsed.has(e.id));if(!c.length)continue;const e=c.find(x=>!used.has(x.id))||c[0];used.add(e.id);dayUsed.add(e.id);items.push(planItem(e,a,fit))}
  /* времени больше, чем мышц в дне, или мало инвентаря: добираем мышцами этого же дня, сначала теми, которых в плане меньше всего; повтор из другого дня только если нового нет */
  const cntM=m=>items.filter(i=>EX(i.ex).m[0]===m).length*10+out.reduce((s,o)=>s+o.c.items.filter(i=>EX(i.ex).m[0]===m).length,0);
  for(const again of [false,true])while(items.length<cnt){let e=null;for(const m of Object.keys(MUS).filter(m=>pxFits(tp,m)&&cntM(m)<30).sort((x,y)=>cntM(x)-cntM(y))){e=cands(m).find(x=>!dayUsed.has(x.id)&&(again||!used.has(x.id)));if(e)break}if(!e)break;used.add(e.id);dayUsed.add(e.id);items.push(planItem(e,a,fit))}
  /* акцент в сплите: нужным мышцам подход сверху, остальным на подход меньше, время то же. В «Всё тело» он решён порядком мышц */
  if(tp!=='full'&&a.focus&&a.focus!=='all'){const F={upper:m=>main(m)&&!PX_LOW.includes(m),lower:m=>PX_LOW.includes(m),core:m=>!main(m)&&m!=='lowback'}[a.focus],on=i=>F(EX(i.ex).m[0]),mx=(S.profile.age||0)>=50?3:5;
   const up=items.filter(on).slice(0,2);up.forEach(i=>i.sets=Math.max(i.sets,Math.min(mx,i.sets+1)));items.filter(i=>!on(i)).slice(-(up.length||2)).forEach(i=>i.sets=Math.max(2,i.sets-1))}
  if(cardioAfter&&bike)items.push({ex:bike.id,sets:1,reps:cardioAfter,w:0,rest:0});
  names[tp]=(names[tp]||0)+1;const nm=SPLIT_N[tp]+(types.filter(x=>x===tp).length>1?' '+'ABCDEFG'[names[tp]-1]:'');
  out.push({day:days[k],c:{id:uid(),name:nm,gen:true,items}})});
 if(a.cardio==='rest'&&bike){const free=[0,1,2,3,4,5,6].filter(d=>!days.includes(d));const cd=free.filter((d,i)=>a.goal==='lose'?i<3:i<1);if(cd.length){const c={id:uid(),name:'Кардио',gen:true,items:[{ex:bike.id,sets:1,reps:a.goal==='lose'?30:20,w:0,rest:0}]};cd.forEach(d=>out.push({day:d,c,same:out.some(o=>o.c===c)}))}}
 return out.sort((x,y)=>x.day-y.day)}
function planMin(c){return Math.round(c.items.reduce((s,i)=>{const k=kindOf(EX(i.ex));return s+(k==='cardio'?i.reps*60:i.sets*((k==='time'?i.reps:40)+i.rest)+60)},0)/60)}
/* замена упражнения на аналог: та же главная мышца, под инвентарь и ограничения; по кругу */
function planSwap(items,k,lv){const E=EX(items[k].ex);if(kindOf(E)==='cardio')return null;const busy=new Set(items.map(i=>i.ex));
 const c=allEx().filter(e=>e.m[0]===E.m[0]&&e.id!==E.id&&planOk(e,lv||3)&&kindOf(e)!=='cardio').sort((a,b)=>planScore(b,1)-planScore(a,1));if(!c.length)return null;
 const seen=items[k].sw||[];let n=c.find(e=>!busy.has(e.id)&&!seen.includes(e.id))||c.find(e=>!busy.has(e.id));if(!n)return null;
 const old=items[k];const it=newItem(n.id);if(kindOf(n)==='reps'&&kindOf(E)==='reps'){it.sets=old.sets;it.reps=old.reps;it.rest=old.rest}it.sw=seen.concat(E.id).slice(-12);items[k]=it;return n.id}
function planWizard(){PW=PW||planDefaults();const a=PW;const days=a.days||PLAN_DAYS[a.freq];
 const seg=(id,opts,cur)=>`<div class="row wrapf" style="gap:6px" id="${id}">${Object.entries(opts).map(([v,n])=>`<button class="chip ${String(cur)===String(v)?'on':''}" data-v="${v}">${n}</button>`).join('')}</div>`;
 sheet(`<h2>🗓 План на неделю</h2><div class="mut sm">Ответь на вопросы, соберу комплексы под тебя. Потом всё можно поменять.</div>
 <label class="f">Где тренируюсь</label>${seg('pwP',PLACES,placeNow())}
 <label class="f">Для чего тренируемся</label>${seg('pwG',GOALS,a.goal)}
 <label class="f">Сколько тренировок в неделю</label>${seg('pwF',{2:'2',3:'3',4:'4',5:'5',6:'6'},days.length)}
 <label class="f">В какие дни</label><div class="row wrapf" style="gap:6px" id="pwD">${DAYN.map((n,d)=>`<button class="chip ${days.includes(d)?'on':''}" data-d="${d}">${n}</button>`).join('')}</div>
 <label class="f">Сколько длится тренировка</label>${seg('pwT',{20:'20 мин',30:'30 мин',45:'45 мин',60:'60 мин',75:'75 мин'},a.dur)}
 <label class="f">Во сколько удобно (для напоминания)</label>${timeSel('pwTime',a.time)}
 <label class="f">Опыт</label>${seg('pwL',{1:'Новичок',2:'Средний',3:'Опытный'},a.lv)}
 <label class="f">Акцент</label>${seg('pwX',FOCUS,a.focus)}
 <label class="f">Кардио</label>${seg('pwC',{none:'Не надо',rest:'В дни отдыха',after:'После силовой'},a.cardio)}
 <label class="f">Инвентарь</label><div class="tip"><span id="pwInv">${esc(invSummary())}</span><br><button class="btn s out" id="pwInvE" style="margin-top:8px">Изменить инвентарь</button></div>
 <label class="f">Травмы и болезни</label><div class="tip"><span>${S.med.limits.length?esc(S.med.limits.map(k=>LIMITS[k][0]).join(', ')):'Не указано'}</span><br><button class="btn s out" id="pwMedE" style="margin-top:8px">Указать</button></div>
 <button class="btn" id="pwGo" style="margin-top:16px">Собрать план</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  const bind=(id,key,num)=>el.querySelector('#'+id).onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;a[key]=num?+b.dataset.v:b.dataset.v;if(key==='freq')a.days=null;planWizard()};
  el.querySelector('#pwP').onclick=e=>{const b=e.target.closest('[data-v]');if(!b||b.dataset.v===placeNow())return;placeSet(b.dataset.v);save();/* кардио по умолчанию зависит от того, есть ли кардиотренажёр */a.cardio=planDefaults().cardio;render();planWizard()};bind('pwG','goal');bind('pwF','freq',1);bind('pwT','dur',1);bind('pwL','lv',1);bind('pwX','focus');bind('pwC','cardio');
  el.querySelector('#pwD').onclick=e=>{const b=e.target.closest('[data-d]');if(!b)return;const d=+b.dataset.d;let ds=(a.days||PLAN_DAYS[a.freq]).slice();ds=ds.includes(d)?ds.filter(x=>x!==d):ds.concat(d);if(!ds.length)return;a.days=ds.sort();a.freq=ds.length;planWizard()};
  el.querySelector('#pwTime').onchange=e=>a.time=e.target.value||a.time;
  el.querySelector('#pwInvE').onclick=()=>editInv();el.querySelector('#pwMedE').onclick=()=>editMed();
  el.querySelector('#pwGo').onclick=()=>{a.time=el.querySelector('#pwTime').value||a.time;a.plan=planBuild(a);planPreview()}})}
/* 6.28: время в мастере само напоминаний не включало, а «Твой план» их обещал. Теперь здесь честный переключатель */
const planRem=a=>a.rem!=null?a.rem:!!(S.settings.remind&&S.settings.remind.on);
function planPreview(){const a=PW,P=a.plan;const uniq=[...new Set(P.map(p=>p.c))];
 sheet(`<h2>Твой план</h2><div class="mut sm">${GOALS[a.goal]} · ${P.filter(p=>p.c.name!=='Кардио').length} силовых в неделю. Нажми ⇄, чтобы заменить упражнение на аналог. Веса стартовые, из твоего инвентаря: когда все подходы пойдут чисто, приложение само предложит прибавить.</div>
 ${uniq.map((c,ci)=>`<div class="card" style="margin-top:10px" data-pc="${ci}"><div class="row"><h3 class="sp">${esc(c.name)}</h3><span class="mut xs">≈ ${planMin(c)} мин</span></div>
  <details ${a.od===ci?'open':''} data-od="${ci}"><summary class="row" style="cursor:pointer;list-style:none;margin:6px 0"><span class="pill acc">${P.filter(p=>p.c===c).map(p=>DAYN[p.day]).join(', ')}</span><span class="mut xs">изменить дни</span></summary><div class="row wrapf" style="gap:4px;margin:6px 0">${DAYN.map((n,d)=>`<button class="chip ${P.some(p=>p.c===c&&p.day===d)?'on':''}" data-pd="${d}" style="padding:4px 9px">${n}</button>`).join('')}</div></details>
  ${c.items.map((i,k)=>`<div class="row" style="margin:6px 0"><div class="sp"><b>${esc(EX(i.ex).n)}</b><div class="mut xs">${itemLine(i)}</div></div>${kindOf(EX(i.ex))==='cardio'?'':`<button class="ib" data-ps="${k}" aria-label="Заменить на аналог">⇄</button>`}</div>`).join('')}</div>`).join('')}
 <div class="srow" style="margin-top:10px"><div class="sp"><b>Напоминать о тренировках</b><div class="mut xs">в дни плана в ${a.time}</div></div><button class="tg ${planRem(a)?'on':''}" id="ppRem" role="switch" aria-checked="${planRem(a)}" aria-label="Напоминать о тренировках"></button></div>
 <button class="btn" id="ppSave" style="margin-top:14px">Сохранить план</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="ppAgain">🎲 Другой вариант</button><button class="btn sec" id="ppBack">← К вопросам</button></div>`,el=>{
  el.addEventListener('click',e=>{const card=e.target.closest('[data-pc]');const c=card&&uniq[+card.dataset.pc];let b;
   if(c&&(b=e.target.closest('[data-ps]'))){if(planSwap(c.items,+b.dataset.ps,a.lv))planPreview();else toast('Аналогов под твой инвентарь нет')}
   else if(c&&(b=e.target.closest('[data-pd]'))){a.od=+card.dataset.pc;const d=+b.dataset.pd;const i=P.findIndex(p=>p.c===c&&p.day===d);if(i>=0){if(P.filter(p=>p.c===c).length>1)P.splice(i,1);else return toast('У комплекса должен быть хотя бы один день')}else{const o=P.findIndex(p=>p.day===d);if(o>=0){const oc=P[o].c;if(P.filter(p=>p.c===oc).length>1)P.splice(o,1);else{/* меняем дни местами */const mine=P.find(p=>p.c===c);P[o].day=mine.day;mine.day=d;P.sort((x,y)=>x.day-y.day);return planPreview()}}P.push({day:d,c});P.sort((x,y)=>x.day-y.day)}planPreview()}});
  el.querySelector('#ppRem').onclick=e=>{a.rem=!planRem(a);e.currentTarget.classList.toggle('on',a.rem);e.currentTarget.setAttribute('aria-checked',a.rem)};
  el.querySelector('#ppAgain').onclick=()=>{a.seed++;a.plan=planBuild(a);planPreview()};
  el.querySelector('#ppBack').onclick=()=>planWizard();
  el.querySelector('#ppSave').onclick=async()=>{const had=S.cx.some(c=>c.gen);const hasWeek=Object.values(S.week).some(Boolean);
   if(hasWeek&&!(await ask('Заменить расписание недели новым планом? Комплексы прошлого плана заменятся новыми, веса возьму из твоих последних тренировок. Комплексы, которые ты менял сам, останутся.','Заменить')))return planPreview();
   const rem=a.rem&&!S.settings.remind.on,r=planApply(a);
   PW=null;closeSheet();cxTab='mine';render();toast('План на неделю сохранён');if(rem)Promise.resolve(r).then(ok=>{if(!ok)toast(window.Capacitor?'План сохранён. Разреши уведомления для NookFit в настройках телефона':'План сохранён. Напоминания работают в приложении на телефоне')})}})}
function planApply(a){if(a.lv)S.profile.lv=a.lv;S.settings.planA={dur:a.dur,lv:a.lv,focus:a.focus,days:a.days&&a.days.length?a.days.slice():null};const P=a.plan;const uniq=[...new Set(P.map(p=>p.c))];if(typeof cxKeepMine==='function')cxKeepMine();S.cx=S.cx.filter(c=>!c.gen);[0,1,2,3,4,5,6].forEach(d=>S.week[d]=null);
 /* такой же комплекс уже есть в списке (например своё «Кардио»): берём его, а не плодим двойник */
 const SG=c=>JSON.stringify([c.name,(c.items||[]).map(i=>[i.ex,i.sets,i.reps])]),MAP={};
 uniq.forEach(c=>{c.items.forEach(i=>delete i.sw);const o=S.cx.find(x=>SG(x)===SG(c));if(o)MAP[c.id]=o.id;else{S.cx.forEach(x=>{if(x.name===c.name)x.name+=' (моя)'});S.cx.push(c)}});P.forEach(p=>S.week[p.day]=MAP[p.c.id]||p.c.id);
 S.planFrom=today();goalSet(a.goal);S.profile.freq=P.filter(p=>p.c.name!=='Кардио').length;S.settings.remind.time=a.time;if(a.rem!=null)S.settings.remind.on=a.rem;save();return typeof setupRemind==='function'?setupRemind():false}
