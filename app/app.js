'use strict';
/* ================= Подход 2.0 ================= */
const $=id=>document.getElementById(id);
const DAYN=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const KEY='podhod-v2';
const CHECK_URL=location.pathname.includes('/app/')?'../index.html':'check/index.html';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>String(v).replace('.',',');
const kg=w=>w?num(+w)+' кг':'без веса';
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const ds=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ds(new Date());
const dow=d=>((d?new Date(d+'T12:00'):new Date()).getDay()+6)%7;
const dshort=d=>d.slice(8)+'.'+d.slice(5,7);
const uid=()=>Math.random().toString(36).slice(2,9);
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- состояние ---------- */
function defaults(){
 const c=(id,name,items)=>({id,name,items});
 return{v:2,profile:{name:'Руфат',age:36,height:181,goal:'lose',freq:3,equip:['db','bb','bench','none','bike']},
  cx:[c('c1','Ноги, плечи и спина',[{ex:'squat',sets:5,reps:15,w:0,rest:90,step:2},{ex:'press',sets:4,reps:12,w:17,rest:90,step:1},{ex:'row',sets:4,reps:10,w:16,rest:90,step:2}]),
      c('c2','Грудь и трицепс',[{ex:'bench',sets:5,reps:12,w:20,rest:90,step:1},{ex:'triceps',sets:4,reps:12,w:12,rest:75,step:1}]),
      c('c3','Становая и бицепс',[{ex:'deadlift',sets:3,reps:10,w:30,rest:120,step:2.5},{ex:'curl',sets:3,reps:12,w:12,rest:75,step:1}]),
      c('c4','Велотренажёр',[{ex:'bike',sets:1,reps:35,w:0,rest:0}])],
  week:{0:'c1',1:'c4',2:'c2',3:'c4',4:'c3',5:'c4',6:null},
  hist:[],meas:[],fav:[],recent:[],custom:[],notes:{},flags:{ach:[]},active:null,recOv:{},sync:{url:'',token:'',base:0},updated:0}}
let S=load();
function load(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=defaults();try{const o=JSON.parse(localStorage.getItem('podhod-v1'));if(o)migrate(o,s)}catch(e){}}
 const d=defaults();for(const k in d)if(s[k]==null)s[k]=d[k];s.flags.ach=s.flags.ach||[];return s}
function migrate(o,s){
 const map={0:'c1',2:'c2',4:'c3'};
 if(o.plan)for(const d in map){const p=o.plan[d];const c=s.cx.find(x=>x.id===map[d]);if(p&&p.items&&c)c.items=p.items.map(i=>({ex:i.id,sets:i.sets,reps:i.reps,w:i.w,rest:i.rest,step:i.step}))}
 if(o.plan&&o.plan[1]&&o.plan[1].bike)s.cx[3].items[0].reps=o.plan[1].bike;
 (o.hist||[]).forEach(h=>{if(h.type==='bike')s.hist.push({date:h.date,title:'Велотренажёр',dur:h.dur,ex:[{id:'bike',kind:'cardio',target:Math.round(h.dur/60),full:true,sets:[{reps:Math.round(h.dur/60),w:0}]}]});
  else s.hist.push({date:h.date,title:h.title,dur:h.dur,cx:map[h.day],ex:(h.ex||[]).map(e=>({id:e.id,target:e.target,full:!!e.full,sets:e.sets.filter(x=>x.done).map(x=>({reps:x.reps,w:x.w}))})).filter(e=>e.sets.length)})});
 (o.body||[]).forEach(b=>s.meas.push({date:b.date,weight:b.kg}));
}
function save(){S.updated=Date.now();S.dirty=true;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Не удалось сохранить')}checkAch();schedulePush()}

/* ---------- упражнения ---------- */
const allEx=()=>LIB.concat(S.custom);
const EX=id=>allEx().find(e=>e.id===id)||{id,n:id,m:[],m2:[],eq:[],lv:1,t:'strength',p:'squat',tips:[],bad:[]};
const kindOf=e=>e.k||(e.t==='cardio'&&e.p==='bike'?'cardio':'reps');
const unitOf=k=>k==='time'?'с':k==='cardio'?'мин':'';
const lvl=n=>`<span class="lvl">${[1,2,3].map(i=>`<i class="${i<=n?'f':''}"></i>`).join('')}</span>`;
function mnames(e){return e.m.concat(e.m2||[]).slice(0,3).map(m=>MUS[m]?MUS[m].n:m).join(', ')}

/* ---------- рисунок фигуры ---------- */
const SEGM={torso:['chest','shoulders','lats','traps','abs','obliques','lowback'],upper:['biceps','triceps','shoulders'],fore:['forearms','biceps'],thigh:['quads','hams','glutes'],shin:['calves']};
function lerp(a,b,t){const o={};for(const k in a){if(Array.isArray(a[k])&&b[k])o[k]=[a[k][0]+(b[k][0]-a[k][0])*t,a[k][1]+(b[k][1]-a[k][1])*t];else o[k]=a[k]}return o}
function figure(e,t){const ps=POSE[e.p]||POSE.squat;const q=lerp(ps[0],ps[1],t);const M=e.m||[];
 const hot=seg=>(SEGM[seg]||[]).some(m=>M.includes(m));
 const C='#3b4250',H='#9bc11c',FAR='#aab1bb';
 const L=(a,b,c,w)=>a&&b?`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`:'';
 let s='<line x1="0" y1="180" x2="200" y2="180" stroke="#d5d9de" stroke-width="2"/>';
 const pr=PROPS[e.p];
 if(pr==='bench')s+='<rect x="30" y="120" width="98" height="7" rx="3" fill="#9aa3ad"/><rect x="40" y="127" width="6" height="53" fill="#b8bfc7"/><rect x="112" y="127" width="6" height="53" fill="#b8bfc7"/>';
 if(pr==='rowbench')s+='<rect x="108" y="131" width="60" height="7" rx="3" fill="#9aa3ad"/><rect x="116" y="138" width="6" height="42" fill="#b8bfc7"/><rect x="154" y="138" width="6" height="42" fill="#b8bfc7"/>';
 if(pr==='seat')s+='<rect x="78" y="132" width="44" height="7" rx="3" fill="#9aa3ad"/><rect x="80" y="70" width="7" height="62" rx="3" fill="#b8bfc7"/><rect x="96" y="139" width="6" height="41" fill="#b8bfc7"/>';
 if(pr==='dipbench')s+='<rect x="40" y="118" width="48" height="7" rx="3" fill="#9aa3ad"/><rect x="48" y="125" width="6" height="55" fill="#b8bfc7"/>';
 if(pr==='bar')s+='<line x1="55" y1="8" x2="145" y2="8" stroke="#6b7480" stroke-width="5" stroke-linecap="round"/>';
 if(pr==='bike')s+='<path d="M70 180 L150 180 M95 180 L112 140 L88 112 M112 140 L148 98 M80 112 h20 M140 95 h18" stroke="#8b939e" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="112" cy="140" r="12" fill="none" stroke="#8b939e" stroke-width="4"/>';
 const mid=(a,b)=>b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:a;
 /* дальние конечности */
 if(q.front){s+=L(q.s2,q.e2,hot('upper')?H:C,9)+L(q.e2,q.w2,hot('fore')?H:C,8)+L(q.hp2,q.k2,hot('thigh')?H:C,11)+L(q.k2,q.a2,hot('shin')?H:C,9)+L(q.a2,q.t2,C,6)}
 else{s+=L(q.s,q.e2||q.e,FAR,8)+L(q.e2||q.e,q.w2||q.w,FAR,7)+L(q.hp,q.k2||q.k,FAR,10)+L(q.k2||q.k,q.a2||q.a,FAR,8)+L(q.a2||q.a,q.t2||q.t,FAR,6)}
 const sh=q.front?mid(q.s,q.s2):q.s,hp=q.front?mid(q.hp,q.hp2):q.hp;
 s+=L(q.n,sh,C,9)+L(sh,hp,hot('torso')?H:C,15);
 if(q.front)s+=L(q.s,q.s2,hot('torso')?H:C,10)+L(q.hp,q.hp2,C,10);
 s+=L(q.hp,q.k,hot('thigh')?H:C,12)+L(q.k,q.a,hot('shin')?H:C,10)+L(q.a,q.t,C,7);
 s+=L(q.s,q.e,hot('upper')?H:C,10)+L(q.e,q.w,hot('fore')?H:C,8);
 s+=`<circle cx="${q.h[0].toFixed(1)}" cy="${q.h[1].toFixed(1)}" r="11" fill="${C}"/>`;
 /* снаряд */
 const wts=[q.w].concat(q.front||e.p==='row'?[]:[]).concat(q.front?[q.w2]:[]);
 if(e.w==='db')wts.forEach(w=>{if(w)s+=`<rect x="${(w[0]-9).toFixed(1)}" y="${(w[1]-4).toFixed(1)}" width="18" height="8" rx="3" fill="#1f2329"/><rect x="${(w[0]-11).toFixed(1)}" y="${(w[1]-7).toFixed(1)}" width="6" height="14" rx="2" fill="#1f2329"/><rect x="${(w[0]+5).toFixed(1)}" y="${(w[1]-7).toFixed(1)}" width="6" height="14" rx="2" fill="#1f2329"/>`});
 if(e.w==='bb'&&q.w){if(e.p==='squat')s+=`<circle cx="${(q.s[0]-4).toFixed(1)}" cy="${(q.s[1]-4).toFixed(1)}" r="15" fill="#1f2329" opacity=".9"/>`;else s+=`<circle cx="${q.w[0].toFixed(1)}" cy="${q.w[1].toFixed(1)}" r="15" fill="#1f2329" opacity=".9"/><circle cx="${q.w[0].toFixed(1)}" cy="${q.w[1].toFixed(1)}" r="3" fill="#9aa3ad"/>`}
 return s}
const svgFig=(e,t)=>`<svg viewBox="0 -12 200 200">${figure(e,t==null?.55:t)}</svg>`;
let animRaf=null;
function animate(el,e){cancelAnimationFrame(animRaf);const t0=performance.now();const per=e.p==='bike'?900:e.p==='jack'?1000:2600;
 const f=now=>{if(!document.body.contains(el))return;const ph=((now-t0)%per)/per;const t=e.p==='bike'?ph:(1-Math.cos(ph*2*Math.PI))/2;el.innerHTML=figure(e,t);animRaf=requestAnimationFrame(f)};animRaf=requestAnimationFrame(f)}

/* ---------- звук / вибрация / экран ---------- */
let AC=null;
function beep(n=1,f=880,dur=.18){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
 for(let i=0;i<n;i++){const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=f;o.connect(g);g.connect(AC.destination);const t=AC.currentTime+i*.28;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.start(t);o.stop(t+dur+.05)}}catch(e){}}
function buzz(p){try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
let wl=null;async function wake(on){try{if(on&&!wl&&navigator.wakeLock){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}if(!on&&wl){wl.release();wl=null}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(S.active||bike.run))wake(true)});
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}

/* ---------- шторка ---------- */
function sheet(html,onReady){$('sheetIn').innerHTML=html;$('sheet').classList.add('on');$('sheetIn').scrollTop=0;onReady&&onReady($('sheetIn'))}
function closeSheet(){$('sheet').classList.remove('on')}
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet();if(e.target.closest('[data-close]'))closeSheet()});
function ask(text,yes,no='Отмена'){return new Promise(r=>{sheet(`<h2>${text}</h2><button class="btn" id="askY">${yes}</button><button class="btn sec" style="margin-top:10px" id="askN">${no}</button>`,el=>{el.querySelector('#askY').onclick=()=>{closeSheet();r(true)};el.querySelector('#askN').onclick=()=>{closeSheet();r(false)}})})}

/* ---------- навигация ---------- */
let view='home';
function show(v){view=v;['home','cx','lib','rec','me'].forEach(x=>$('v-'+x).classList.toggle('hidden',x!==v));
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));window.scrollTo(0,0);render()}
document.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)show(b.dataset.v)});
function render(){({home:renderHome,cx:renderCx,lib:renderLib,rec:renderRec,me:renderMe})[view]()}
function openFull(id){$(id).classList.add('on');$(id).scrollTop=0}
function closeFull(id){$(id).classList.remove('on');if(id==='exd')cancelAnimationFrame(animRaf);render()}

/* ================= аналитика ================= */
function weekStart(d){const x=new Date(d+'T12:00');x.setDate(x.getDate()-dow(d));return ds(x)}
function weekDates(){const d=new Date();d.setDate(d.getDate()-dow());return[...Array(7)].map((_,i)=>{const x=new Date(d);x.setDate(d.getDate()+i);return ds(x)})}
const doneOn=d=>S.hist.filter(h=>h.date===d);
function streaks(){const byW={};S.hist.forEach(h=>{const w=weekStart(h.date);byW[w]=byW[w]||new Set();byW[w].add(h.date)});
 const goal=S.profile.freq||3;const cur=weekStart(today());const keys=Object.keys(byW).sort();if(!keys.length)return{cur:0,best:0,thisWeek:0};
 let best=0,run=0;let w=keys[0];const end=new Date(cur+'T12:00');
 for(let d=new Date(w+'T12:00');d<=end;d.setDate(d.getDate()+7)){const k=ds(d);const ok=byW[k]&&byW[k].size>=goal;if(ok){run++;best=Math.max(best,run)}else if(k!==cur)run=0}
 return{cur:run,best,thisWeek:byW[cur]?byW[cur].size:0}}
function totals(){let tons=0,bikeMin=0,km=0;S.hist.forEach(h=>(h.ex||[]).forEach(e=>{const k=kindOf(EX(e.id));e.sets.forEach(s=>{if(k==='reps')tons+=(s.w||0)*s.reps;if(e.id==='bike')bikeMin+=s.reps});if(e.km)km+=e.km}));
 const first={};let ups=0;S.hist.forEach(h=>(h.ex||[]).forEach(e=>{const m=Math.max(0,...e.sets.map(s=>s.w||0));if(!m)return;if(first[e.id]==null)first[e.id]=m;else if(m>first[e.id]){ups++;first[e.id]=m}}));
 const ws=S.meas.filter(m=>m.weight);const lost=ws.length>1?ws[0].weight-ws[ws.length-1].weight:0;
 return{tons:tons/1000,bikeMin,km,weightUps:ups,lost}}
function curWeight(){const ws=S.meas.filter(m=>m.weight);return ws.length?ws[ws.length-1].weight:null}

/* восстановление мышц: 0..100 */
function recovery(){const now=Date.now();const fat={};
 S.hist.forEach(h=>{const t=h.ts||new Date(h.date+'T19:00').getTime();const age=(now-t)/36e5;if(age>24*5||age<0)return;
  (h.ex||[]).forEach(e=>{const E=EX(e.id);let load=e.sets.length;if(E.id==='bike')load=Math.min(4,(e.sets[0]?e.sets[0].reps:0)/12);
   const add=(m,k)=>{if(!MUS[m])return;if(S.recOv[m]&&t<=S.recOv[m])return;const left=Math.max(0,1-age/MUS[m].h);fat[m]=(fat[m]||0)+Math.min(1,load*k/8)*left};
   E.m.forEach(m=>add(m,1));(E.m2||[]).forEach(m=>add(m,.45))})});
 const r={};for(const m in MUS)r[m]=Math.round(100*(1-Math.min(1,fat[m]||0)));return r}
const recColor=p=>p<50?'#ef4444':p<90?'#f59e0b':'#c8f04a';

/* прогрессия веса */
function lastFor(id){for(let i=S.hist.length-1;i>=0;i--){const e=(S.hist[i].ex||[]).find(x=>x.id===id);if(e)return e}return null}
function suggestion(item){const E=EX(item.ex);if(kindOf(E)!=='reps')return null;const e=lastFor(item.ex);if(!e||!e.full)return null;
 const used=Math.max(0,...e.sets.map(s=>s.w||0));
 if(!item.w){if(item.ex==='squat')return{t:'Все подходы чистые. Проверь технику камерой; если зелёная, переходи на гоблет-присед с гантелью.'};return{t:`Все подходы чистые: добавь ${Math.min(5,Math.round(item.reps*.2))} повторений или вес.`}}
 if(used>=item.w){const st=item.step||(E.eq.includes('bb')?2.5:1);const nw=+(item.w+st).toFixed(2);return{up:1,nw,t:`Прошлый раз всё чисто. Пора прибавить: ${kg(item.w)} → ${kg(nw)}`}}return null}

/* ИИ-тренер (правила) */
function coachTips(){const t=[];const st=streaks();const goal=S.profile.freq||3;const d=dow();const td=today();
 const left=7-d;const need=goal-st.thisWeek;
 if(doneOn(td).length)t.push('Сегодня ты уже потренировался. Отдых и сон сейчас важнее всего.');
 else if(need>0)t.push(`На этой неделе ${st.thisWeek} из ${goal} тренировок.`+(need>=left?' Чтобы выполнить цель, тренируйся сегодня.':` Осталось ${need}, впереди ${left} ${left===1?'день':left<5?'дня':'дней'}.`));
 else t.push(`Цель недели выполнена: ${st.thisWeek} из ${goal}. Так держать!`);
 const cid=S.week[d];const c=S.cx.find(x=>x.id===cid);const rec=recovery();
 if(c&&!doneOn(td).length){const ms=[...new Set(c.items.flatMap(i=>EX(i.ex).m))];const tired=ms.filter(m=>rec[m]<60);
  if(tired.length)t.push(`${tired.map(m=>MUS[m].n).join(', ')} ещё восстанавливаются (${tired.map(m=>rec[m]+'%').join(', ')}). Сегодня можно легче или выбрать тренировку на свежие мышцы.`);
  const ups=c.items.map(suggestion).filter(x=>x&&x.up);if(ups.length)t.push(ups[0].t.replace('Прошлый раз всё чисто. ',''));}
 const ws=S.meas.filter(m=>m.weight);if(!ws.length)t.push('Запиши свой вес во вкладке «Аккаунт», чтобы видеть прогресс.');
 else{const days=Math.round((Date.now()-new Date(ws[ws.length-1].date+'T12:00'))/864e5);if(days>=7)t.push(`Последнее взвешивание ${days} дн. назад. Встань на весы утром натощак.`);
  const m30=ws.filter(m=>(Date.now()-new Date(m.date+'T12:00'))/864e5<=31);if(m30.length>1){const ch=m30[m30.length-1].weight-m30[0].weight;t.push(ch<0?`За месяц ты сбросил ${num(Math.abs(ch).toFixed(1))} кг. Отличный темп!`:ch>0.5?`За месяц вес вырос на ${num(ch.toFixed(1))} кг. Проверь питание: дефицит 300–500 ккал в день.`:'Вес стоит на месте. Попробуй добавить ещё один день велика или уменьшить порции.')}}
 if(!S.flags.checked&&S.cx.some(c=>c.items.some(i=>EX(i.ex).chk)))t.push('Проверь технику камерой: вкладка «Упражнения» → упражнение → «Проверить технику».');
 return t}
function coachCard(full){const t=coachTips();const n=S.coachNote;const on=syncOn();
 return`<div class="coach"><div class="hd">✦ ИИ-ТРЕНЕР</div>${n&&n.text?`<div style="margin:6px 0 2px;font-size:14px;white-space:pre-wrap">${md(n.text)}</div><div class="mut xs">сообщение от Claude · ${new Date(n.ts).toLocaleDateString('ru-RU')}</div>`:''}<ul>${(full?t:t.slice(0,n&&n.text?1:2)).map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
 <div class="row wrapf" style="gap:6px;margin-top:8px"><button class="pill acc" data-ai="analyze">🤖 Анализ</button><button class="pill acc" data-ai="plan">📋 Составить план</button><button class="pill acc" data-ai="ask">💬 Спросить</button></div>${on?'':'<div class="mut xs" style="margin-top:6px">ИИ работает после подключения сервера: «Аккаунт» → «Облако и ИИ»</div>'}</div>`}

/* ================= ТРЕНИРОВКА (главная) ================= */
let selDay=dow();
function cxCard(c,opts={}){const ms=[...new Set(c.items.flatMap(i=>EX(i.ex).m))];const rec=recovery();
 return`<div class="mchips">${ms.slice(0,6).map(m=>`<span class="mchip"><i style="background:${recColor(rec[m])}"></i>${MUS[m].n}</span>`).join('')}</div>
 <div class="thumbs">${c.items.map(i=>`<div class="th">${svgFig(EX(i.ex))}</div>`).join('')}</div>`}
function itemLine(i){const E=EX(i.ex);const k=kindOf(E);if(k==='cardio')return`${i.reps} мин`;if(k==='time')return`${i.sets}×${i.reps} с`;return`${i.sets}×${i.reps} · ${kg(i.w)}`}
function renderHome(){
 const h=new Date().getHours();$('hello').textContent=(h<5?'Доброй ночи':h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер')+', '+(S.profile.name||'');
 const st=streaks();$('streakPill').textContent=`🔥 Серия: ${st.cur} нед.`;
 const wd=weekDates();
 $('days').innerHTML=wd.map((d,i)=>`<button data-i="${i}" class="${i===selDay?'on':''} ${doneOn(d).length?'done':''}">${DAYN[i]}<b>${+d.slice(8)}</b></button>`).join('');
 $('coachBox').innerHTML=coachCard(false);
 let html='';
 if(S.active){const a=S.active;const dn=a.ex.reduce((x,e)=>x+e.sets.filter(s=>s.done).length,0),all=a.ex.reduce((x,e)=>x+e.sets.length,0);
  html+=`<div class="hero"><span class="pill acc">Идёт тренировка</span><h2 style="margin:10px 0 4px">${esc(a.title)}</h2><div class="mut sm">${dn} из ${all} подходов</div><button class="btn" style="margin-top:14px" data-act="resume">Продолжить</button></div>`}
 const cid=S.week[selDay];const c=S.cx.find(x=>x.id===cid);const isToday=selDay===dow();const dd=doneOn(wd[selDay]);
 if(!c)html+=`<div class="hero"><span class="pill">${DAYN[selDay]}${isToday?' · сегодня':''}</span><h2 style="margin:10px 0 4px">День отдыха</h2><div class="mut">Мышцы растут, пока ты отдыхаешь. Прогулка 30–40 минут будет кстати.</div>${dd.length?'<div class="tip up">✓ Ты всё равно потренировался</div>':''}</div>`;
 else{const sets=c.items.reduce((a,i)=>a+(kindOf(EX(i.ex))==='cardio'?0:i.sets),0);const mins=Math.round(c.items.reduce((a,i)=>a+(kindOf(EX(i.ex))==='cardio'?i.reps*60:i.sets*(i.rest+40)),0)/60);
  html+=`<div class="hero"><span class="pill acc">${DAYN[selDay]}${isToday?' · сегодня':''}</span><h2 style="margin:10px 0 2px">${esc(c.name)}</h2><div class="mut sm">${c.items.length} упр.${sets?' · '+sets+' подходов':''} · ~${mins} мин</div>
  ${cxCard(c)}${dd.length?'<div class="tip up">✓ Уже сделано</div>':''}
  <div style="margin-top:10px">${c.items.map(i=>{const E=EX(i.ex);const sg=suggestion(i);return`<div class="exr" data-ex="${E.id}"><div class="sp"><h3>${esc(E.n)}</h3><div class="mut sm">${itemLine(i)}</div>${sg?`<div class="tip ${sg.up?'up':''}">${esc(sg.t)}</div>`:''}</div><span class="mut">›</span></div>`}).join('')}</div>
  ${S.active?'':`<button class="btn" style="margin-top:12px" data-act="start" data-cx="${c.id}">Начать тренировку</button>`}</div>`}
 $('nextBox').innerHTML=html;
 const T=totals();const w=curWeight();
 $('stats').innerHTML=`<div class="stat"><b>${S.hist.length}</b><span class="mut xs">тренировок</span></div><div class="stat"><b>${num(T.tons.toFixed(1))}</b><span class="mut xs">тонн поднято</span></div><div class="stat"><b>${w?num(w):'—'}</b><span class="mut xs">${T.lost?(T.lost>0?'−':'+')+num(Math.abs(T.lost).toFixed(1))+' кг':'вес, кг'}</span></div>`}
$('days').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;selDay=+b.dataset.i;renderHome()});
$('streakPill').onclick=()=>show('me');
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='resume')openWorkout();if(a==='start')startCx(b.dataset.cx);if(a==='check')openCheck(b.dataset.id)});
document.addEventListener('click',e=>{const r=e.target.closest('[data-ex]');if(!r||!r.isConnected||e.target.closest('button,.star,.chk'))return;if(r.closest('#pick'))return;openEx(r.dataset.ex)});
$('freeBtn').onclick=()=>sheet(`<h2>Какой комплекс?</h2><div class="list">${S.cx.map(c=>`<div class="row" data-go="${c.id}" style="cursor:pointer"><div class="sp"><h3>${esc(c.name)}</h3><div class="mut sm">${c.items.map(i=>EX(i.ex).n).join(', ')}</div></div><span class="pill acc">Начать</span></div>`).join('')}</div>`,el=>el.addEventListener('click',e=>{const r=e.target.closest('[data-go]');if(r){closeSheet();startCx(r.dataset.go)}}));
$('genBtn').onclick=()=>genFresh();

/* ================= КОМПЛЕКСЫ ================= */
let cxTab='mine';
$('cxTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cxTab=b.dataset.t;renderCx()});
function renderCx(){document.querySelectorAll('#cxTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===cxTab));
 $('cxMine').classList.toggle('hidden',cxTab!=='mine');$('cxTpl').classList.toggle('hidden',cxTab!=='tpl');
 $('cxList').innerHTML=S.cx.length?S.cx.map(c=>`<div class="card"><div class="row"><h3 class="sp">${esc(c.name)}</h3><button class="btn s out" data-act="start" data-cx="${c.id}">▶ Начать</button><button class="ib" data-edit="${c.id}">⋮</button></div><div class="mut sm" style="margin-top:4px">${c.items.length} упр. · ${Object.keys(S.week).filter(d=>S.week[d]===c.id).map(d=>DAYN[d]).join(', ')||'не в расписании'}</div>${cxCard(c)}</div>`).join(''):'<div class="card mut">Пока нет комплексов. Создай свой или возьми готовую программу.</div>';
 $('weekBox').innerHTML=[0,1,2,3,4,5,6].map(d=>`<div class="row" style="margin:6px 0"><span class="pill ${S.week[d]?'acc':''}" style="min-width:40px;justify-content:center">${DAYN[d]}</span><select data-wd="${d}"><option value="">Отдых</option>${S.cx.map(c=>`<option value="${c.id}" ${S.week[d]===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>`).join('');
 $('cxTpl').innerHTML=TEMPLATES.map((t,k)=>`<div class="card"><div class="row"><span style="font-size:26px">${t.emoji}</span><div class="sp"><h3>${esc(t.name)}</h3><div class="mut sm">${esc(t.desc)} · ${lvl(t.lv)}</div></div><button class="btn s out" data-tpl="${k}">Сохранить</button></div>${cxCard({items:t.items})}<div class="mut sm" style="margin-top:8px">${t.items.map(i=>EX(i.ex).n+' '+itemLine(i)).join(' · ')}</div></div>`).join('')}
$('weekBox').addEventListener('change',e=>{const s=e.target.closest('select');if(!s)return;S.week[s.dataset.wd]=s.value||null;save();renderCx();toast('Расписание обновлено')});
$('cxTpl').addEventListener('click',e=>{const b=e.target.closest('[data-tpl]');if(!b)return;const t=TEMPLATES[+b.dataset.tpl];S.cx.push({id:uid(),name:t.name,items:clone(t.items)});save();toast('Добавлено в «Мои комплексы»');cxTab='mine';renderCx()});
$('cxList').addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b)editCx(b.dataset.edit)});
$('cxNew').onclick=()=>{const c={id:uid(),name:'Мой комплекс',user:true,items:[]};S.cx.push(c);save();editCx(c.id)};
$('cxGen').onclick=()=>genFresh();

/* редактор комплекса */
let cxEdit=null;
function editCx(id){cxEdit=S.cx.find(c=>c.id===id);if(!cxEdit)return;openFull('cxe');renderCxe()}
function renderCxe(){const c=cxEdit;
 $('cxe').innerHTML=`<div class="topbar"><button class="ib" id="cxeBack">←</button><h2>Комплекс</h2><button class="ib" id="cxeDel" title="Удалить">🗑</button></div><div class="wrap" style="padding-top:0">
 <input id="cxeName" value="${esc(c.name)}" style="font-size:20px;font-weight:700">
 ${c.items.length?cxCard(c):''}
 <div class="card">${c.items.length?c.items.map((i,k)=>{const E=EX(i.ex);return`<div class="exr"><div class="th">${svgFig(E)}</div><div class="sp" data-it="${k}" style="cursor:pointer"><h3>${esc(E.n)}</h3><div class="mut sm">${itemLine(i)}${kindOf(E)==='reps'?' · отдых '+i.rest+' с':''}</div></div><div class="ord"><button data-up="${k}">▲</button><button data-dn="${k}">▼</button></div><button class="ib" data-rm="${k}">✕</button></div>`}).join(''):'<div class="mut" style="text-align:center;padding:20px 0">Добавь упражнения</div>'}</div>
 <button class="btn out" id="cxeAdd">+ Добавить упражнение</button>
 <button class="btn" id="cxeStart" style="margin-top:10px" ${c.items.length?'':'disabled'}>▶ Начать</button></div>`;
 $('cxeBack').onclick=()=>{c.name=$('cxeName').value.trim()||'Без названия';save();closeFull('cxe')};
 $('cxeName').onchange=()=>{c.name=$('cxeName').value.trim()||'Без названия';save()};
 $('cxeDel').onclick=async()=>{if(await ask(`Удалить «${esc(c.name)}»?`,'Удалить')){S.cx=S.cx.filter(x=>x!==c);for(const d in S.week)if(S.week[d]===c.id)S.week[d]=null;save();closeFull('cxe')}};
 $('cxeAdd').onclick=()=>openPicker(ids=>{ids.forEach(id=>c.items.push(newItem(id)));save();renderCxe()});
 $('cxeStart').onclick=()=>{c.name=$('cxeName').value.trim()||c.name;save();closeFull('cxe');startCx(c.id)};
 $('cxe').querySelector('.card').addEventListener('click',e=>{const t=e.target.closest('button,[data-it]');if(!t)return;
  if(t.dataset.rm!=null){c.items.splice(+t.dataset.rm,1);save();renderCxe()}
  else if(t.dataset.up!=null){const k=+t.dataset.up;if(k>0){[c.items[k-1],c.items[k]]=[c.items[k],c.items[k-1]];save();renderCxe()}}
  else if(t.dataset.dn!=null){const k=+t.dataset.dn;if(k<c.items.length-1){[c.items[k+1],c.items[k]]=[c.items[k],c.items[k+1]];save();renderCxe()}}
  else if(t.dataset.it!=null)editItem(c.items[+t.dataset.it],renderCxe)})}
function lastWeight(id){const e=lastFor(id);return e?Math.max(0,...e.sets.map(s=>s.w||0)):0}
function newItem(id){const E=EX(id);const k=kindOf(E);if(k==='cardio')return{ex:id,sets:1,reps:30,w:0,rest:0};if(k==='time')return{ex:id,sets:3,reps:40,w:0,rest:45};
 return{ex:id,sets:3,reps:E.t==='core'?15:12,w:lastWeight(id),rest:E.t==='core'?45:90,step:E.eq.includes('bb')?2.5:1}}
function editItem(i,done){const E=EX(i.ex);const k=kindOf(E);
 sheet(`<h2>${esc(E.n)}</h2><div class="grid2">
 ${k==='cardio'?`<div><label class="f">Минут</label><input id="iR" type="number" inputmode="numeric" value="${i.reps}"></div>`:`
 <div><label class="f">Подходы</label><input id="iS" type="number" inputmode="numeric" value="${i.sets}"></div>
 <div><label class="f">${k==='time'?'Секунд':'Повторы'}</label><input id="iR" type="number" inputmode="numeric" value="${i.reps}"></div>
 ${k==='reps'?`<div><label class="f">Вес, кг (0 = без веса)</label><input id="iW" type="number" inputmode="decimal" step="0.5" value="${i.w}"></div><div><label class="f">Шаг прибавки, кг</label><input id="iSt" type="number" inputmode="decimal" step="0.5" value="${i.step||1}"></div>`:''}
 <div><label class="f">Отдых, сек</label><input id="iRe" type="number" inputmode="numeric" step="15" value="${i.rest}"></div>`}</div>
 <button class="btn" id="iOk" style="margin-top:16px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#iOk').onclick=()=>{const g=(id,lo,hi)=>{const x=el.querySelector('#'+id);return x?Math.min(hi,Math.max(lo,+String(x.value).replace(',','.')||0)):null};
  if(k==='cardio')i.reps=Math.round(g('iR',5,180));else{i.sets=Math.round(g('iS',1,10));i.reps=Math.round(g('iR',1,600));i.rest=Math.round(g('iRe',0,600));if(k==='reps'){i.w=g('iW',0,400);i.step=g('iSt',.5,20)}}
  save();closeSheet();done&&done()}})}

/* ================= УПРАЖНЕНИЯ ================= */
const LF={q:'',fav:false,t:[],eq:[],m:[]};
function libFilter(list,f){const q=f.q.trim().toLowerCase();return list.filter(e=>(!q||(e.n+' '+(e.aka||'')+' '+e.m.map(m=>MUS[m].n).join(' ')).toLowerCase().includes(q))&&(!f.fav||S.fav.includes(e.id))&&(!f.t.length||f.t.includes(e.t))&&(!f.eq.length||e.eq.some(x=>f.eq.includes(x)))&&(!f.m.length||e.m.concat(e.m2||[]).some(x=>f.m.includes(x))))}
function libRow(e,pickSel){return`<div class="exr" data-ex="${e.id}" ${pickSel?'data-pk="'+e.id+'"':''} style="cursor:pointer"><div class="th">${svgFig(e)}</div><div class="sp"><h3>${esc(e.n)}</h3><div class="mut sm">${esc(mnames(e))}</div><div style="margin-top:3px">${lvl(e.lv)} <span class="mut xs">${e.eq.map(x=>EQUIP[x]).join(', ')}</span></div></div>${pickSel?`<span class="chk ${pickSel.has(e.id)?'on':''}">${pickSel.has(e.id)?'✓':''}</span>`:''}<button class="star ${S.fav.includes(e.id)?'on':''}" data-fav="${e.id}">★</button></div>`}
function libControls(f){const cnt=k=>f[k].length?` (${f[k].length})`:'';
 return`<div class="row" style="margin:10px 0"><input class="lq" placeholder="Найти упражнение" value="${esc(f.q)}"><button class="star ${f.fav?'on':''}" data-ff>★</button></div>
 <div class="chips"><button class="chip ${f.t.length?'on':''}" data-flt="t">Тип${cnt('t')}</button><button class="chip ${f.eq.length?'on':''}" data-flt="eq">Оборудование${cnt('eq')}</button><button class="chip ${f.m.length?'on':''}" data-flt="m">Мышцы${cnt('m')}</button>${f.t.length+f.eq.length+f.m.length||f.fav?'<button class="chip" data-clr>Сбросить</button>':''}</div>`}
function fltSheet(f,k,re){const opts=k==='t'?TYPES:k==='eq'?EQUIP:Object.fromEntries(Object.entries(MUS).map(([a,b])=>[a,b.n]));
 sheet(`<h2>${k==='t'?'Тип':k==='eq'?'Оборудование':'Мышцы'}</h2><div class="row wrapf" style="gap:8px">${Object.entries(opts).map(([a,b])=>`<button class="chip ${f[k].includes(a)?'on':''}" data-o="${a}">${b}</button>`).join('')}</div>
 ${k==='eq'?'<button class="btn sec" style="margin-top:12px" data-mine>Только моё оборудование</button>':''}<button class="btn" style="margin-top:12px" data-close>Готово</button>`,el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-o]');
  if(b){const v=b.dataset.o;f[k]=f[k].includes(v)?f[k].filter(x=>x!==v):f[k].concat(v);b.classList.toggle('on');re()}
  if(e.target.closest('[data-mine]')){f.eq=S.profile.equip.slice();closeSheet();re()}
  if(e.target.closest('[data-close]'))re()}))}
function bindLib(root,f,re){const q=root.querySelector('.lq');q.oninput=()=>{f.q=q.value;re(true)};
 root.addEventListener('click',e=>{const s=e.target.closest('[data-fav]');if(s){const id=s.dataset.fav;S.fav=S.fav.includes(id)?S.fav.filter(x=>x!==id):S.fav.concat(id);save();s.classList.toggle('on');return}
  if(e.target.closest('[data-ff]')){f.fav=!f.fav;re();return}
  const fl=e.target.closest('[data-flt]');if(fl){fltSheet(f,fl.dataset.flt,re);return}
  if(e.target.closest('[data-clr]')){f.t=[];f.eq=[];f.m=[];f.fav=false;re()}})}
function renderLib(listOnly){const box=$('libBox');
 const list=libFilter(allEx(),LF);const filtered=LF.q||LF.fav||LF.t.length||LF.eq.length||LF.m.length;
 const rec=S.recent.map(EX).filter(e=>e&&e.m).slice(0,3);
 const listHtml=`${!filtered&&rec.length?`<div class="card"><div class="row"><h2 class="sp" style="margin:0">Недавние</h2><button class="pill" data-clrrec>Очистить</button></div>${rec.map(e=>libRow(e)).join('')}</div>`:''}
 <div class="card"><div class="row"><h2 class="sp" style="margin:0">${filtered?'Найдено: '+list.length:'Все упражнения'}</h2><button class="pill acc" data-newex>+ Своё</button></div>${list.map(e=>libRow(e)).join('')||'<div class="mut" style="padding:12px 0">Ничего не нашлось</div>'}</div>`;
 if(listOnly&&box.querySelector('.libl')){box.querySelector('.libl').innerHTML=listHtml;return}
 box.innerHTML=libControls(LF)+`<div class="libl">${listHtml}</div>`;
 if(!box.dataset.b){box.dataset.b=1;box.addEventListener('click',e=>{if(e.target.closest('[data-newex]'))newExercise();if(e.target.closest('[data-clrrec]')){S.recent=[];save();renderLib()}});bindLib(box,LF,lo=>renderLib(lo))}}

/* выбор упражнений для комплекса */
const PF={q:'',fav:false,t:[],eq:[],m:[]};let pickSel=new Set(),pickCb=null;
function openPicker(cb){pickCb=cb;pickSel=new Set();openFull('pick');renderPick()}
function renderPick(listOnly){const p=$('pick');const list=libFilter(allEx(),PF);
 const lh=list.map(e=>libRow(e,pickSel)).join('')||'<div class="mut">Ничего не нашлось</div>';
 if(listOnly&&p.querySelector('.libl')){p.querySelector('.libl').innerHTML=lh;p.querySelector('#pkOk').textContent=`Добавить (${pickSel.size})`;return}
 p.innerHTML=`<div class="topbar"><button class="ib" id="pkBack">←</button><h2>Добавить упражнение</h2></div><div class="wrap" style="padding-top:0;padding-bottom:90px">${libControls(PF)}<div class="card libl">${lh}</div></div><button class="btn fab" id="pkOk">Добавить (${pickSel.size})</button>`;
 $('pkBack').onclick=()=>closeFull('pick');
 $('pkOk').onclick=()=>{const ids=[...pickSel];closeFull('pick');ids.length&&pickCb&&pickCb(ids)};
 bindLib(p,PF,lo=>renderPick(lo));
 p.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))return;const r=e.target.closest('[data-pk]');if(!r)return;const id=r.dataset.pk;pickSel.has(id)?pickSel.delete(id):pickSel.add(id);renderPick(true)})}

/* карточка упражнения */
function openEx(id){const E=EX(id);S.recent=[id].concat(S.recent.filter(x=>x!==id)).slice(0,8);save();
 const hist=[];S.hist.slice().reverse().forEach(h=>{const e=(h.ex||[]).find(x=>x.id===id);if(e&&hist.length<6)hist.push({h,e})});
 const k=kindOf(E);
 $('exd').innerHTML=`<div class="topbar"><button class="ib" id="exBack">←</button><h2>${esc(E.n)}</h2><button class="star ${S.fav.includes(id)?'on':''}" id="exFav">★</button></div><div class="wrap" style="padding-top:0">
 <div class="demo" id="exAnim"></div>
 <div class="row wrapf" style="gap:8px"><span class="pill">${lvl(E.lv)} ${LEVELS[E.lv]}</span><span class="pill">${TYPES[E.t]||''}</span>${E.eq.map(x=>`<span class="pill">${EQUIP[x]}</span>`).join('')}</div>
 ${E.aka?`<div class="mut sm" style="margin-top:8px">Также называют: ${esc(E.aka)}</div>`:''}
 <div class="card"><h3>Мышцы</h3><div class="mchips">${E.m.map(m=>`<span class="mchip"><i style="background:var(--acc)"></i>${MUS[m].n}</span>`).join('')}${(E.m2||[]).map(m=>`<span class="mchip"><i style="background:#5a6270"></i>${MUS[m].n}</span>`).join('')}</div></div>
 ${E.chk?`<button class="btn out" data-act="check" data-id="${E.chk}">📷 Проверить технику камерой</button>`:''}
 ${E.tips&&E.tips.length?`<div class="card"><h3 style="color:var(--ok)">Как правильно</h3><ul style="margin:8px 0 0;padding-left:18px">${E.tips.map(t=>`<li style="margin:4px 0">${esc(t)}</li>`).join('')}</ul>${E.bad&&E.bad.length?`<h3 style="color:var(--bad);margin-top:12px">Частые ошибки</h3><ul style="margin:8px 0 0;padding-left:18px">${E.bad.map(t=>`<li style="margin:4px 0">${esc(t)}</li>`).join('')}</ul>`:''}</div>`:''}
 <div class="card"><h3>Заметка</h3><textarea id="exNote" placeholder="Личные заметки и советы" style="margin-top:8px">${esc(S.notes[id]||'')}</textarea></div>
 ${hist.length?`<div class="card"><h3>История</h3><div class="list" style="margin-top:6px">${hist.map(({h,e})=>`<div class="row"><div class="sp sm">${e.sets.map(s=>s.reps+(k==='time'?' с':k==='cardio'?' мин':'')+(s.w?' × '+num(s.w):'')).join(', ')}</div><span class="mut xs">${dshort(h.date)}</span></div>`).join('')}</div></div>`:''}
 ${E.custom?'<button class="btn danger" id="exDel">Удалить своё упражнение</button>':''}
 <button class="btn" id="exAdd" style="margin:12px 0">+ Добавить в комплекс</button></div>`;
 openFull('exd');animate($('exAnim').appendChild(document.createElementNS('http://www.w3.org/2000/svg','svg')),E);$('exAnim').firstChild.setAttribute('viewBox','0 -12 200 200');
 $('exBack').onclick=()=>closeFull('exd');
 $('exFav').onclick=()=>{S.fav=S.fav.includes(id)?S.fav.filter(x=>x!==id):S.fav.concat(id);save();$('exFav').classList.toggle('on')};
 $('exNote').onchange=()=>{S.notes[id]=$('exNote').value;save();toast('Заметка сохранена')};
 if($('exDel'))$('exDel').onclick=async()=>{if(await ask('Удалить упражнение?','Удалить')){S.custom=S.custom.filter(x=>x.id!==id);S.cx.forEach(c=>c.items=c.items.filter(i=>i.ex!==id));save();closeFull('exd')}};
 $('exAdd').onclick=()=>sheet(`<h2>В какой комплекс?</h2><div class="list">${S.cx.map(c=>`<div class="row" data-to="${c.id}" style="cursor:pointer"><h3 class="sp">${esc(c.name)}</h3><span class="pill acc">+</span></div>`).join('')}<div class="row" data-to="new" style="cursor:pointer"><h3 class="sp" style="color:var(--acc)">+ Новый комплекс</h3></div></div>`,el=>el.addEventListener('click',e=>{const r=e.target.closest('[data-to]');if(!r)return;
  let c;if(r.dataset.to==='new'){c={id:uid(),name:E.n,user:true,items:[]};S.cx.push(c)}else c=S.cx.find(x=>x.id===r.dataset.to);
  c.items.push(newItem(id));save();closeSheet();toast(`Добавлено в «${c.name}»`)}))}

/* своё упражнение */
function newExercise(){const sel={m:[],eq:['db'],t:'strength',lv:1,p:'squat'};
 const pats={squat:'Присед',lunge:'Выпад',hinge:'Наклон/тяга',bridge:'Мост',calf:'Носки',pushup:'Отжимание',bench:'Жим лёжа',fly:'Разводка',row:'Тяга в наклоне',shrug:'Шраги',pullup:'Подтягивание',ohp:'Жим сидя',lateral:'Махи',curl:'Сгибание рук',tri:'Разгибание рук',crunch:'Скручивание',legraise:'Подъём ног',plank:'Планка',bike:'Велик',jack:'Прыжки'};
 const draw=()=>sheet(`<h2>Своё упражнение</h2><label class="f">Название</label><input id="nxN" value="${esc(sel.n||'')}">
 <label class="f">Тип</label><div class="row wrapf" style="gap:6px">${Object.entries(TYPES).map(([a,b])=>`<button class="chip ${sel.t===a?'on':''}" data-t="${a}">${b}</button>`).join('')}</div>
 <label class="f">Основные мышцы</label><div class="row wrapf" style="gap:6px">${Object.entries(MUS).map(([a,b])=>`<button class="chip ${sel.m.includes(a)?'on':''}" data-m="${a}">${b.n}</button>`).join('')}</div>
 <label class="f">Оборудование</label><div class="row wrapf" style="gap:6px">${Object.entries(EQUIP).map(([a,b])=>`<button class="chip ${sel.eq.includes(a)?'on':''}" data-e="${a}">${b}</button>`).join('')}</div>
 <label class="f">Уровень</label><div class="row" style="gap:6px">${[1,2,3].map(l=>`<button class="chip ${sel.lv===l?'on':''}" data-l="${l}">${LEVELS[l]}</button>`).join('')}</div>
 <label class="f">Анимация похожа на</label><select id="nxP">${Object.entries(pats).map(([a,b])=>`<option value="${a}" ${sel.p===a?'selected':''}>${b}</option>`).join('')}</select>
 <button class="btn" id="nxOk" style="margin-top:16px">Создать</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  const keep=()=>{sel.n=el.querySelector('#nxN').value;sel.p=el.querySelector('#nxP').value};
  el.addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;keep();const d=b.dataset;
   if(d.t)sel.t=d.t;if(d.m)sel.m=sel.m.includes(d.m)?sel.m.filter(x=>x!==d.m):sel.m.concat(d.m);if(d.e)sel.eq=sel.eq.includes(d.e)?sel.eq.filter(x=>x!==d.e):sel.eq.concat(d.e);if(d.l)sel.lv=+d.l;draw()});
  el.querySelector('#nxOk').onclick=()=>{keep();if(!sel.n.trim()){toast('Введи название');return}if(!sel.m.length){toast('Выбери хотя бы одну мышцу');return}
   const e={id:'u'+uid(),n:sel.n.trim(),t:sel.t,eq:sel.eq.length?sel.eq:['none'],m:sel.m,m2:[],lv:sel.lv,p:sel.p,w:sel.eq.includes('db')?'db':sel.eq.includes('bb')?'bb':undefined,custom:true,tips:[],bad:[]};
   if(sel.p==='plank'||sel.p==='jack')e.k='time';if(sel.p==='bike')e.k='cardio';
   S.custom.push(e);save();closeSheet();renderLib();openEx(e.id);toast('Упражнение создано')}});
 draw()}

/* ================= ВОССТАНОВЛЕНИЕ ================= */
let side='front';
$('sideTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;side=b.dataset.side;renderRec()});
function bodySvg(rec,sd){const c=m=>recColor(rec[m]);const E=(m,cx,cy,rx,ry,rot)=>`<ellipse data-m="${m}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${rot?`transform="rotate(${rot} ${cx} ${cy})"`:''} fill="${c(m)}"/>`;const sym=(m,cx,cy,rx,ry,rot)=>E(m,cx,cy,rx,ry,rot)+E(m,200-cx,cy,rx,ry,rot?-rot:0);
 const base=`<g fill="#2b3038"><circle cx="100" cy="34" r="20"/><rect x="91" y="50" width="18" height="16" rx="5"/><path d="M62 70 Q100 58 138 70 L134 178 Q100 190 66 178Z"/><rect x="66" y="170" width="68" height="34" rx="14"/>
 <path d="M60 70 Q48 74 46 92 L40 182 Q46 190 54 184 L64 110Z"/><path d="M140 70 Q152 74 154 92 L160 182 Q154 190 146 184 L136 110Z"/>
 <circle cx="47" cy="194" r="8"/><circle cx="153" cy="194" r="8"/><path d="M68 196 L98 196 L94 372 L74 372Z"/><path d="M102 196 L132 196 L126 372 L106 372Z"/><ellipse cx="82" cy="378" rx="13" ry="6"/><ellipse cx="118" cy="378" rx="13" ry="6"/></g>`;
 let m='';
 if(sd==='front'){m+=`<path data-m="traps" d="M91 62 L72 70 L91 70Z M109 62 L128 70 L109 70Z" fill="${c('traps')}"/>`+sym('shoulders',64,84,13,16)+sym('chest',83,92,17,12)+sym('biceps',55,116,8,17,6)+sym('forearms',48,158,7,20,4)
  +`<rect data-m="abs" x="88" y="108" width="24" height="62" rx="7" fill="${c('abs')}"/><path d="M88 124h24M88 140h24M88 156h24M100 108v62" stroke="#0e1013" stroke-width="1.5" opacity=".5" pointer-events="none"/>`+sym('obliques',77,140,7,22)+sym('quads',84,240,13,38)+sym('calves',84,318,8,26)}
 else{m+=`<path data-m="traps" d="M100 56 L74 72 L100 112 L126 72Z" fill="${c('traps')}"/>`+sym('shoulders',64,84,13,16)+sym('lats',80,124,13,30,8)+sym('triceps',55,114,8,18,6)+sym('forearms',48,158,7,20,4)
  +`<rect data-m="lowback" x="88" y="140" width="24" height="32" rx="7" fill="${c('lowback')}"/>`+sym('glutes',85,192,15,15)+sym('hams',85,244,12,34)+sym('calves',85,310,10,28)}
 return`<svg viewBox="0 0 200 390">${base}${m}</svg>`}
function renderRec(){const rec=recovery();document.querySelectorAll('#sideTabs button').forEach(b=>b.classList.toggle('on',b.dataset.side===side));
 $('bodyMap').innerHTML=bodySvg(rec,side);
 const ms=Object.keys(MUS).sort((a,b)=>rec[a]-rec[b]);
 $('recList').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Мышцы</h2><span class="mut sm">Восстановление</span></div>`+ms.map(m=>`<div class="mrow" data-mu="${m}" style="cursor:pointer"><div class="sp"><div class="row"><span class="sp">${MUS[m].n}</span><b style="color:${recColor(rec[m])}">${rec[m]}%</b><span class="mut">›</span></div><div class="bar"><i style="width:${rec[m]}%;background:${recColor(rec[m])}"></i></div></div></div>`).join('')}
$('bodyMap').addEventListener('click',e=>{const t=e.target.closest('[data-m]');if(t)muscleSheet(t.dataset.m)});
$('recList').addEventListener('click',e=>{const t=e.target.closest('[data-mu]');if(t)muscleSheet(t.dataset.mu)});
$('recGen').onclick=()=>genFresh();
function muscleSheet(m){const rec=recovery();const pop=allEx().filter(e=>e.m.includes(m)).slice(0,6);
 const hist=[];S.hist.slice().reverse().forEach(h=>(h.ex||[]).forEach(e=>{if(EX(e.id).m.includes(m)&&hist.length<5)hist.push({h,e})}));
 sheet(`<div class="row"><div class="sp"><h2 style="margin:0">${MUS[m].n}</h2><div style="font-size:30px;font-weight:800;color:${recColor(rec[m])}">${rec[m]}%</div><div class="mut sm">восстановление · полное за ~${MUS[m].h} ч</div></div></div>
 <button class="btn sec s" id="msFresh" style="margin-top:10px">Отметить как свежую</button>
 <h3 style="margin-top:16px">Упражнения</h3><div class="thumbs" style="gap:10px">${pop.map(e=>`<div style="width:84px;flex:none;cursor:pointer" data-goex="${e.id}"><div class="th" style="width:84px;height:84px">${svgFig(e)}</div><div class="xs" style="margin-top:4px">${esc(e.n)}</div></div>`).join('')}</div>
 ${hist.length?`<h3 style="margin-top:16px">История</h3><div class="list">${hist.map(({h,e})=>`<div class="row"><div class="sp"><div class="sm">${esc(EX(e.id).n)}</div><div class="mut xs">${e.sets.length} подх. × ${e.sets[0].reps}${e.sets[0].w?' × '+num(e.sets[0].w)+' кг':''}</div></div><span class="mut xs">${dshort(h.date)}</span></div>`).join('')}</div>`:''}
 <button class="btn" data-close style="margin-top:14px">Закрыть</button>`,el=>{el.querySelector('#msFresh').onclick=()=>{S.recOv[m]=Date.now();save();closeSheet();renderRec();toast(MUS[m].n+': отмечено как свежая')};
  el.addEventListener('click',e=>{const g=e.target.closest('[data-goex]');if(g){closeSheet();openEx(g.dataset.goex)}})})}

/* генератор тренировки на свежие мышцы */
function genFresh(){const rec=recovery();const fresh=Object.keys(MUS).filter(m=>rec[m]>=85);const eq=S.profile.equip;
 const cand=allEx().filter(e=>e.t!=='cardio'&&e.m.every(m=>fresh.includes(m))&&e.eq.every(x=>eq.includes(x))&&e.lv<=2);
 cand.sort((a,b)=>(S.fav.includes(b.id)-S.fav.includes(a.id))||(!!lastFor(b.id)-!!lastFor(a.id)));
 const used=new Set(),pick=[];for(const e of cand){if(pick.length>=5)break;if(used.has(e.m[0]))continue;used.add(e.m[0]);pick.push(e)}
 if(!pick.length){sheet(`<h2>Всё ещё восстанавливается</h2><div class="mut">Свежих мышц почти нет. Сегодня лучше велотренажёр в лёгком темпе или прогулка.</div><button class="btn" style="margin-top:14px" data-close>Понятно</button>`);return}
 const items=pick.map(e=>newItem(e.id));const c={id:uid(),name:'На свежие мышцы',items};
 sheet(`<h2>⚡ Тренировка на свежие мышцы</h2><div class="mut sm">${fresh.length} из ${Object.keys(MUS).length} мышц восстановились. Подобрал под твоё оборудование:</div>${cxCard(c)}<div class="list" style="margin-top:8px">${items.map(i=>`<div><b>${esc(EX(i.ex).n)}</b> <span class="mut sm">${itemLine(i)}</span></div>`).join('')}</div>
 <button class="btn" id="gGo" style="margin-top:14px">▶ Начать</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="gSave">Сохранить</button><button class="btn sec" id="gAgain">Другой вариант</button></div>`,el=>{
  el.querySelector('#gGo').onclick=()=>{closeSheet();startItems(c.name,c.items,null)};
  el.querySelector('#gSave').onclick=()=>{S.cx.push(c);save();closeSheet();toast('Сохранено в «Мои комплексы»');render()};
  el.querySelector('#gAgain').onclick=()=>{cand.sort(()=>Math.random()-.5);const u=new Set(),p=[];for(const e of cand){if(p.length>=5)break;if(u.has(e.m[0]))continue;u.add(e.m[0]);p.push(e)}c.items=p.map(e=>newItem(e.id));
   closeSheet();setTimeout(()=>{sheet('<div></div>');genShow(c,fresh)},0)}})}
function genShow(c,fresh){sheet(`<h2>⚡ Другой вариант</h2>${cxCard(c)}<div class="list" style="margin-top:8px">${c.items.map(i=>`<div><b>${esc(EX(i.ex).n)}</b> <span class="mut sm">${itemLine(i)}</span></div>`).join('')}</div><button class="btn" id="gGo" style="margin-top:14px">▶ Начать</button><button class="btn sec" id="gSave" style="margin-top:10px">Сохранить</button>`,el=>{
 el.querySelector('#gGo').onclick=()=>{closeSheet();startItems(c.name,c.items,null)};el.querySelector('#gSave').onclick=()=>{S.cx.push(c);save();closeSheet();toast('Сохранено');render()}})}

/* ================= АККАУНТ ================= */
const GOALS={lose:'Похудеть',muscle:'Набрать мышцы',keep:'Поддерживать форму',strength:'Стать сильнее'};
const MKEYS={weight:['Вес','кг'],fat:['Жир в теле','%'],chest:['Грудь','см'],waist:['Талия','см'],hips:['Бёдра','см'],arm:['Бицепс','см']};
let mKey='weight';
function renderMe(){const p=S.profile;const w=curWeight();
 $('profBox').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Профиль</h2><button class="pill acc" id="profEdit">Изменить</button></div>
 <div class="row" style="margin-top:12px"><div style="width:52px;height:52px;border-radius:26px;background:var(--acc);color:#111;display:grid;place-items:center;font-size:22px;font-weight:800">${esc((p.name||'?')[0])}</div><div><h2 style="margin:0">${esc(p.name)}</h2><div class="mut sm">${p.age} лет · ${p.height} см${w&&p.height?' · ИМТ '+num((w/(p.height/100)**2).toFixed(1)):''}</div></div></div>
 <div class="grid3" style="margin-top:14px;text-align:center"><div><b>${GOALS[p.goal]}</b><div class="mut xs">цель</div></div><div><b>${w?num(w)+' кг':'—'}</b><div class="mut xs">вес</div></div><div><b>${p.freq}/нед</b><div class="mut xs">тренировок</div></div></div>`;
 $('profEdit').onclick=editProfile;
 $('coachBox2').innerHTML=coachCard(true);
 const st=streaks();const wd=weekDates();const td=today();
 $('calBox').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Календарь</h2><span class="pill acc">🔥 Серия: ${st.cur} нед.</span></div>
 <div class="wk" style="margin-top:12px">${wd.map((d,i)=>{const h=doneOn(d);const mins=Math.round(h.reduce((a,x)=>a+(x.dur||0),0)/60);return`<div>${DAYN[i]}<i class="${h.length?'s':''} ${d===td?'t':''}">${h.length?'✓':+d.slice(8)}</i><span class="xs">${h.length?mins+' мин':''}</span></div>`}).join('')}</div>
 <div class="row sm" style="margin-top:10px"><span class="sp mut">Цель недели</span><b>${st.thisWeek} / ${p.freq}</b></div><div class="bar"><i style="width:${Math.min(100,st.thisWeek/p.freq*100)}%;background:var(--ok)"></i></div><div class="mut xs" style="margin-top:6px">Рекорд серии: ${st.best} нед.</div>`;
 const T=totals();const x=Object.assign({bestStreak:st.best},T);const got=ACH.filter(a=>a.f(S,x));
 $('achBox').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Достижения</h2><span class="mut sm">${got.length} из ${ACH.length}</span></div>
 <div class="grid3" style="margin:12px 0;text-align:center"><div class="stat" style="background:var(--card2)"><b>🔥 ${st.cur}</b><span class="mut xs">серия недель</span></div><div class="stat" style="background:var(--card2)"><b>${S.hist.length}</b><span class="mut xs">тренировок</span></div><div class="stat" style="background:var(--card2)"><b>${Math.round(T.bikeMin)}</b><span class="mut xs">мин на велике</span></div></div>
 <div class="ach">${ACH.map(a=>`<div class="${got.includes(a)?'':'no'}" data-ach="${a.id}"><b>${a.ico}</b>${esc(a.n)}</div>`).join('')}</div>`;
 /* замеры */
 const ms=S.meas.filter(m=>m[mKey]!=null);const [mn,mu]=MKEYS[mKey];
 let mh=`<div class="row"><h2 class="sp" style="margin:0">Замеры</h2><button class="btn s" id="measAdd">+ Записать</button></div><div class="chips" style="margin:12px 0">${Object.entries(MKEYS).map(([k,v])=>`<button class="chip ${k===mKey?'on':''}" data-mk="${k}">${v[0]}</button>`).join('')}</div>`;
 mh+=chart(ms.slice(-30).map(m=>({d:m.date,v:m[mKey]})),mKey==='weight'?'#7cc4ff':'#c8f04a',mu);
 if(ms.length>1){const ch=ms[ms.length-1][mKey]-ms[0][mKey];mh+=`<div class="mut sm">С ${dshort(ms[0].date)}: <b style="color:${ch<=0?'var(--ok)':'var(--warn)'}">${ch>0?'+':''}${num(ch.toFixed(1))} ${mu}</b></div>`}
 $('measBox').innerHTML=mh;
 $('measAdd').onclick=addMeas;
 renderCloud();
 /* завершённые */
 const hs=S.hist.slice().reverse().slice(0,10);
 $('doneBox').innerHTML=`<h2>Завершённые тренировки</h2>${hs.length?'<div class="list">'+hs.map((h,k)=>`<div><div class="row"><div class="sp"><b>${esc(h.title)}</b><div class="mut xs">${DAYN[dow(h.date)]}, ${dshort(h.date)} · ${Math.round((h.dur||0)/60)} мин</div></div><button class="btn s out" data-rep="${S.hist.length-1-k}">↻ Повторить</button></div><div class="mut sm" style="margin-top:4px">${(h.ex||[]).map(e=>{const E=EX(e.id);const k2=kindOf(E);return esc(E.n)+': '+e.sets.map(s=>s.reps+(k2==='time'?' с':k2==='cardio'?' мин':'')+(s.w?'×'+num(s.w):'')).join(', ')}).join('<br>')}</div></div>`).join('')+'</div>':'<div class="mut">Здесь появятся твои тренировки.</div>'}`}
$('measBox').addEventListener('click',e=>{const b=e.target.closest('[data-mk]');if(b){mKey=b.dataset.mk;renderMe()}});
$('achBox').addEventListener('click',e=>{const b=e.target.closest('[data-ach]');if(!b)return;const a=ACH.find(x=>x.id===b.dataset.ach);toast(a.ico+' '+a.n+': '+a.d)});
$('doneBox').addEventListener('click',e=>{const b=e.target.closest('[data-rep]');if(!b)return;const h=S.hist[+b.dataset.rep];
 startItems(h.title,h.ex.map(e=>({ex:e.id,sets:Math.max(1,e.sets.length),reps:e.target||e.sets[0].reps,w:Math.max(0,...e.sets.map(s=>s.w||0)),rest:90})),h.cx||null)});
function editProfile(){const p=S.profile;
 sheet(`<h2>Профиль</h2><label class="f">Имя</label><input id="pN" value="${esc(p.name)}">
 <div class="grid2"><div><label class="f">Возраст</label><input id="pA" type="number" inputmode="numeric" value="${p.age}"></div><div><label class="f">Рост, см</label><input id="pH" type="number" inputmode="numeric" value="${p.height}"></div></div>
 <label class="f">Цель</label><select id="pG">${Object.entries(GOALS).map(([a,b])=>`<option value="${a}" ${p.goal===a?'selected':''}>${b}</option>`).join('')}</select>
 <label class="f">Тренировок в неделю (цель)</label><select id="pF">${[1,2,3,4,5,6,7].map(n=>`<option ${p.freq===n?'selected':''}>${n}</option>`).join('')}</select>
 <label class="f">Моё оборудование</label><div class="row wrapf" style="gap:6px" id="pE">${Object.entries(EQUIP).map(([a,b])=>`<button class="chip ${p.equip.includes(a)?'on':''}" data-e="${a}">${b}</button>`).join('')}</div>
 <button class="btn" id="pOk" style="margin-top:16px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 const eq=new Set(p.equip);el.querySelector('#pE').onclick=e=>{const b=e.target.closest('[data-e]');if(!b)return;eq.has(b.dataset.e)?eq.delete(b.dataset.e):eq.add(b.dataset.e);b.classList.toggle('on')};
 el.querySelector('#pOk').onclick=()=>{p.name=el.querySelector('#pN').value.trim()||p.name;p.age=+el.querySelector('#pA').value||p.age;p.height=+el.querySelector('#pH').value||p.height;p.goal=el.querySelector('#pG').value;p.freq=+el.querySelector('#pF').value;p.equip=[...eq];save();closeSheet();render();toast('Профиль сохранён')}})}
function addMeas(){const last={};S.meas.forEach(m=>Object.keys(MKEYS).forEach(k=>{if(m[k]!=null)last[k]=m[k]}));
 sheet(`<h2>Замеры сегодня</h2><div class="mut sm">Заполни только то, что измерил. Вес лучше утром натощак.</div><div class="grid2">${Object.entries(MKEYS).map(([k,[n,u]])=>`<div><label class="f">${n}, ${u}</label><input data-k="${k}" type="number" inputmode="decimal" step="0.1" placeholder="${last[k]!=null?num(last[k]):''}"></div>`).join('')}</div>
 <button class="btn" id="mOk" style="margin-top:16px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#mOk').onclick=()=>{const d=today();let rec=S.meas.find(m=>m.date===d);const add=!rec;rec=rec||{date:d};let any=false;
  el.querySelectorAll('[data-k]').forEach(i=>{const v=parseFloat(String(i.value).replace(',','.'));if(v>0&&v<400){rec[i.dataset.k]=Math.round(v*10)/10;any=true}});
  if(!any){toast('Введи хотя бы одно значение');return}if(add)S.meas.push(rec);S.meas.sort((a,b)=>a.date<b.date?-1:1);save();closeSheet();renderMe();toast('Записано')}})}
function chart(pts,color,unit){if(pts.length<2)return`<div class="mut sm" style="padding:14px 0">${pts.length?'Нужна ещё хотя бы одна запись для графика. Сейчас: '+num(pts[0].v)+' '+unit:'Пока нет данных'}</div>`;
 const W=600,H=170,P=30;const vs=pts.map(p=>p.v);let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<1){hi+=.5;lo-=.5}
 const x=i=>P+i*(W-2*P)/(pts.length-1),y=v=>H-26-(v-lo)/(hi-lo)*(H-56);
 const d=pts.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+','+y(p.v).toFixed(1)).join('');
 return`<svg class="chart" viewBox="0 0 ${W} ${H}"><path d="${d}L${x(pts.length-1)},${H-26}L${x(0)},${H-26}Z" fill="${color}" opacity=".12"/><path d="${d}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linejoin="round"/>${pts.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.v)}" r="5" fill="${color}"/>`).join('')}<text x="${W-P}" y="${Math.max(20,y(pts[pts.length-1].v)-12)}" fill="#eef0f3" font-size="22" font-weight="700" text-anchor="end">${num(pts[pts.length-1].v)} ${unit}</text><text x="${P}" y="${H-4}" fill="#8b929c" font-size="18">${dshort(pts[0].d)}</text><text x="${W-P}" y="${H-4}" fill="#8b929c" font-size="18" text-anchor="end">${dshort(pts[pts.length-1].d)}</text></svg>`}
$('exp').onclick=()=>{const blob=new Blob([JSON.stringify(S)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='podhod-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();toast('Копия сохранена в «Загрузки»')};
$('imp').onclick=()=>$('impFile').click();
$('impFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d.hist)throw 0;if(await ask('Заменить текущие данные загруженной копией?','Заменить')){if(d.plan&&!d.cx){const n=defaults();migrate(d,n);S=n}else S=d;S.active=null;save();render();toast('Загружено')}}catch(x){toast('Это не файл копии Подхода')}e.target.value=''};

/* достижения: уведомление о новых */
function checkAch(){try{const st=streaks();const x=Object.assign({bestStreak:st.best},totals());const got=ACH.filter(a=>a.f(S,x)).map(a=>a.id);const nw=got.filter(id=>!S.flags.ach.includes(id));
 if(nw.length){S.flags.ach=got;localStorage.setItem(KEY,JSON.stringify(S));const a=ACH.find(q=>q.id===nw[0]);setTimeout(()=>{toast('🏆 Новое достижение: '+a.n);beep(2,1175,.12)},600)}}catch(e){}}

/* ================= ПРОВЕДЕНИЕ ТРЕНИРОВКИ ================= */
let woTimer=null;
function startCx(id){const c=S.cx.find(x=>x.id===id);if(!c)return;if(!c.items.length){toast('В комплексе нет упражнений');editCx(id);return}startItems(c.name,c.items,c.id)}
async function startItems(title,items,cxId){if(S.active&&!(await ask('Уже идёт тренировка «'+esc(S.active.title)+'». Начать новую?','Начать новую','Продолжить старую'))){openWorkout();return}
 S.active={date:today(),cx:cxId,title,start:Date.now(),ex:items.map(i=>{const E=EX(i.ex);const k=kindOf(E);return{id:i.ex,kind:k,rest:i.rest,target:i.reps,sets:[...Array(k==='cardio'?1:i.sets)].map(()=>({reps:i.reps,w:i.w,done:false}))}})};
 save();beep(1,660,.01);openWorkout()}
function openWorkout(){openFull('wo');wake(true);renderWo();clearInterval(woTimer);woTimer=setInterval(()=>{if(S.active&&$('woClock'))$('woClock').textContent=fmt((Date.now()-S.active.start)/1000)},1000)}
function closeWorkout(){clearInterval(woTimer);closeFull('wo')}
function nextSet(){for(let i=0;i<S.active.ex.length;i++){const j=S.active.ex[i].sets.findIndex(s=>!s.done);if(j>=0)return[i,j]}return null}
function renderWo(){const a=S.active;if(!a)return;const nx=nextSet();
 const dn=a.ex.reduce((x,e)=>x+e.sets.filter(s=>s.done).length,0),all=a.ex.reduce((x,e)=>x+e.sets.length,0);
 $('wo').innerHTML=`<div class="topbar"><button class="ib" id="woClose">⌄</button><h2>${esc(a.title)}</h2><span class="pill" id="woClock">${fmt((Date.now()-a.start)/1000)}</span></div><div class="wrap" style="padding-top:0">
 <div class="mut sm">${dn} из ${all} подходов · нажми на подход, чтобы отметить</div><div class="bar" style="margin:8px 0 4px"><i style="width:${all?dn/all*100:0}%;background:var(--acc)"></i></div>
 ${a.ex.map((e,i)=>{const E=EX(e.id);const u=unitOf(e.kind);return`<div class="card"><div class="row"><div class="th" data-ex="${E.id}" style="cursor:pointer">${svgFig(E)}</div><div class="sp" data-ex="${E.id}" style="cursor:pointer"><h3>${esc(E.n)}</h3><div class="mut sm">${e.kind==='cardio'?e.target+' мин':e.sets.length+'×'+e.target+(u?' '+u:'')+(e.kind==='reps'?' · '+kg(e.sets[0].w):'')}</div></div>${E.chk?`<button class="pill" data-act="check" data-id="${E.chk}">📷</button>`:''}</div>
 ${e.kind==='cardio'?(e.sets[0].done?`<div class="tip up">✓ ${e.sets[0].reps} мин${e.km?' · '+num(e.km)+' км':''}</div>`:`<button class="btn out" style="margin-top:12px" data-bike="${i}">▶ Запустить таймер велотренажёра</button>`):
 `<div class="sets">${e.sets.map((s,j)=>`<button class="set ${s.done?(s.reps>=e.target?'ok':'part'):''} ${nx&&nx[0]===i&&nx[1]===j?'next':''}" data-i="${i}" data-j="${j}"><b>${s.reps}${u?'<small> '+u+'</small>':''}</b>${s.w?num(s.w)+' кг':e.kind==='time'?'▶':'×'}</button>`).join('')}<button class="set" data-add="${i}"><b>+</b>подход</button></div>`}</div>`}).join('')}
 <button class="btn sec" id="woAddEx">+ Упражнение</button>
 <button class="btn" id="woFinish" style="margin:10px 0 24px">${nx?'Закончить досрочно':'Закончить тренировку ✓'}</button></div>`;
 $('woClose').onclick=closeWorkout;
 $('woFinish').onclick=finishWorkout;
 $('woAddEx').onclick=()=>openPicker(ids=>{ids.forEach(id=>{const i=newItem(id);const k=kindOf(EX(id));S.active.ex.push({id,kind:k,rest:i.rest,target:i.reps,sets:[...Array(k==='cardio'?1:i.sets)].map(()=>({reps:i.reps,w:i.w,done:false}))})});save();renderWo()});
 $('wo').querySelector('.wrap').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.add!=null){const E=S.active.ex[+b.dataset.add];const l=E.sets[E.sets.length-1];E.sets.push({reps:l.reps,w:l.w,done:false});save();renderWo()}
  else if(b.dataset.bike!=null)openBike(+b.dataset.bike);
  else if(b.dataset.i!=null)openSet(+b.dataset.i,+b.dataset.j)})}
let ed=null;
function openSet(i,j){const E=S.active.ex[i],s=E.sets[j];const X=EX(E.id);ed={i,j,reps:s.reps,w:s.w};const isT=E.kind==='time';
 sheet(`<h2>${esc(X.n)} · подход ${j+1}</h2>
 <div class="row" style="justify-content:space-between;margin:14px 0"><span class="mut">${isT?'Секунды':'Повторы'}</span><div class="step"><button data-d="-1" data-k="reps">−</button><output id="seReps">${ed.reps}</output><button data-d="1" data-k="reps">+</button></div></div>
 ${E.kind==='reps'?`<div class="row" style="justify-content:space-between;margin:14px 0"><span class="mut">Вес, кг</span><div class="step"><button data-d="-1" data-k="w">−</button><output id="seW">${num(ed.w)}</output><button data-d="1" data-k="w">+</button></div></div>`:''}
 ${isT?'<button class="btn out" id="seTimer">▶ Запустить таймер</button>':''}
 <button class="btn" id="seOk" style="margin-top:10px">Подход сделан</button>
 <div class="grid2" style="margin-top:10px">${s.done?'<button class="btn sec" id="seUndo">Не сделан</button>':'<button class="btn sec" id="seDel">Удалить подход</button>'}<button class="btn sec" data-close>Отмена</button></div>`,el=>{
 el.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;const d=+b.dataset.d;
  if(b.dataset.k==='reps'){ed.reps=Math.max(0,ed.reps+d*(isT?5:1));el.querySelector('#seReps').textContent=ed.reps}
  else{const st=X.eq.includes('bb')?1.25:.5;ed.w=Math.max(0,+(ed.w+d*st).toFixed(2));el.querySelector('#seW').textContent=num(ed.w)}});
 el.querySelector('#seOk').onclick=()=>doneSet(false);
 if(el.querySelector('#seTimer'))el.querySelector('#seTimer').onclick=()=>{closeSheet();runTimer(ed.reps,X.n,()=>doneSet(false))};
 if(el.querySelector('#seUndo'))el.querySelector('#seUndo').onclick=()=>{s.done=false;save();closeSheet();renderWo()};
 if(el.querySelector('#seDel'))el.querySelector('#seDel').onclick=()=>{if(E.sets.length>1)E.sets.splice(j,1);save();closeSheet();renderWo()}})}
function doneSet(){const E=S.active.ex[ed.i];const s=E.sets[ed.j];const was=s.done;s.reps=ed.reps;s.w=ed.w;s.done=true;
 E.sets.forEach((x,k)=>{if(k>ed.j&&!x.done)x.w=ed.w});save();closeSheet();renderWo();
 if(!was){const nx=nextSet();if(nx){const n=S.active.ex[nx[0]];if(E.rest>0)startRest(E.rest,`Дальше: ${EX(n.id).n}, подход ${nx[1]+1}`)}else{beep(3,988);buzz([200,100,200]);toast('Все подходы сделаны! Нажми «Закончить»')}}}
async function finishWorkout(){const a=S.active;if(!a)return;
 if(!a.ex.some(e=>e.sets.some(s=>s.done))){if(await ask('Ни одного подхода не отмечено. Отменить тренировку?','Отменить тренировку','Продолжить')){S.active=null;save();stopRest();closeWorkout();wake(false)}return}
 const rec={date:a.date,ts:Date.now(),cx:a.cx,title:a.title,dur:Math.round((Date.now()-a.start)/1000),ex:a.ex.map(e=>({id:e.id,kind:e.kind,target:e.target,km:e.km,full:e.sets.every(s=>s.done&&s.reps>=e.target),sets:e.sets.filter(s=>s.done).map(s=>({reps:s.reps,w:s.w}))})).filter(e=>e.sets.length)};
 S.hist.push(rec);S.active=null;save();stopRest();closeWorkout();wake(false);
 const c=S.cx.find(x=>x.id===rec.cx);const ups=c?c.items.map(i=>({i,sg:suggestion(i)})).filter(x=>x.sg&&x.sg.up):[];
 if(ups.length&&await ask('Отличная тренировка! 💪<br><span class="mut sm" style="font-weight:400">Всё сделано чисто, можно прибавить вес:<br>'+ups.map(x=>`${esc(EX(x.i.ex).n)}: ${kg(x.i.w)} → ${kg(x.sg.nw)}`).join('<br>')+'</span>','Прибавить в комплексе','Пока оставить')){ups.forEach(x=>x.i.w=x.sg.nw);save();render();toast('Комплекс обновлён')}
 else toast(`Тренировка сохранена: ${Math.round(rec.dur/60)} мин 💪`)}

/* таймер отдыха и таймер подхода на время */
let rest={end:0,total:0,t:null,cb:null};
function startRest(sec,next){runTimer(sec,'Отдых',null,next)}
function runTimer(sec,title,cb,next){rest.total=sec;rest.end=Date.now()+sec*1000;rest.warned=false;rest.cb=cb;$('rTitle').textContent=title;$('rNext').textContent=next||'';$('rSkip').textContent=cb?'Готово':'Дальше';
 $('rArc').style.stroke=cb?'#7cc4ff':'#c8f04a';$('rest').classList.add('on');clearInterval(rest.t);rest.t=setInterval(tickRest,250);tickRest();if(cb)beep(1,660,.1)}
function tickRest(){const left=(rest.end-Date.now())/1000;$('rLeft').textContent=fmt(Math.ceil(left));$('rArc').style.strokeDashoffset=615.8*(1-Math.max(0,left)/rest.total);
 if(left<=3.2&&!rest.warned){rest.warned=true;beep(1,660,.12)}
 if(left<=0){const cb=rest.cb;stopRest();beep(3,988);buzz([300,120,300]);if(cb)cb();else toast('Отдых закончен, следующий подход!')}}
function stopRest(){clearInterval(rest.t);$('rest').classList.remove('on')}
$('rSkip').onclick=()=>{const cb=rest.cb;stopRest();if(cb)cb()};
$('rPlus').onclick=()=>{rest.end+=15000;rest.total+=15;tickRest()};
$('rMinus').onclick=()=>{rest.end-=15000;tickRest()};

/* велотренажёр */
const bike={mode:'int',run:false,start:0,paused:0,phases:[],t:null,idx:-1,item:null,min:35};
function bikePhases(mode,min){if(mode==='even')return[{n:'Разминка',s:300,c:'#7cc4ff',h:'лёгкий темп'},{n:'Ровный темп',s:Math.max(5,min-10)*60,c:'#c8f04a',h:'чуть запыхался, но можешь говорить'},{n:'Заминка',s:300,c:'#7cc4ff',h:'медленно'}];
 const rounds=Math.max(3,Math.floor((min-10)/3));const p=[{n:'Разминка',s:300,c:'#7cc4ff',h:'лёгкий темп'}];
 for(let i=0;i<rounds;i++){p.push({n:`Быстро ${i+1}/${rounds}`,s:60,c:'#ef4444',h:'выше сопротивление или каденс'});p.push({n:'Спокойно',s:120,c:'#c8f04a',h:'восстанови дыхание'})}
 p.push({n:'Заминка',s:300,c:'#7cc4ff',h:'медленно'});return p}
function openBike(i){bike.item=i;bike.min=S.active.ex[i].target||35;$('bk').classList.add('on');if(!bike.run)setBikeMode(bike.mode);wake(true)}
function setBikeMode(m){if(bike.run)return;bike.mode=m;bike.phases=bikePhases(m,bike.min);
 $('bkModes').innerHTML=[['int','Интервалы'],['even','Ровный темп']].map(([k,t])=>`<button class="btn s ${k===m?'':'sec'}" data-m="${k}">${t}</button>`).join('');
 const tot=bike.phases.reduce((a,x)=>a+x.s,0);$('bkTotal').textContent=fmt(tot);$('bkLeft').textContent=fmt(tot);$('bkPhase').textContent='Готов?';$('bkPhase').style.color='';$('bkNext').textContent='';
 $('bkPlan').innerHTML=(m==='int'?'<b>Интервалы.</b> Сжигают больше за то же время. ':'<b>Ровный темп.</b> Проще для суставов и в первые недели. ')+'Пульс в рабочей части примерно 120–150.';$('bkArc').style.strokeDashoffset=0;$('bkGo').textContent='Старт'}
$('bkModes').addEventListener('click',e=>{const b=e.target.closest('button');if(b)setBikeMode(b.dataset.m)});
$('bkGo').onclick=()=>{if(!bike.run){bike.run=true;bike.start=Date.now()-bike.paused*1000;bike.idx=-1;beep(1,660);clearInterval(bike.t);bike.t=setInterval(tickBike,300);$('bkGo').textContent='Пауза';tickBike()}
 else{bike.run=false;clearInterval(bike.t);bike.paused=(Date.now()-bike.start)/1000;$('bkGo').textContent='Продолжить';$('bkPhase').textContent='Пауза'}};
function tickBike(){const el=(Date.now()-bike.start)/1000;let acc=0,i=0;for(;i<bike.phases.length;i++){if(el<acc+bike.phases[i].s)break;acc+=bike.phases[i].s}
 if(i>=bike.phases.length){finishBike(true);return}
 const ph=bike.phases[i];if(i!==bike.idx){if(bike.idx>=0){beep(ph.c==='#ef4444'?3:2,ph.c==='#ef4444'?1046:784);buzz([250,100,250])}bike.idx=i}
 const left=acc+ph.s-el;$('bkPhase').textContent=ph.n;$('bkPhase').style.color=ph.c;$('bkLeft').textContent=fmt(Math.ceil(left));$('bkArc').style.stroke=ph.c;$('bkArc').style.strokeDashoffset=615.8*(1-left/ph.s);
 const nx=bike.phases[i+1];$('bkNext').textContent=ph.h+(nx?' · дальше: '+nx.n.toLowerCase():'');
 $('bkTotal').textContent='осталось '+fmt(bike.phases.reduce((a,x)=>a+x.s,0)-el)}
function finishBike(auto){const el=bike.run?(Date.now()-bike.start)/1000:bike.paused;clearInterval(bike.t);bike.run=false;bike.paused=0;
 if(el>=60&&S.active&&S.active.ex[bike.item]){const e=S.active.ex[bike.item];e.sets[0].reps=Math.max(1,Math.round(el/60));e.sets[0].done=true;const km=parseFloat(String($('bkKm').value).replace(',','.'));if(km>0)e.km=km;save();toast(`Велик: ${Math.round(el/60)} мин 🚴`)}
 if(auto){beep(4,988);buzz([400,150,400])}
 $('bkKm').value='';$('bk').classList.remove('on');setBikeMode(bike.mode);renderWo();
 if(S.active&&!nextSet())setTimeout(()=>finishWorkout(),300)}
$('bkEnd').onclick=()=>finishBike(false);
$('bkClose').onclick=()=>{$('bk').classList.remove('on');renderWo()};

/* проверка техники */
function openCheck(id){try{localStorage.setItem('fitai-ex',id)}catch(e){}S.flags.checked=true;save();location.href=CHECK_URL}

/* кнопка «Назад» на Android */
try{const A=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
 if(A)A.addListener('backButton',()=>{
  if($('sheet').classList.contains('on')){closeSheet();return}
  if($('rest').classList.contains('on')){$('rSkip').click();return}
  if($('bk').classList.contains('on')){$('bk').classList.remove('on');renderWo();return}
  for(const id of ['pick','exd','cxe','wo'])if($(id).classList.contains('on')){if(id==='wo')closeWorkout();else if(id==='cxe')$('cxeBack').click();else closeFull(id);return}
  if(view!=='home'){show('home');return}
  A.minimizeApp?A.minimizeApp():A.exitApp()})}catch(e){}

/* ================= ОБЛАКО: синхронизация и ИИ ================= */
const md=t=>esc(t).replace(/^#{1,4}\s*(.+)$/gm,"<b>$1</b>").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");
const syncOn=()=>!!(S.sync&&S.sync.url&&S.sync.token);
const apiUrl=p=>S.sync.url.replace(/\/+$/,'')+p;
async function api(path,opt={}){const r=await fetch(apiUrl(path),{...opt,headers:{'Authorization':'Bearer '+S.sync.token,'Content-Type':'application/json',...(opt.headers||{})}});
 let b=null;try{b=await r.json()}catch(e){}return{status:r.status,body:b}}
function forServer(){const o=clone(S);delete o.sync;delete o.active;delete o.dirty;return o}
function keyH(h){return h.ts?String(h.ts):h.date+'|'+h.title}
function merge(server,local){const m=clone(server);
 const hs=new Map();(server.hist||[]).forEach(h=>hs.set(keyH(h),h));(local.hist||[]).forEach(h=>{if(!hs.has(keyH(h)))hs.set(keyH(h),h)});
 m.hist=[...hs.values()].sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)));
 const ms=new Map();(server.meas||[]).forEach(x=>ms.set(x.date,{...x}));(local.meas||[]).forEach(x=>ms.set(x.date,{...(ms.get(x.date)||{}),...x}));
 m.meas=[...ms.values()].sort((a,b)=>a.date<b.date?-1:1);
 m.fav=[...new Set((server.fav||[]).concat(local.fav||[]))];
 const cs=new Map();(local.custom||[]).forEach(e=>cs.set(e.id,e));(server.custom||[]).forEach(e=>cs.set(e.id,e));m.custom=[...cs.values()];
 m.notes={...(local.notes||{}),...(server.notes||{})};
 m.flags={...(local.flags||{}),...(server.flags||{})};
 return m}
function adopt(st,updated){const keep={sync:S.sync,active:S.active};S=Object.assign(defaults(),st,keep);S.sync.base=updated;S.updated=updated;S.dirty=false;
 try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
let pushT=null,syncBusy=false,syncMsg='';
function schedulePush(){if(!syncOn())return;clearTimeout(pushT);pushT=setTimeout(()=>push(),2500)}
async function push(force){if(!syncOn()||syncBusy)return;syncBusy=true;
 try{const r=await api('/api/state',{method:'PUT',body:JSON.stringify({state:forServer(),base:S.sync.base||0,force:!!force})});
  if(r.status===409&&r.body&&r.body.state){const m=merge(r.body.state,forServer());const keep={sync:S.sync,active:S.active};S=Object.assign(defaults(),m,keep);S.sync.base=r.body.updated;syncBusy=false;return push(true)}
  if(r.status===200){S.sync.base=r.body.updated;S.dirty=false;localStorage.setItem(KEY,JSON.stringify(S));syncMsg='Синхронизировано '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}
  else syncMsg=r.status===401?'Неверный токен':'Ошибка сервера '+r.status}
 catch(e){syncMsg='Нет связи с сервером'}finally{syncBusy=false}updSync()}
async function pull(){if(!syncOn())return;
 try{const r=await api('/api/state');if(r.status!==200){syncMsg=r.status===401?'Неверный токен':'Ошибка сервера '+r.status;updSync();return}
  const {state,updated}=r.body;
  if(!state){await push(true);return}
  if(updated>(S.sync.base||0)){if(S.dirty){const m=merge(state,forServer());adopt(m,updated);S.dirty=true;await push(true)}else adopt(state,updated);render();
   if(S.coachNote&&S.coachNote.ts>(S.flags.noteSeen||0)){S.flags.noteSeen=S.coachNote.ts;localStorage.setItem(KEY,JSON.stringify(S));toast('✦ Новое сообщение от тренера')}}
  else if(S.dirty)await push();
  syncMsg=syncMsg||'Синхронизировано'}catch(e){syncMsg='Нет связи с сервером'}updSync()}
function updSync(){const e=$('syncStatus');if(e)e.textContent=syncMsg||(syncOn()?'Подключено':'Не подключено')}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pull()});

function renderCloud(){const on=syncOn();const box=$('cloudBox');if(!box)return;
 box.innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Облако и ИИ</h2><span class="pill ${on?'acc':''}" id="syncStatus">${esc(syncMsg||(on?'Подключено':'Не подключено'))}</span></div>
 <div class="mut sm" style="margin-top:6px">Твой сервер хранит данные в базе, даёт Claude доступ к тренировкам (MCP) и включает ИИ-анализ.</div>
 <label class="f">Адрес сервера</label><input id="cUrl" placeholder="https://podhod.….workers.dev" value="${esc(S.sync.url)}" autocapitalize="off" autocorrect="off">
 <label class="f">Секретный токен</label><input id="cTok" type="password" value="${esc(S.sync.token)}" autocapitalize="off" autocorrect="off">
 <div class="grid2" style="margin-top:12px"><button class="btn" id="cSave">${on?'Сохранить':'Подключить'}</button><button class="btn sec" id="cNow" ${on?'':'disabled'}>Синхр. сейчас</button></div>
 ${on?`<div class="tip" style="word-break:break-all">Адрес MCP для Claude (Настройки → Коннекторы → Добавить свой):<br><b>${esc(apiUrl('/mcp/'+S.sync.token))}</b></div><button class="btn sec s" id="cCopy" style="margin-top:8px">Скопировать адрес MCP</button>`:''}`;
 $('cSave').onclick=async()=>{S.sync.url=$('cUrl').value.trim();S.sync.token=$('cTok').value.trim();if(S.sync.url&&!/^https:\/\//.test(S.sync.url)){toast('Адрес должен начинаться с https://');return}
  S.sync.base=0;localStorage.setItem(KEY,JSON.stringify(S));syncMsg='Подключаю…';renderCloud();await pull();renderCloud()};
 $('cNow').onclick=async()=>{syncMsg='Синхронизирую…';updSync();await pull();if(S.dirty)await push();renderCloud()};
 if($('cCopy'))$('cCopy').onclick=async()=>{try{await navigator.clipboard.writeText(apiUrl('/mcp/'+S.sync.token));toast('Скопировано')}catch(e){toast('Не получилось скопировать, выдели адрес вручную')}}}

/* ИИ-кнопки */
document.addEventListener('click',e=>{const b=e.target.closest('[data-ai]');if(!b)return;
 if(!syncOn()){sheet(`<h2>Нужен сервер</h2><div class="mut">ИИ-анализ работает через твой сервер. Подключи его в разделе «Аккаунт» → «Облако и ИИ».</div><button class="btn" style="margin-top:14px" id="goAcc">Открыть</button>`,el=>el.querySelector('#goAcc').onclick=()=>{closeSheet();show('me');setTimeout(()=>$('cloudBox').scrollIntoView({behavior:'smooth'}),100)});return}
 const mode=b.dataset.ai;
 if(mode==='analyze')return aiRun('analyze');
 sheet(`<h2>${mode==='plan'?'📋 Составить план':'💬 Спросить тренера'}</h2><textarea id="aiQ" placeholder="${mode==='plan'?'Пожелания (необязательно): например, 4 тренировки, без становой, упор на живот':'Например: почему не уходит вес? что есть после тренировки?'}"></textarea><button class="btn" id="aiGo" style="margin-top:12px">Отправить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  el.querySelector('#aiGo').onclick=()=>{const q=el.querySelector('#aiQ').value.trim();if(mode==='ask'&&!q){toast('Напиши вопрос');return}aiRun(mode,q)}})});
async function aiRun(mode,q){if(S.dirty)await push();
 sheet(`<div style="text-align:center;padding:30px 0"><div style="font-size:40px">🤖</div><h2>Тренер думает…</h2><div class="mut sm">Обычно 20–60 секунд</div></div>`);
 let r;try{r=await api('/api/ai',{method:'POST',body:JSON.stringify({mode,question:q||''})})}catch(e){r={status:0,body:{message:'Нет связи с сервером'}}}
 if(r.status!==200){sheet(`<h2>Не получилось</h2><div class="mut">${esc((r.body&&r.body.message)||'Ошибка '+r.status)}</div><button class="btn" data-close style="margin-top:14px">Закрыть</button>`);return}
 const d=r.body;
 if(mode==='plan'&&d.plan){const p=d.plan;
  sheet(`<h2>📋 Новый план</h2><div class="sm" style="white-space:pre-wrap">${esc(p.summary)}</div>${p.complexes.map(c=>`<div class="card" style="background:var(--card2)"><div class="row"><h3 class="sp">${esc(c.name)}</h3><span class="pill acc">${c.days.map(x=>DAYN[x]).join(', ')||'—'}</span></div><div class="mut sm" style="margin-top:6px">${c.items.map(i=>esc(EX(i.ex).n)+' '+itemLine(i)).join('<br>')}</div></div>`).join('')}
  <button class="btn" id="planApply">Применить план</button><button class="btn sec" data-close style="margin-top:10px">Не сейчас</button>`,el=>el.querySelector('#planApply').onclick=()=>{
   for(const d in S.week)S.week[d]=null;
   p.complexes.forEach(c=>{const id=uid();S.cx.push({id,name:c.name,user:true,ai:true,items:c.items.map(i=>({...i,step:EX(i.ex).eq.includes('bb')?2.5:1}))});c.days.forEach(d=>S.week[d]=id)});
   save();closeSheet();render();toast('План применён: смотри «Комплексы»')});return}
 sheet(`<h2>${mode==='ask'?'💬 Ответ тренера':'🤖 Анализ'}</h2><div style="white-space:pre-wrap;font-size:15px;line-height:1.5">${md(d.text)}</div><button class="btn" data-close style="margin-top:14px">Спасибо</button>`)}
pull();

render();
if(S.active&&S.active.date===today())openWorkout();
