'use strict';
/* ================= Подход 3.0 ================= */
const $=id=>document.getElementById(id);
const DAYN=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const KEY='podhod-v2';
const CHECK_URL=location.pathname.includes('/app/')?'../index.html':'check/index.html';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* числа и даты приходят и из облака: на случай, если там окажется текст, он выводится как текст (6.27) */
const num=v=>esc(String(v).replace('.',','));
/* литры воды: 1,25 л, а не 1,3 — чтобы сходилось с миллилитрами дневника */
const litr=ml=>num(+((+ml||0)/1000).toFixed(2));
/* склонение: plur(3,'тренировка','тренировки','тренировок') */
const plur=(n,a,b,c)=>{n=Math.abs(Math.round(n));const d=n%10,h=n%100;return d===1&&h!==11?a:d>=2&&d<=4&&(h<12||h>14)?b:c};
/* отрицательный вес = помощь тренажёра (гравитрон): −30 значит «помогает на 30 кг» */
const kg=w=>w<0?'помощь '+num(-w)+' кг':w?num(+w)+' кг':'без веса';
/* вес в строке подхода: «× 20 кг» или «· помощь 30 кг» */
const wx=w=>w<0?' · помощь '+num(-w)+' кг':w?' × '+num(+w)+' кг':'';
/* самый тяжёлый вес из списка: у помощи (все числа с минусом) это наименьшая помощь, а не ноль */
const topW=a=>a.length&&a.every(v=>v<0)?Math.max(...a):Math.max(0,...a);
const isAsst=E=>!!(E&&E.asst);
/* число веса для тесных мест: помощь показываем с минусом */
const wn=w=>w<0?'−'+num(-w):num(+w);
/* помощь по умолчанию: около 40% веса тела, кратно 5 */
function asstStart(){const b=(typeof curWeight==='function'&&curWeight())||+(S.profile&&S.profile.weight)||75;return-Math.max(10,Math.round(b*.4/5)*5)}
const fmt=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const ds=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ds(new Date());
const dow=d=>((d?new Date(d+'T12:00'):new Date()).getDay()+6)%7;
const dshort=d=>{d=esc(d);return d.slice(8)+'.'+d.slice(5,7)};
const uid=()=>Math.random().toString(36).slice(2,9);
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- состояние ---------- */
/* новый пользователь начинает с чистого листа и проходит мастер; демо-набор только для автотестов (?demo) */
const DEMO=/[?&]demo/.test(location.search);
function defaults(){const d=demoDefaults();if(DEMO)return d;
 return Object.assign(d,{profile:{name:'',age:null,height:null,goal:'keep',freq:3,equip:['none']},cx:[],week:{0:null,1:null,2:null,3:null,4:null,5:null,6:null},onb:false})}
function demoDefaults(){
 const c=(id,name,items)=>({id,name,items});
 return{v:2,onb:true,profile:{name:'Руфат',age:36,height:181,goal:'lose',freq:3,equip:['db','bb','bench','none','bike']},
  cx:[c('c1','Ноги, плечи и спина',[{ex:'squat',sets:5,reps:15,w:0,rest:90,step:2},{ex:'press',sets:4,reps:12,w:17,rest:90,step:1},{ex:'row',sets:4,reps:10,w:16,rest:90,step:2}]),
      c('c2','Грудь и трицепс',[{ex:'bench',sets:5,reps:12,w:20,rest:90,step:1},{ex:'triceps',sets:4,reps:12,w:12,rest:75,step:1}]),
      c('c3','Становая и бицепс',[{ex:'deadlift',sets:3,reps:10,w:30,rest:120,step:2.5},{ex:'curl',sets:3,reps:12,w:12,rest:75,step:1}]),
      c('c4','Велотренажёр',[{ex:'bike',sets:1,reps:35,w:0,rest:0}])],
  week:{0:'c1',1:'c4',2:'c2',3:'c4',4:'c3',5:'c4',6:null},
  hist:[],meas:[],fav:[],recent:[],custom:[],exg:[],habG:[],notes:{},flags:{ach:[]},active:null,recOv:{},sync:{url:'',token:'',base:0},updated:0,
  settings:{sound:true,vibro:true,voice:false,rest:90,theme:'light',accent:'#bf8068',skin:'sandS',awake:true,duck:'duck',camSet:false,camDelay:5,rate:true,quickSet:true,warm:true,cool:true,remind:{on:false,time:'18:00'},goalWeight:null}}}
let S=load();
const BOOT_EMPTY=!localStorage.getItem(KEY);
function hydrate(s){const d=defaults();for(const k in d)if(s[k]==null)s[k]=d[k];s.flags.ach=s.flags.ach||[];fixSettings(s,d);try{rvTrack(s,'base')}catch(e){}return s}
function load(){let s=null;try{s=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(!s){s=defaults();try{const o=JSON.parse(localStorage.getItem('podhod-v1'));if(o){migrate(o,s);s.onb=true}}catch(e){}}else if(s.onb==null)s.onb=true;
 return hydrate(s)}
function fixSettings(s,d){d=d||defaults();s.settings=Object.assign({},d.settings,s.settings||{});s.settings.remind=Object.assign({},d.settings.remind,s.settings.remind||{});s.profile.sex=s.profile.sex||'m';s.share=Object.assign({hist:true,plan:true,meas:true,profile:true,steps:true,sleep:true,hr:true,inv:true,med:false,spo2:true,food:true,photos:false,edit:true},s.share||{});delete s.photos;if(typeof fixInv==='function')fixInv(s);if(typeof nzState==='function')nzState(s)}
function migrate(o,s){
 const map={0:'c1',2:'c2',4:'c3'};
 /* 6.28: у обычного человека комплексов c1–c4 ещё нет: без них перенос обрывался до истории и замеров */
 if(o.plan&&!s.cx.length){const d=demoDefaults();s.cx=d.cx;s.week=d.week}
 if(o.plan)for(const d in map){const p=o.plan[d];const c=s.cx.find(x=>x.id===map[d]);if(p&&p.items&&c)c.items=p.items.map(i=>({ex:i.id,sets:i.sets,reps:i.reps,w:i.w,rest:i.rest,step:i.step}))}
 {const c=s.cx.find(x=>x.id==='c4');if(c&&o.plan&&o.plan[1]&&o.plan[1].bike)c.items[0].reps=o.plan[1].bike}
 (o.hist||[]).forEach(h=>{if(h.type==='bike')s.hist.push({date:h.date,title:'Велотренажёр',dur:h.dur,ex:[{id:'bike',kind:'cardio',target:Math.round(h.dur/60),full:true,sets:[{reps:Math.round(h.dur/60),w:0}]}]});
  else s.hist.push({date:h.date,title:h.title,dur:h.dur,cx:map[h.day],ex:(h.ex||[]).map(e=>({id:e.id,target:e.target,full:!!e.full,sets:e.sets.filter(x=>x.done).map(x=>({reps:x.reps,w:x.w}))})).filter(e=>e.sets.length)})});
 (o.body||[]).forEach(b=>s.meas.push({date:b.date,weight:b.kg}));
}
/* запись: IndexedDB основное, localStorage быстрая копия. Если localStorage переполнен, остаётся только IndexedDB (метка podhod-idb) */
/* 5.21: старая быстрая копия удаляется только после того, как IndexedDB подтвердила запись; если не записалось никуда, видна плашка «Не сохранено» */
let storeUp=false,saveBad=false;
let lastJ='';
function persist(){const j=JSON.stringify(S);lastJ=j;let ls=true;try{localStorage.setItem(KEY,j)}catch(e){ls=false}
 if(ls&&storeUp)try{localStorage.removeItem('podhod-idb')}catch(e){}
 /* lastSaved: обещание с итогом именно этой записи (true, если она лежит хотя бы в одном долговечном хранилище) */
 if(storeUp&&DBS.ok)lastSaved=DBS.save(j).then(ok=>{if(ok&&!ls){try{localStorage.removeItem(KEY);localStorage.setItem('podhod-idb','1')}catch(x){}}saveMark(ok||ls);return!!(ok||ls)},()=>{saveMark(ls);return ls});
 else{saveMark(ls);lastSaved=Promise.resolve(ls)}
 return ls||(storeUp&&DBS.ok)}
let lastSaved=Promise.resolve(true);
/* база с данными не прочиталась (см. storeReady): storeUp остаётся false, поэтому в неё ничего не пишется, пока человек не выберет копию или вход в аккаунт */
let storeLost=false;
function storeLostShow(ok){storeLost=true;const b=document.createElement('div');b.id='saveErr';/* под окнами: иначе закрывает кнопки списка копий */b.style.zIndex=14;b.setAttribute('role','alert');b.innerHTML=`<span class="sp"><b>Данные не прочитались</b><div class="xs">Новые записи пока не сохраняются</div></span><button class="pill" id="slRe">Повторить</button>${ok?'<button class="pill" id="slCp">Копии</button>':''}`;document.body.appendChild(b);
 b.querySelector('#slRe').onclick=()=>location.reload();if(ok)b.querySelector('#slCp').onclick=()=>$('snapBtn').click();try{if(typeof dbgLog==='function')dbgLog('хранение','IndexedDB не прочиталась при запуске')}catch(e){}}
function storeBack(){if(!storeLost)return;storeLost=false;storeUp=true;const b=document.getElementById('saveErr');if(b)b.remove()}
/* плашка «Не сохранено»: держится, пока запись не пройдёт */
function saveMark(ok){if(storeLost||ok===!saveBad)return;saveBad=!ok;let b=document.getElementById('saveErr');
 if(saveBad){if(!b){b=document.createElement('div');b.id='saveErr';b.setAttribute('role','alert');b.innerHTML='<b>Не сохранено</b><span class="sp"></span><button class="pill" id="seRe">Повторить</button><button class="pill" id="seEx">Экспорт</button>';document.body.appendChild(b);
   b.querySelector('#seRe').onclick=()=>persist();b.querySelector('#seEx').onclick=()=>{const e=document.getElementById('exp');if(e)e.click()}}
  try{if(typeof dbgLog==='function')dbgLog('хранение','запись не прошла ни в localStorage, ни в IndexedDB')}catch(e){}}
 else if(b)b.remove()}
function save(){S.updated=Date.now();/* часовой пояс телефона: по нему сервер считает «сегодня» для ИИ (разбор 5.37, Б1) */try{const z=Intl.DateTimeFormat().resolvedOptions().timeZone;if(z&&S.tz!==z)S.tz=z}catch(e){}S.dirty=true;S.rev=(S.rev||0)+1;saveQ=true;clearTimeout(saveT);saveT=setTimeout(saveFlush,350);schedulePush()}
/* разбор 5.37: запись на диск и отметки правок (rvTrack) — самое дорогое в save (до 170 мс на данных за 2 года).
   Нажатия подряд копятся 350 мс и пишутся одним разом; при сворачивании, закрытии и перед синхронизацией — сразу.
   6.28: достижения (вся история) считаются здесь же, а не на каждое нажатие; после записи: корзине нужен прежний lastJ */
let saveQ=false,saveT=0;
function saveFlush(){clearTimeout(saveT);if(!saveQ)return true;saveQ=false;normMark();try{const dead=rvTrack(S,'save');if(dead&&dead.length&&typeof trashAdd==='function')trashAdd(dead,lastJ||localStorage.getItem(KEY))}catch(e){}const ok=persist();if(!ok)toast('Не удалось сохранить');checkAch();return ok}
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveFlush()});window.addEventListener('pagehide',saveFlush);window.addEventListener('beforeunload',saveFlush);

/* ---------- упражнения ---------- */
const ALLX=LIB.concat(typeof LIB_GYM!=='undefined'?LIB_GYM:[],typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:[]);
/* проверка техники камерой: какие упражнения она умеет оценивать */
const CHK_NAMES={squat:'Присед',press:'Жим сидя',row:'Тяга гантели',incline:'Жим на наклонной',triceps:'Трицепс над головой',deadlift:'Становая',curl:'Бицепс',bike:'Велотренажёр',lunge:'Выпады',pushup:'Отжимания',bridge:'Ягодичный мост'};
const CHK_AS={lunge:['x_dumbbell_rear_lunge','x_barbell_lunge','x_bodyweight_walking_lunge','x_barbell_walking_lunge','x_elevated_back_lunge','x_lunge_pass_through','x_suspended_split_squat','x_smith_single_leg_split_squat'],
 pushup:['x_decline_push_up','x_push_up_wide','x_push_ups___close_triceps_position','x_push_ups_with_feet_elevated','x_pushups_close_and_wide_hand_positions','x_plyo_push_up','x_suspended_push_up','x_push_ups_with_feet_on_an_exercise_ball'],
 bridge:['x_barbell_glute_bridge','x_hip_lift_with_band','x_physioball_hip_bridge'],
 squat:['x_dumbbell_squat','x_dumbbell_squat_to_a_bench','x_plie_dumbbell_squat','x_barbell_full_squat','x_front_squat_clean_grip','x_narrow_stance_squats','x_wide_stance_barbell_squat','x_barbell_squat_to_a_bench','x_box_squat','x_overhead_squat','x_zercher_squats','x_squats_with_bands','x_front_squats_with_two_kettlebells'],
 deadlift:['x_romanian_deadlift','x_deficit_deadlift','x_sumo_deadlift'],triceps:['x_seated_triceps_press','x_dumbbell_one_arm_triceps_extension','x_standing_overhead_barbell_triceps_extension'],
 incline:['x_hammer_grip_incline_db_bench_press','x_barbell_incline_bench_press___medium_grip','x_smith_machine_incline_bench_press'],
 press:['x_arnold_dumbbell_press','x_dumbbell_shoulder_press','x_standing_palms_in_dumbbell_press','x_standing_dumbbell_press','x_barbell_shoulder_press','x_seated_barbell_military_press','x_two_arm_kettlebell_military_press','x_kettlebell_arnold_press','x_kettlebell_seated_press'],
 row:['x_bent_over_two_dumbbell_row','x_bent_over_two_dumbbell_row_with_palms_in','x_two_arm_kettlebell_row','x_one_arm_kettlebell_row','x_barbell_rear_delt_row','x_bent_over_one_arm_long_bar_row','x_smith_machine_bent_over_row'],
 curl:['x_cross_body_hammer_curl','x_dumbbell_bicep_curl','x_seated_dumbbell_curl','x_standing_dumbbell_reverse_curl','x_alternate_hammer_curl','x_ez_bar_curl','x_close_grip_standing_barbell_curl','x_wide_grip_standing_barbell_curl','x_cable_hammer_curls_rope_attachment']};
/* правки общего справочника упражнений. Повторный вызов ничего не портит: cat.js зовёт их ещё раз после обновления справочника с сервера */
function libFix(){
if(typeof IMG!=='undefined')LIB.forEach(e=>{if(IMG[e.id])e.img=IMG[e.id]});
Object.assign(LIB.find(e=>e.id==='bike')||{},{chk:'bike'});[['lunge','lunge'],['bulgarian','lunge'],['pushup','pushup'],['kneepush','pushup'],['bridge','bridge'],['hipthrust','bridge']].forEach(([id,c])=>{const e=LIB.find(x=>x.id===id);if(e&&!e.chk)e.chk=c});
/* правки внешней базы упражнений: что реально нужно для упражнения */
(typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:[]).forEach(e=>{if(/от скамьи|на скамье|на скамью/i.test(e.n)&&!e.eq.includes('bench'))e.eq=e.eq.filter(x=>x!=='none').concat('bench');if(e.id==='x_farmers_walk')e.eq=['db']});
/* 6.28: режим камеры только там, где совпадает сама поза. Подбор по слову в названии судил брусья по правилам отжиманий от пола,
   а подъём таза на пресс — по правилам моста (повторы не считались). Остальным камера ставит «Любое упражнение» */
(typeof LIB_EXTRA!=='undefined'?LIB_EXTRA:[]).forEach(e=>{const c=Object.keys(CHK_AS).find(k=>CHK_AS[k].includes(e.id));if(c)e.chk=c});
}
libFix();
const allEx=()=>ALLX.concat(S.custom);
/* удалённое своё упражнение: название и вид остаются для истории (S.gone) */
/* 6.28: встроенные ищутся по индексу (справочник на 500+ позиций перебирался на каждый подход истории). Каталог только растёт, тогда индекс собирается заново */
let EXM=null,EXN=0;
function exLib(id){if(EXN!==ALLX.length){EXM=new Map();ALLX.forEach(e=>{if(!EXM.has(e.id))EXM.set(e.id,e)});EXN=ALLX.length}return EXM.get(id)}
const EX=id=>exLib(id)||S.custom.find(e=>e.id===id)||(S.gone&&S.gone[id])||{id,n:id,m:[],m2:[],eq:[],lv:1,t:'strength',p:'squat',tips:[],bad:[]};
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
const hasAnim=e=>!/^[xnsa]_/.test(String(e.id));/* 6.33: n_ новые, s_ растяжка, a_ занятия: схемы у них тоже нет */
const EX_ANI=new Set(['bench','press','triceps','rdl','curl','bike','row','goblet','lunge','pushup','lateral','bbbench','skull','bulgarian','bridge','calf','incline','pullover','kneepush','squat','bbsquat','deadlift','crunch','shrug','pullup','standpress','bbcurl','bicycle','plank','walk','jacks','bbrow','dips','legraise','fly','x_arnold_dumbbell_press','x_bent_over_two_dumbbell_row','x_bent_over_two_dumbbell_row_with_palms_in','x_concentration_curls','x_cross_body_hammer_curl','x_decline_dumbbell_bench_press','x_dumbbell_bench_press_with_neutral_grip','x_dumbbell_bicep_curl','x_dumbbell_clean','x_decline_dumbbell_flyes','x_dumbbell_incline_row','x_dumbbell_lying_rear_lateral_raise','x_dumbbell_one_arm_shoulder_press','x_dumbbell_rear_lunge','x_dumbbell_scaption','x_dumbbell_shoulder_press','x_dumbbell_side_bend','x_dumbbell_squat_to_a_bench','x_front_dumbbell_raise','x_front_two_dumbbell_raise','x_hammer_grip_incline_db_bench_press','x_incline_dumbbell_curl','x_incline_dumbbell_flyes','x_lying_rear_delt_raise','x_one_arm_side_laterals','x_one_arm_dumbbell_bench_press','x_palms_up_dumbbell_wrist_curl_over_a_bench','x_plie_dumbbell_squat','x_reverse_flyes','x_seated_bent_over_rear_delt_raise','x_seated_dumbbell_curl','x_seated_side_lateral_raise','x_seated_triceps_press','x_side_laterals_to_front_raise','x_standing_alternating_dumbbell_press','x_standing_concentration_curl','x_standing_dumbbell_reverse_curl','x_standing_dumbbell_upright_row','x_tate_press','x_zottman_curl','x_dumbbell_seated_one_leg_calf_raise','x_two_arm_dumbbell_preacher_curl','x_bent_arm_dumbbell_pullover','x_dumbbell_one_arm_triceps_extension','x_barbell_full_squat','x_barbell_incline_bench_press___medium_grip','x_barbell_lunge','x_barbell_shoulder_press','x_barbell_shrug','x_bent_arm_barbell_pullover','x_close_grip_barbell_bench_press','x_close_grip_ez_bar_curl','x_drag_curl','x_front_squat_clean_grip','x_jm_press','x_narrow_stance_squats','x_preacher_curl','x_reverse_barbell_curl','x_reverse_grip_bent_over_rows','x_romanian_deadlift','x_standing_barbell_calf_raise','x_stiff_leg_barbell_good_morning','x_upright_barbell_row','x_wide_grip_barbell_bench_press','x_wide_stance_barbell_squat','x_barbell_glute_bridge','x_seated_barbell_military_press','x_ez_bar_curl','x_barbell_ab_rollout','x_barbell_side_bend','x_3_4_sit_up','x_bent_knee_hip_raise','x_butt_ups','x_dead_bug','x_decline_push_up','x_decline_crunch','x_elbow_to_knee','x_flutter_kicks','x_freehand_jump_squat','x_glute_kickback','x_jackknife_sit_up','x_mountain_climbers','x_push_up_wide','x_push_ups___close_triceps_position','x_russian_twist','x_side_bridge','x_single_leg_glute_bridge','x_sit_up','x_superman','x_reverse_crunch','x_push_ups_with_feet_elevated','x_cross_body_crunch','x_lying_triceps_press','x_ez_bar_skullcrusher','x_knee_tuck_jump','x_spider_crawl','x_split_jump','x_star_jump','x_leg_pull_in','x_flat_bench_leg_pull_in','x_burpees','x_farmers_walk','x_tricep_dumbbell_kickback','x_decline_barbell_bench_press','x_dumbbell_step_ups','x_dumbbell_one_arm_upright_row','x_external_rotation','x_step_up_with_knee_raise','x_wind_sprints','x_shadow_boxing','x_bodyweight_walking_lunge','x_push_up_to_side_plank','x_oblique_crunches___on_the_floor','x_tuck_crunch','x_pushups_close_and_wide_hand_positions','x_alternate_heel_touchers','x_body_tricep_press','x_isometric_wipers','x_hyperextensions_with_no_hyperextension_bench','x_kettlebell_one_legged_deadlift','x_kettlebell_thruster','x_kettlebell_halo','x_two_arm_kettlebell_row','x_kettlebell_sumo_high_pull','x_lunge_pass_through','x_kettlebell_turkish_get_up_squat_style','x_dumbbell_squat','x_one_arm_kettlebell_swings','x_two_arm_kettlebell_military_press','x_kettlebell_windmill','x_natural_glute_ham_raise','x_seated_bent_over_two_arm_dumbbell_triceps_extension','x_clean_and_press','x_barbell_step_ups','x_incline_hammer_curls','x_palms_down_dumbbell_wrist_curl_over_a_bench','x_chin_up','x_standing_palms_in_dumbbell_press','gpull','gchin','gdips','x_m_latpull','x_m_legext','x_m_cablerow','x_m_fly','x_m_hyper','x_m_legpress','x_m_pushdown','x_m_cross','x_m_dips','x_m_legcurl','x_m_latclose','x_m_armpull','x_m_cablecurl','x_m_kickback','x_m_legcurlsit','x_m_revfly','x_m_chest','x_m_shoulder','x_m_row','x_m_abd','x_m_add','x_m_abmach','x_m_smbench','x_m_calf','x_m_cablecrunch','x_m_hack','x_m_facepull','x_m_smsquat','x_m_smpress','x_m_treadwalk','x_m_cablelat','x_m_kneeraise','x_m_pushrope','x_m_run','x_m_ellip','x_m_rower','x_alternate_hammer_curl','x_ball_leg_curl','x_band_pull_apart','x_cable_hammer_curls_rope_attachment','x_cable_rear_delt_fly','x_cable_rope_overhead_triceps_extension','x_dip_machine','x_dumbbell_floor_press','x_exercise_ball_crunch','x_floor_press','x_hanging_leg_raise','x_hip_lift_with_band','x_incline_push_up_medium','x_lateral_raise_with_bands','x_low_cable_crossover','x_lying_t_bar_row','x_machine_bicep_curl','x_monster_walk','x_pallof_press','x_push_press','x_rope_jumping','x_rope_straight_arm_pulldown','x_seated_calf_raise','x_smith_machine_incline_bench_press','x_standing_cable_wood_chop','x_standing_dumbbell_press','x_stiff_legged_barbell_deadlift','x_sumo_deadlift','x_suspended_push_up','x_suspended_row','x_triceps_pushdown_v_bar_attachment','x_underhand_cable_pulldowns','x_ab_roller','x_alternate_incline_dumbbell_curl','x_band_assisted_pull_up','x_barbell_ab_rollout_on_knees','x_barbell_hack_squat','x_barbell_rear_delt_row','x_barbell_seated_calf_raise','x_barbell_shrug_behind_the_back','x_barbell_side_split_squat','x_barbell_squat_to_a_bench','x_barbell_walking_lunge','x_bench_jump','x_bent_over_one_arm_long_bar_row','x_bent_over_two_arm_long_bar_row','x_box_squat','x_close_grip_dumbbell_press','x_close_grip_standing_barbell_curl','x_deficit_deadlift','x_elevated_back_lunge','x_front_incline_dumbbell_raise','x_front_squats_with_two_kettlebells','x_glute_ham_raise','x_hang_clean','x_incline_barbell_triceps_extension','x_incline_bench_pull','x_inverted_row','x_leverage_incline_chest_press','x_machine_triceps_extension','x_one_arm_kettlebell_clean','x_one_arm_kettlebell_row','x_overhead_squat','x_power_clean','x_pull_through','x_rack_pulls','x_recumbent_bike','x_reverse_hyperextension','x_reverse_triceps_bench_press','x_seated_barbell_twist','x_smith_machine_calf_raise','x_spider_curl','x_squats_with_bands','x_stairmaster','x_standing_front_barbell_raise_over_head','x_standing_overhead_barbell_triceps_extension','x_standing_palm_in_one_arm_dumbbell_press','x_trail_running_walking','x_vertical_swing','x_weighted_pull_ups','x_wide_grip_standing_barbell_curl','x_zercher_squats','x_alternating_deltoid_raise','x_around_the_worlds','x_barbell_curls_lying_against_an_incline','x_bent_over_dumbbell_rear_delt_raise_with_head_on_bench','x_clean_and_jerk','x_crunch_hands_overhead','x_cuban_press','x_decline_dumbbell_triceps_extension','x_dumbbell_prone_incline_curl','x_hanging_pike','x_incline_dumbbell_flyes_with_a_twist','x_incline_inner_biceps_curl','x_incline_push_up_close_grip','x_lying_close_grip_barbell_triceps_extension_behind_the_head','x_lying_close_grip_barbell_triceps_press_to_chin','x_lying_one_arm_lateral_raise','x_lying_supine_dumbbell_curl','x_plyo_push_up','x_reverse_barbell_preacher_curls','x_rocket_jump','x_scapular_pull_up','x_snatch','x_standing_palms_up_barbell_behind_the_back_wrist_curl','x_alternating_floor_press','x_alternating_kettlebell_press','x_alternating_kettlebell_row','x_alternating_renegade_row','x_back_flyes_with_bands','x_band_good_morning','x_band_good_morning_pull_through','x_band_hip_adductions','x_band_skull_crusher','x_bench_press_with_bands','x_bicycling','x_body_up','x_bottoms_up','x_cable_hip_adduction','x_cable_internal_rotation','x_cable_one_arm_tricep_extension','x_cable_preacher_curl','x_cable_reverse_crunch','x_cable_rope_rear_delt_rows','x_cable_seated_crunch','x_cable_shoulder_press','x_cable_shrugs','x_calf_raises_with_bands','x_cocoons','x_cross_over_with_bands','x_decline_oblique_crunch','x_double_kettlebell_push_press','x_double_leg_butt_kick','x_exercise_ball_pull_in','x_external_rotation_with_band','x_external_rotation_with_cable','x_frog_hops','x_gorilla_chin_crunch','x_handstand_push_ups','x_hip_extension_with_bands','x_hip_flexion_with_band','x_inchworm','x_incline_push_up_wide','x_isometric_chest_squeezes','x_kettlebell_figure_8','x_kettlebell_pistol_squat','x_kettlebell_seated_press','x_lateral_bound','x_leg_lift','x_middle_back_shrug','x_mixed_grip_chin','x_one_arm_dumbbell_preacher_curl','x_one_arm_flat_bench_dumbbell_flye','x_one_arm_incline_lateral_raise','x_one_arm_kettlebell_clean_and_jerk','x_one_arm_kettlebell_push_press','x_one_arm_kettlebell_snatch','x_one_arm_overhead_kettlebell_squats','x_platform_hamstring_slides','x_power_partials','x_seated_band_hamstring_curl','x_see_saw_press_alternating_side_press','x_shoulder_press_with_bands','x_side_jackknife','x_single_arm_push_up','x_speed_band_overhead_triceps','x_standing_cable_chest_press','x_standing_long_jump','x_suspended_fallout','x_suspended_reverse_crunch','x_suspended_split_squat','x_two_arm_kettlebell_clean','x_upright_row_with_bands','x_weighted_ball_hyperextension','x_weighted_ball_side_bend','x_weighted_bench_dip','x_bent_over_low_pulley_side_lateral','x_cable_lying_triceps_extension','x_calf_press_on_the_leg_press_machine','x_calf_raise_on_a_dumbbell','x_close_grip_ez_bar_press','x_decline_ez_bar_triceps_extension','x_decline_reverse_crunch','x_dips_triceps_version','x_flat_bench_cable_flyes','x_frog_sit_ups','x_front_cable_raise','x_high_cable_curls','x_incline_cable_flye','x_internal_rotation_with_band','x_kettlebell_arnold_press','x_kneeling_high_pulley_row','x_landmine_180s','x_leverage_decline_chest_press','x_leverage_high_row','x_lying_cable_curl','x_narrow_stance_leg_press','x_one_arm_kettlebell_floor_press','x_one_arm_lat_pulldown','x_palms_down_wrist_curl_over_a_bench','x_palms_up_barbell_wrist_curl_over_a_bench','x_physioball_hip_bridge','x_preacher_hammer_dumbbell_curl','x_push_ups_with_feet_on_an_exercise_ball','x_reverse_cable_curl','x_reverse_flyes_with_external_rotation','x_reverse_grip_triceps_pushdown','x_seated_one_arm_cable_pulley_rows','x_single_arm_cable_crossover','x_single_leg_leg_extension','x_smith_machine_behind_the_back_shrug','x_smith_machine_bent_over_row','x_smith_machine_close_grip_bench_press','x_smith_machine_stiff_legged_deadlift','x_smith_machine_upright_row','x_smith_single_leg_split_squat','x_standing_cable_lift','x_standing_leg_curl','x_standing_one_arm_cable_curl','x_upright_cable_row','x_v_bar_pullup','hipthrust','hammer','x_crunch_legs_on_exercise_ball','x_cable_wrist_curl','n_airbike','n_balance','n_ball_plank','n_band_curl','n_band_pulldown','n_band_row','n_bear','n_bird_dog','n_clam','n_curl_behind','n_curtsy','n_dips_weight','n_gripper','n_hack_reverse','n_hang','n_high_plank','n_hyper_glute','n_hyper_weight','n_kb_goblet','n_kb_swing2','n_knee_raise_hang','n_landmine','n_lunge_back','n_lunge_bw','n_lunge_side','n_mach_bridge','n_mach_lateral','n_pendulum','n_pike_push','n_pistol','n_plank_tap','n_plate_raise','n_plie_bw','n_press_neck','n_press_wide','n_pull_negative','n_pulldown_neck','n_push_weight','n_rev_plank','n_row_wide','n_shrug_mach','n_shrug_smith','n_side_leg','n_sled','n_smith_bridge','n_thruster_bb','n_torso_mach','n_trapbar','n_trx_curl','n_trx_squat','n_wall_angel','n_wall_push','s_arm_circles','s_bridge_gym','s_calves','s_cat_cow','s_chest','s_cobra','s_down_dog','s_hams','s_hipflex','s_leg_swing','s_neck','s_quads','s_torso_twist','s_vacuum','n_ball_squat','n_cable_abduction','n_handstand','n_lsit','n_mach_kickback','n_press_seated','n_press_single','n_pullover_bar','n_rdl_single','n_sissy','n_sit_stand','n_wall_sit','s_breath','s_butterfly','s_child','s_figure4','s_kegel','s_roller','s_split']);const EX_ART=new Set(['squat','bench','press','row','triceps','curl','bike','bbbench','goblet','pushup','lateral','skull','crunch']);
const artAnim=e=>`<div class="xf" style="aspect-ratio:1/1;max-height:340px;margin:0 auto"><img src="img/ex/${e.id}-0.webp" alt=""><img src="img/ex/${e.id}-1.webp" alt="" class="b"></div>`;
/* фото своего упражнения: только картинка, сделанная приложением */
const exPh=e=>e&&e.custom&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(e.ph||'')?e.ph:'';
/* 6.33: у спорта и занятий вместо анимации значок */const actIc=e=>'<span class="acic" aria-hidden="true">'+esc(e.ic||'🏃')+'</span>';
const thumb=e=>exPh(e)?`<img src="${exPh(e)}" alt="">`:e.t==='act'?actIc(e):EX_ANI.has(e.id)?`<img class="exart" src="img/at/${e.id}.webp" loading="lazy" alt="">`/* в списках неподвижный кадр анимации: он лежит в приложении (app/build/an_thumbs.py) */:EX_ART.has(e.id)?`<img class="exart" src="img/ex/${e.id}-1.webp" loading="lazy" alt="">`:e.img&&!hasAnim(e)?`<img src="img/${e.img}/0.jpg" data-mph="${e.id}" loading="lazy" alt="">`:svgFig(e);
const photoAnim=e=>`<div class="xf"><img src="img/${e.img}/0.jpg" data-mph="${e.id}" alt=""><img src="img/${e.img}/1.jpg" data-mph="${e.id}" alt="" class="b"></div>`;/* data-mph: чья это фотография; её может не быть в APK (cat.js, mediaIsPh) */
let animRaf=null;
function animate(el,e){cancelAnimationFrame(animRaf);const t0=performance.now();const per=e.p==='bike'?900:e.p==='jack'?1000:2600;
 const f=now=>{if(!document.body.contains(el))return;const ph=((now-t0)%per)/per;const t=e.p==='bike'?ph:(1-Math.cos(ph*2*Math.PI))/2;el.innerHTML=figure(e,t);animRaf=requestAnimationFrame(f)};animRaf=requestAnimationFrame(f)}

/* ---------- звук / вибрация / экран ---------- */
let AC=null;
/* приглушить музыку других приложений на время сигнала (нативный плагин AudioFocus) */
function duck(ms){if(!S.settings.duck)return;try{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.AudioFocus;if(A)A.duck({ms:ms||2500,pause:S.settings.duck==='pause'}).catch(()=>{})}catch(e){}}
/* сигнал конца отдыха при свёрнутом приложении или выключенном экране: уведомление. 6.28: и без звука, если включена вибрация */
/* канал для сигнала по настройкам звука и вибрации (REST_CH ниже); пусто: сигналить нечем (6.28) */
const sigCh=()=>S.settings.sound?S.settings.vibro?'rest2':'rest3s':S.settings.vibro?'rest3v':'';
function restNotify(sec,text){try{const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;if(!N)return;N.cancel({notifications:[{id:900}]}).catch(()=>{});/* уже показанное старое уведомление убираем из шторки */try{if(N.removeDeliveredNotifications)N.removeDeliveredNotifications({notifications:[{id:900}]}).catch(()=>{})}catch(e){}
 if(sec>0&&sigCh()){N.schedule({notifications:[{id:900,channelId:restChan(),title:restNotify.title||'Отдых закончен',body:(text||'Следующий подход!').replace(/^Дальше: /,'Дальше: '),schedule:{at:new Date(Date.now()+sec*1000+300),allowWhileIdle:true}}]}).catch(()=>{})}restNotify.title=''}catch(e){}}
/* каналы уведомлений о конце отдыха: сигнал слышен и при погашенном экране. Звук и вибрацию Android берёт из канала, а менять готовый канал
   не даёт, поэтому на каждое сочетание настроек свой. Канал без звука играет тишину (res/raw/nf_silent.wav): иначе плагин ставит звук по умолчанию */
const REST_CH={rest2:['Таймер тренировки',true],rest3s:['Таймер тренировки: только звук',false],rest3v:['Таймер тренировки: только вибрация',true,'nf_silent.wav']};
function restChan(){const id=sigCh()||'rest3v',c=REST_CH[id],D=restChan.done=restChan.done||{};if(D[id])return id;const ask=!Object.keys(D).length;D[id]=1;
 try{const N=Capacitor.Plugins.LocalNotifications,o={id,name:c[0],description:'Конец отдыха и таймера подхода',importance:5,visibility:1,vibration:c[1],lights:true};if(c[2])o.sound=c[2];N.createChannel(o).catch(()=>{});if(ask)N.checkPermissions().then(p=>{if(p.display!=='granted')N.requestPermissions().catch(()=>{})}).catch(()=>{})}catch(e){}return id}
/* звуки сигнала: форма волны, множитель высоты, длительность, призвуки [множитель, доля] */
const SND={'':['Обычный','sine',1,1,[]],bell:['Колокольчик','sine',1.5,3.2,[[2.76,.35],[5.4,.12]]],soft:['Мягкий','sine',.6,1.9,[]],wood:['Стук','triangle',.75,.45,[[2.4,.3]]],horn:['Гудок','sawtooth',.45,1.7,[]],arcade:['Игровой','square',1.2,.7,[]]};
const SND_V={1:.22,2:.5,3:.9};
function beep(n=1,f=880,dur=.18){if(!S.settings.sound)return;const Z=SND[S.settings.snd]||SND[''],vol=(SND_V[S.settings.sndV]||.5)*(Z[1]==='square'||Z[1]==='sawtooth'?.45:1);f*=Z[2];dur*=Z[3];try{if(n>=3)duck(n*280+1800);AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();
 for(let i=0;i<n;i++)for(const [mul,part] of [[1,1]].concat(Z[4])){const o=AC.createOscillator(),g=AC.createGain();o.type=Z[1];o.frequency.value=f*mul;o.connect(g);g.connect(AC.destination);const t=AC.currentTime+i*.28;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol*part,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.start(t);o.stop(t+dur+.05)}}catch(e){}}
function buzz(p){if(!S.settings.vibro)return;try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
/* 6.28: пока первый запрос не ответил, второй не отправляем: блокировок становилось две, снималась одна, и экран не гас после тренировки */
let wl=null,wlAsk=false,wlOn=false;async function wake(on){if(on&&!S.settings.awake)return;wlOn=on;if(!on){if(wl){const w=wl;wl=null;try{await w.release()}catch(e){}}return}
 if(wl||wlAsk||!navigator.wakeLock)return;wlAsk=true;try{const w=await navigator.wakeLock.request('screen');if(wlOn){wl=w;w.addEventListener('release',()=>{if(wl===w)wl=null})}else w.release()}catch(e){}wlAsk=false}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(S.active||bike.run))wake(true)});
function say(t){if(!S.settings.voice||!t)return;try{const T=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.TextToSpeech;
 if(T){T.stop&&T.stop().catch(()=>{});T.speak({text:t,lang:'ru-RU',rate:1.05,category:'playback'}).catch(()=>{});return}
 if(window.speechSynthesis){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='ru-RU';speechSynthesis.speak(u)}}catch(e){}}
/* показ по длине текста: 60 мс на знак, но не меньше 2,6 с. Короткое сообщение нажатий не ловит (под ним кнопки шапки), длинное можно закрыть нажатием */
function toast(t){const e=$('toast'),n=String(t).length;e.textContent=t;toast.act=0;e.classList.add('on');e.classList.toggle('long',n>60);clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),Math.max(2600,Math.min(9000,n*60)))}
/* тост с кнопкой («Вернуть» после удаления, «Отменить» у воды): висит ms. Нажатия ловит только сама кнопка и только пока видна: под сообщением остаются кнопки шапки. Следующий тост кнопку убирает */
function toastAct(t,name,fn,ms){toast(t);const e=$('toast'),b=document.createElement('button'),off=()=>{toast.act=0;e.classList.remove('on');b.style.pointerEvents='none'};b.id='tsAct';b.textContent=name;b.style.pointerEvents='auto';b.onclick=ev=>{ev.stopPropagation();clearTimeout(toast.t);off();fn()};
 e.classList.remove('long');e.appendChild(b);clearTimeout(toast.t);toast.t=setTimeout(off,ms||6000);toast.act=Date.now()+(ms||6000)}
$('toast').onclick=()=>$('toast').classList.remove('on');

/* ---------- единый список окон ---------- */
/* Окно: всё, что закрывает экран, то есть шторка (#sheet), отдых (#rest) и полноэкранные окна (.full). Видимым считается окно с классом on,
   если оно не свёрнуто (min), не встроено в страницу (emb) и не лежит внутри закрытого окна: отдых живёт внутри экрана тренировки.
   По этому списку работают «Назад», свайпы (swipe.js), потягивание (art.js), запрет прокрутки страницы и место тостов (классы на body).
   Новое окно: класс full и openFull(id), больше ничего. Закрывается оно своей стрелкой в шапке, а если её нет или закрытие особое, правило пишется в how */
const WIN={
 up:e=>e.parentNode.closest('.full'),
 on:id=>{const e=$(id);return!!e&&e.classList.contains('on')},
 z:e=>+getComputedStyle(WIN.up(e)||e).zIndex||0,
 seen(e){const p=WIN.up(e);return!e.classList.contains('min')&&!e.classList.contains('emb')&&(!p||p.classList.contains('on'))},
 list:()=>[...document.querySelectorAll('.full.on,.sheet.on')].filter(WIN.seen),
 /* верхнее: по z-index, при равном последнее в разметке, как рисует браузер */
 top(){WIN.sync();return WIN.list().reduce((t,e)=>!t||WIN.z(e)>=WIN.z(t)?e:t,null)},
 /* :has() понимают WebView с версии 105, в Nox и на старых телефонах он молчит, поэтому состояние окон лежит классами на body */
 sync(){const c=document.body.classList;c.toggle('win-on',!!WIN.list().length);for(const id of ['wo','onb','rest'])c.toggle(id+'-on',WIN.on(id))},
 /* класс on местами ставят напрямую, мимо openFull и sheet: следим за самими окнами */
 eye:new MutationObserver(()=>WIN.sync()),
 watch(e){WIN.eye.observe(e,{attributes:true,attributeFilter:['class']})},
 /* закрыть так, как закрывает своя кнопка окна: с сохранением, вопросом или возвратом туда, откуда открыли */
 close(e){const f=WIN.how[e.id],b=f?null:e.querySelector('.topbar .ib');if(f)f();else if(b)b.click();else closeFull(e.id)},
 how:{
  /* в пошаговом окне «Назад» ведёт на шаг раньше */
  sheet(){const b=$('sheetIn').querySelector('[data-sback]');if(b)b.click();else sheetLeave()},
  /* отдых живёт внутри экрана тренировки, своей ступени у него нет: «Назад» сворачивает тренировку, как ✕, а отдых идёт дальше */
  rest(){if(S.active&&WIN.on('wo'))closeWorkout();else stopRest()},
  wo(){closeWorkout()},
  onb(){const b=$('obBack');if(b)b.click();else onbClose()},
  sld(){$('slX').click()}}};
document.querySelectorAll('.full,.sheet').forEach(WIN.watch);

/* ---------- шторка ---------- */
/* номер версии: только здесь. Его показывают «Ещё» и «О приложении», его же сборка APK берёт как versionName */
const APP_VER='6.38';
function sheet(html,onReady){ASK_R=null;sheetGone();{const o=$('sheetIn'),n=o.cloneNode(false);o.replaceWith(n)}/* свежий узел: обработчики прошлых окон не копятся */$('sheetIn').onclick=null;$('sheetIn').oninput=null;$('sheetIn').innerHTML=html;$('sheet').classList.add('on');$('sheetIn').scrollTop=0;onReady&&onReady($('sheetIn'))}
/* закрыли окно любым способом: незавершённый вопрос получает «нет» (отчёт 5.44, R6), отложенное облако догружается (R1, R2) */
let ASK_R=null;
function closeSheet(){$('sheet').classList.remove('on');const r=ASK_R;ASK_R=null;if(r)r(false);sheetGone();syncSoon()}
/* sheetOff(f) сразу после sheet(): f сработает один раз, когда это окно ушло с экрана любым способом (закрыли или открыли вместо него другое) */
let SH_OFF=null;
function sheetOff(f){SH_OFF=f}
function sheetGone(){const f=SH_OFF;SH_OFF=null;if(f)f()}
/* ушли из окна мимо его кнопок («Назад», касание фона, свайп). У формы с несохранёнными правками в sheetIn.leave лежит вопрос */
function sheetLeave(){const q=$('sheetIn').leave;if(!q){closeSheet();return}ask(q,'Выйти','Продолжить',true)}
$('sheet').addEventListener('click',e=>{if(e.target.id==='sheet')sheetLeave();if(e.target.closest('[data-close]'))closeSheet()});
/* keep: вопрос задан поверх формы. При отказе форма возвращается той же, с тем, что в неё ввели */
function ask(text,yes,no='Отмена',keep){const form=keep&&$('sheet').classList.contains('on')?$('sheetIn'):null,top=form?form.scrollTop:0;
 return new Promise(res=>{const r=v=>{ASK_R=null;if(!v&&form){$('sheetIn').replaceWith(form);$('sheet').classList.add('on');form.scrollTop=top}res(v)};
 sheet(`<h2>${text}</h2><button class="btn" id="askY">${yes}</button><button class="btn sec" style="margin-top:10px" id="askN">${no}</button>`,el=>{el.querySelector('#askY').onclick=()=>{ASK_R=null;closeSheet();r(true)};el.querySelector('#askN').onclick=()=>closeSheet()});ASK_R=r})}

/* ---------- навигация ---------- */
let view='sum';
const TR_V=['home','cx','lib','rec'];
function show(v){view=v;['sum','hl','home','cx','lib','rec','eat','me'].forEach(x=>{const c=$('v-'+x).classList;c.toggle('hidden',x!==v);c.remove('swl','swr')});
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===(v==='me'&&window.ME_FROM&&window.ME_FROM!=='me'?(TR_V.includes(window.ME_FROM)?'home':window.ME_FROM):TR_V.includes(v)?'home':v)));document.querySelectorAll('.trTabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));window.scrollTo(0,0);render()}
document.addEventListener('click',e=>{const b=e.target.closest('.trTabs button');if(b)show(b.dataset.v)});
document.querySelector('nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b){window.ME_FROM='';if(b.dataset.v==='me')meGrp='';show(b.dataset.v);if(b.dataset.v==='me')meOpen('')}});
function render(){({sum:()=>{if(typeof renderSum==='function')renderSum()},eat:()=>{if(typeof renderFood==='function')renderFood()},hl:()=>{if(typeof renderHealth==='function')renderHealth()},home:renderHome,cx:renderCx,lib:renderLib,rec:renderRec,me:renderMe})[view]()}
function openFull(id){/* новое окно всегда выше уже открытых (раньше «Добавить упражнение» и «Инвентарь» открывались под тренировкой и мастером) */
 if(!$(id).classList.contains('on')&&!$(id).classList.contains('emb')){let z=15;/* встроенный в страницу справочник (.emb) окном не считается: из-за него тренировка вставала выше таймера кардио */document.querySelectorAll('.full.on:not(.emb)').forEach(e=>{const q=+e.style.zIndex||15;if(q<30)z=Math.max(z,q+1)});$(id).style.zIndex=Math.min(29,z)}
 WIN.watch($(id));$(id).classList.add('on');$(id).scrollTop=0}
function closeFull(id){$(id).classList.remove('on');$(id).style.zIndex='';if(id==='exd')cancelAnimationFrame(animRaf);render();if(id==='cxe')syncSoon()}

/* ================= аналитика ================= */
function weekStart(d){const x=new Date(d+'T12:00');x.setDate(x.getDate()-dow(d));return ds(x)}
function weekDates(){const d=new Date();d.setDate(d.getDate()-dow());return[...Array(7)].map((_,i)=>{const x=new Date(d);x.setDate(d.getDate()+i);return ds(x)})}
const doneOn=d=>S.hist.filter(h=>h.date===d);
/* в цель недели идёт не всё: «Запись» без тренировки (h.log), брошенная в начале тренировка (h.part) и кардио вне плана, когда в плане есть свои тренировки, не считаются.
   6.28: решение про кардио хранится в записи (h.wc, ставит normMark), чтобы новый план не менял прошлые недели */
/* 6.33: растяжка в цель недели идёт по тому же правилу, что кардио: только если стоит в плане */const wkKind=id=>{const E=EX(id);return E.t==='stretch'?'cardio':kindOf(E)};
const woCardio=h=>{const ex=h.ex||[];return ex.length>0&&ex.every(e=>e.kind==='cardio'||wkKind(e.id)==='cardio')};
function woPlanned(h){const pl=Object.values(S.week||{}).filter(Boolean);return!pl.length||pl.includes(h.cx)}
function woCounts(h){if(h.log||h.part||woFrag(h))return false;return!woCardio(h)||(h.wc!=null?!!h.wc:woPlanned(h))}
/* серия недель с выполненной целью. Прошлая неделя судится по цели, которая действовала тогда (freqAt, calc.js); неделя с паузой серию не обрывает, но и не прибавляет (care.js) */
function streaks(){const byW={};S.hist.forEach(h=>{if(!woCounts(h))return;const w=weekStart(h.date);byW[w]=byW[w]||new Set();byW[w].add(h.date)});
 const cur=weekStart(today());const keys=Object.keys(byW).sort();if(!keys.length)return{cur:0,best:0,thisWeek:0};
 let best=0,run=0;const pz=typeof carePzList==='function'&&carePzList().length;const end=new Date(cur+'T12:00');
 for(let d=new Date(keys[0]+'T12:00');d<=end;d.setDate(d.getDate()+7)){const k=ds(d);const ok=byW[k]&&byW[k].size>=freqAt(k);if(ok){run++;best=Math.max(best,run)}else if(k!==cur&&!(pz&&carePzWeek(k)))run=0}
 return{cur:run,best,thisWeek:byW[cur]?byW[cur].size:0}}
function totals(){let tons=0,bikeMin=0,km=0;S.hist.forEach(h=>(h.ex||[]).forEach(e=>{const k=kindOf(EX(e.id));const m=k==='reps'?wMul(e.id):0;e.sets.forEach(s=>{if(k==='reps')tons+=(s.w||0)*repsMul(s,e.id,m);if(k==='cardio'&&EX(e.id).t!=='act')bikeMin+=s.reps});if(e.km)km+=e.km}));
 const first={};let ups=0;S.hist.forEach(h=>(h.ex||[]).forEach(e=>{const m=Math.max(0,...e.sets.map(s=>s.w||0));if(!m)return;if(first[e.id]==null)first[e.id]=m;else if(m>first[e.id]){ups++;first[e.id]=m}}));
 const ws=S.meas.filter(m=>m.weight);const lost=ws.length>1&&S.profile.goal!=='keep'&&!(typeof goalUp==='function'&&goalUp())?Math.max(0,ws[0].weight-ws[ws.length-1].weight):0;
 /* для долгих достижений: часы, активные месяцы, стаж, дни дневника питания */
 const hours=S.hist.reduce((a,h)=>a+(h.dur||0),0)/3600;const mon={};S.hist.forEach(h=>{const k=String(h.date).slice(0,7);mon[k]=(mon[k]||0)+1});const months=Object.values(mon).filter(n=>n>=8).length;
 const firstD=S.hist.length?Date.parse(S.hist[0].date):0,lastD=S.hist.length?Date.parse(S.hist[S.hist.length-1].date):0;const tenure=firstD&&Date.now()-lastD<21*864e5?Math.floor((lastD-firstD)/864e5):0;
 const foodDays=Object.values((S.food&&S.food.days)||{}).filter(d=>(d.items||[]).length).length;const gw=S.settings.goalWeight,cw=ws.length?ws[ws.length-1].weight:0;
 return{tons:tons/1000,bikeMin,km,weightUps:ups,lost,hours,months,tenure,foodDays,goalHit:!!(S.profile.goal!=='keep'&&gw&&cw&&ws.length>1&&(ws[0].weight>gw?cw<=gw:ws[0].weight<gw&&cw>=gw))}}
function curWeight(){const ws=S.meas.filter(m=>m.weight);return ws.length?ws[ws.length-1].weight:null}

/* восстановление мышц: 0..100 */
/* усталость считается по подходам: лёгкий подход (оценка до 5) весит мало, тяжёлый (8–10) больше;
   после тяжёлой работы мышца восстанавливается дольше (крупные до ~96 ч), после лёгкой быстрее */
const rpeW=r=>!r?1:r<=3?.3:r<=5?.5:r<=7?1:r===8?1.15:1.3;
/* кардио: нагрузка по минутам. Час на велотренажёре равен четырём подходам, ходьба в 2,5 раза легче, бег и скакалка тяжелее */
function cardioLoad(E,min){const k=E.met?Math.min(1.4,E.met/7):/ходьб/i.test(E.n)?.4:/бег|спринт|скакалк|прыж/i.test(E.n)?1.4:1;return Math.min(4,min/12)*k}
function recovery(){const now=Date.now();const fat={},vol={},few=[];
 S.hist.forEach(h=>{const t=h.ts||new Date(h.date+'T19:00').getTime();const age=(now-t)/36e5;if(age>24*5||age<0)return;
  /* сколько подходов за день досталось мышце: пара подходов её не утомляет (16 отжиманий с колен красили три группы), с четырёх усталость считается полностью.
     За день, а не за запись: пять подходов, записанных по одному, утомляют так же, как пять подряд */
  const V=vol[h.date]=vol[h.date]||{};(h.ex||[]).forEach(e=>{const E=EX(e.id);if(E.t==='stretch')return;/* растяжка мышцу не утомляет */const rs=e.sets.map(x=>x.rpe||e.rate||0);let load=rs.reduce((a,r)=>a+rpeW(r),0);const known=rs.filter(Boolean);const avg=known.length?known.reduce((a,b)=>a+b,0)/known.length:0;
   if(kindOf(E)==='cardio')load=cardioLoad(E,e.sets.reduce((a,x)=>a+(+x.reps||0),0));const hk=avg>=8?1.3:avg&&avg<=5?.7:1;
   const add=(m,k)=>{if(!MUS[m])return;if(S.recOv[m]&&t<=S.recOv[m])return;const left=Math.max(0,1-age/(MUS[m].h*hk));V[m]=(V[m]||0)+(kindOf(E)==='cardio'?4:load*k);few.push([m,Math.min(1,load*k/8)*left,V])};
   E.m.forEach(m=>add(m,1));(E.m2||[]).forEach(m=>add(m,.45))})});
 few.forEach(([m,v,V])=>fat[m]=(fat[m]||0)+v*Math.pow(Math.min(1,V[m]/4),1.5));
 const r={};for(const m in MUS)r[m]=Math.round(100*(1-Math.min(1,fat[m]||0)));return r}
const recColor=p=>p<50?'#ef4444':p<90?'#f59e0b':'#4cc35b';

/* прогрессия веса */
/* целевой вес: при наборе цель взята, когда вес дошёл вверх, при похудении вниз */
function goalUp(){const G=S.settings.goalWeight,ws=S.meas.filter(m=>m.weight);return S.profile.goal==='muscle'||(S.profile.goal!=='lose'&&ws.length&&ws[0].weight<G)}
function goalReached(w){const G=S.settings.goalWeight;if(!G||!w)return false;return Math.abs(w-G)<.05||(goalUp()?w>=G:w<=G)}
/* две гантели в упражнении: поднятый вес считается за обе */
/* упражнение на каждую руку/ногу по очереди (одной рукой или попеременно): повторы пишутся на одну сторону, в объём идут обе */
function perSide(X){return!!(X&&(X.alt||X.id==='row'||/поперемен|одной рук|одной ног|(отведение|приведение|сгибание|разгибание) ноги/i.test((X.n||'')+' '+(X.aka||''))))}
/* упражнение делается ногой, а не рукой: для подписей «на ногу», «каждой ногой» */
function sideLeg(X){return!!X&&/одной ног|(отведение|приведение|сгибание|разгибание) ноги|выпад|зашагив|пистолет/i.test(X.n||'')&&!/рук/i.test(X.n||'')}
function wMul(id){const X=EX(id);/* помощь тренажёра в поднятые килограммы не идёт, как и подтягивания без веса */if(isAsst(X))return 0;if(perSide(X))return 2;return X&&X.eq&&X.eq.includes('db')&&!X.one&&!/одной|гоблет|пуловер/i.test(X.n||'')?2:1}
/* повторы подхода с учётом снарядов и сторон: если левая и правая записаны отдельно, берём их сумму, а не меньшую ×2 */
function repsMul(s,id,m){if(m==null)m=wMul(id);return m===2&&typeof sdHas==='function'&&sdHas(s)&&perSide(EX(id))?s.l+s.r:(s.reps||0)*m}
function lastFor(id){for(let i=S.hist.length-1;i>=0;i--){const e=(S.hist[i].ex||[]).find(x=>x.id===id);if(e)return e}return null}
/* рабочий вес из записи истории. В неделю программы легче или тяжелее комплекса это вес комплекса (e.pg, prog.js): новый план и новое упражнение не берут чужой */
const lastW=L=>L.pg?L.pg.w:topW(L.sets.filter(s=>s.done!==false).map(s=>s.w||0));
function suggestion(item){const E=EX(item.ex);if(kindOf(E)!=='reps')return null;/* после перерыва прибавлять рано */if(typeof coGap==='function'&&coGap(item.ex)>=CO_GAP[0])return null;if(typeof pgMute==='function'&&pgMute(item))return null;const e=typeof pgLast==='function'?pgLast(item.ex):lastFor(item.ex);if(!e||!e.full)return null;
 const used=topW(e.sets.map(s=>s.w||0));const rt=exRate(e);
 if(item.w<0){/* гравитрон: растём, убавляя помощь */if(rt>=8)return{t:`Прошлый раз было ${rt>=9?'на пределе':'тяжело'} (${rt} из 10). Помощь ${num(-item.w)} кг пока не убавляй, закрепи.`};if(used<item.w)return null;const nw=Math.min(0,+(item.w+(item.step||5)).toFixed(2));return{up:1,nw,nr:0,t:`Прошлый раз всё чисто${rt?' и по ощущениям '+rt+' из 10':''}. Пора убавить помощь: ${num(-item.w)} → ${nw?num(-nw)+' кг':'без помощи'}`}}
 if(rt>=8&&item.w)return{t:`Прошлый раз было ${rt>=9?'на пределе':'тяжело'} (${rt} из 10). Вес ${kg(item.w)} пока не прибавляй, закрепи.`};
 if(!item.w){if(item.ex==='squat')return{t:'Все подходы чистые. Проверь технику камерой; если зелёная, переходи на гоблет-присед с гантелью.'};{const n=Math.max(1,Math.min(5,Math.round(item.reps*.2)));return{up:1,nw:0,nr:item.reps+n,t:`Все подходы чистые: добавь ${n} ${plur(n,'повторение','повторения','повторений')} (${item.reps} → ${item.reps+n}) или вес.`}}}
 if(used>=item.w){const st=item.step||(E.eq.includes('bb')?2.5:1);const nx=invNext(E,item.w,1);if(nx&&nx.max)return{t:`Вес ${kg(item.w)} — максимум твоего инвентаря. Расти повторами: +2 в каждом подходе, или медленнее опускай.`};const nw=nx?nx.v:+(item.w+st).toFixed(2);/* следующий вес инвентаря намного тяжелее: сначала растём повторами */if(nw>item.w*1.15&&item.reps<16)return{up:1,nw:item.w,nr:Math.min(16,item.reps+2),t:`Прошлый раз всё чисто. Следующий вес ${kg(nw)} намного тяжелее, поэтому сначала повторы: ${item.reps} → ${Math.min(16,item.reps+2)}. Дойдёшь до 16, перейдём на ${kg(nw)}`};return{up:1,nw,nr:nw>item.w*1.15?10:0,t:`Прошлый раз всё чисто${rt?' и по ощущениям '+rt+' из 10':''}. Пора прибавить: ${kg(item.w)} → ${kg(nw)}`+(nw>item.w*1.5?'. Это большой шаг: сначала доведи повторы до '+(item.reps+4)+', на новом весе начни с меньшего числа повторов':'')}}return null}

/* ИИ-тренер (правила) */
function coachTips(){const t=[];const st=streaks();const goal=S.profile.freq||3;const d=dow();const td=today();
 /* итог прошлой недели: в понедельник и вторник */
 if(d<=1&&S.hist.length){const w0=weekStart(dAgo(7)),n=new Set(S.hist.filter(h=>weekStart(h.date)===w0&&woCounts(h)).map(h=>h.date)).size;const was=S.hist.some(h=>h.date<w0);const g0=freqAt(w0);if(n>=g0)t.push(`Прошлая неделя: ${n} из ${g0}, цель выполнена. Так держать!`);else if(n>0)t.push(`Прошлая неделя: ${n} из ${g0}.`+(st.thisWeek?'':' На этой добери: первая тренировка задаёт тон.'));else if(was)t.push('Прошлая неделя прошла без тренировок. С возвращением: начни с лёгкой, веса можно взять чуть меньше.')}
 const left=7-d;const need=goal-st.thisWeek;
 if(woOn(td).length)t.push('Сегодня ты уже потренировался. Отдых и сон сейчас важнее всего.');
 else if(need>0)t.push(`На этой неделе ${st.thisWeek} из ${goal} тренировок.`+(need>left?' До воскресенья цель уже не закрыть, но любая тренировка пойдёт на пользу.':need===left?(left>1?' Чтобы закрыть цель, нужны тренировки сегодня и каждый день до воскресенья.':' Чтобы закрыть цель, нужна тренировка сегодня.'):` Осталось ${need}, впереди ${left} ${left===1?'день':left<5?'дня':'дней'}.`));
 else t.push(`Цель недели выполнена: ${st.thisWeek} из ${goal}. Так держать!`);
 const cid=S.week[d];const c=S.cx.find(x=>x.id===cid);const rec=recovery();
 if(c&&!woOn(td).length){const ms=[...new Set(c.items.flatMap(i=>EX(i.ex).m))];const tired=ms.filter(m=>rec[m]<60);
  if(tired.length)t.push(`${tired.map(m=>MUS[m].n).join(', ')} ещё восстанавливаются (${tired.map(m=>rec[m]+'%').join(', ')}). Сегодня можно легче или выбрать тренировку на свежие мышцы.`);
  const ups=c.items.map(suggestion).filter(x=>x&&x.up);if(ups.length)t.push(ups[0].t.replace('Прошлый раз всё чисто. ',''));}
 try{if(typeof healthReport==='function'){const R=healthReport();if(R.ready&&!woOn(td).length)t.unshift(`Готовность ${R.ready.v} из 100. ${R.ready.t}.`)}}catch(e){}
 const ws=S.meas.filter(m=>m.weight);if(!ws.length)t.push('Запиши вес, чтобы видеть прогресс и точнее считать калории.');
 else{const days=Math.round((Date.now()-new Date(ws[ws.length-1].date+'T12:00'))/864e5);if(days>=7)t.push(`Последнее взвешивание ${days} ${plur(days,'день','дня','дней')} назад. Встань на весы утром натощак.`);
  const ch=wChange(28);if(ch!=null){const g=S.profile.goal,per='За 4 недели'/* тот же срок, что в «Становлюсь ли я лучше» и на «Теле» */,a=num(Math.abs(ch).toFixed(1));t.push(g==='keep'?(Math.abs(ch)<=1?'Вес держится ровно: это и есть твоя цель.':`${per} вес ${ch<0?'снизился':'вырос'} на ${a} кг. Цель у тебя «держать форму»: проверь питание.`):g==='muscle'||(typeof goalUp==='function'&&goalUp())?(ch>0.2?`${per} вес вырос на ${a} кг. Идёшь к цели.`:ch<-0.5?`${per} вес снизился на ${a} кг, а цель набрать. Добавь калорий и белка.`:'Вес стоит на месте. Для набора добавь 200–300 ккал в день.'):(ch<0?`${per} ты сбросил ${a} кг. Отличный темп!`:ch>0.5?`${per} вес вырос на ${num(ch.toFixed(1))} кг. Проверь питание: дефицит 300–500 ккал в день.`:'Вес стоит на месте. Попробуй добавить ещё один день кардио или уменьшить порции.'))}}
 if(!S.flags.checked&&S.cx.some(c=>c.items.some(i=>EX(i.ex).chk)))t.push('Проверь технику камерой: кнопка «Техника» на «Тренировках».');
 return t}
const coachHint=()=>syncOn()?'ИИ NookFit отвечает прямо в приложении. Своего ИИ можно подключить в «Облако и ИИ».':'Хочешь разбор от ИИ? Войди в аккаунт: «Аккаунт» → «Облако и ИИ».';
function coachCard(full){const t=coachTips();const n=S.coachNote;
 const note=n&&n.text?`<div style="margin:6px 0 2px;font-size:14px;white-space:pre-wrap">${md(n.text)}</div><div class="mut xs">сообщение от твоего ИИ · ${new Date(n.ts).toLocaleDateString('ru-RU')}</div>`:'';
 if(full)return`<div class="coach"><div class="hd">✦ ИИ-ТРЕНЕР</div>${note}<ul>${t.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><div class="mut xs" style="margin-top:6px">${coachHint()}</div></div>`;
 return`<button class="coach" id="coachOpen" style="display:block;width:100%;text-align:left"><div class="row"><div class="hd sp">✦ ИИ-ТРЕНЕР</div><span class="mut xs">все советы ›</span></div>${note}<div style="font-size:14px;margin-top:4px">${esc(t[0]||'')}</div></button>`}
function coachSheet(){sheet(coachCard(true)+`<div class="grid2" style="margin-top:6px"><button class="btn sec" id="coGo">Облако и ИИ</button><button class="btn" data-close>Закрыть</button></div>`,el=>el.querySelector('#coGo').onclick=()=>{closeSheet();meGrp='cloud';show('me')})}
document.addEventListener('click',e=>{if(e.target.closest('#coachOpen'))coachSheet()});
/* ===== «Сейчас»: состояние дня, подбадривание и один следующий шаг ===== */
/* 6.28: ступени и названия те же, что в «Достижениях» (ACH_FAM); полученное не предлагаем, даже если серия с тех пор оборвалась */
function achNext(){const st=streaks(),x=Object.assign({bestStreak:st.best},totals());let best=null;
 ['w','ton','streak'].forEach(k=>{const F=ACH_FAM.find(f=>f.k===k),q=achFam(F,x);if(!q.nx)return;const cur=k==='streak'?st.cur:q.val,p=cur/q.nx;if(p<.6||best&&p<=best.p)return;
  const n=Math.max(.1,Math.round((q.nx-cur)*10)/10);best={p,t:`До достижения «${ACH.find(a=>a.id===F.L[q.lv][0]).n}»: ещё ${num(n)} ${achU(F,n)}.`}});return best&&best.t}
function dayNow(scope){const td=today(),st=streaks(),goal=S.profile.freq||3,done=woOn(td).length>0,dp=dpOn(td)[0],need=goal-st.thisWeek;const hr=new Date().getHours();const tr=[],hl=[];
 /* заголовок: коротко о состоянии и с поддержкой */
 const head=/* пауза: не зовём на тренировку */typeof carePause==='function'&&carePause()&&!S.active&&!done?(carePause().why==='sick'?'Ты на паузе: выздоравливай, серии не сгорят':'Ты на паузе: отдыхай, серии не сгорят'):S.active?'Тренировка идёт. Продолжай!':done?(woPartDay(td)?'Тренировка сделана частично':'Тренировка сделана. Ты молодец!'):need<=0&&S.hist.length?'Цель недели выполнена. Так держать!':st.cur>=2?`Серия ${st.cur} нед. подряд. Не сбивай!`:!S.hist.length?(dp||S.cx.find(x=>x.id===S.week[dow()])?'Начни с малого: одна тренировка сегодня':'Сегодня день отдыха. Начнёшь в день по плану'):hr<12?'Хорошее утро, чтобы сделать шаг к цели':'Каждый подход приближает к цели';
 /* тренировки */
 const cid=S.week[dow()];const c=S.cx.find(x=>x.id===cid);const noPlan=!Object.values(S.week).some(Boolean);
 if(S.active)tr.push({i:'▶',t:'Тренировка идёт: '+S.active.title+'.',b:'Продолжить',go:'resume'});
 else if(dp&&!done)tr.push({i:'🏋',t:`Сегодня запланировано: ${dp.title}.`,to:'now:today'});
 else if(noPlan)tr.push({i:'🗓',t:'Плана на неделю пока нет. Соберу за минуту под твою цель и инвентарь.',b:'Собрать план',go:'plan'});
 else if(c&&!done)tr.push({i:'🏋',t:`Сегодня по плану: ${c.name}.`,to:'now:today'});
 else if(!c&&!done)tr.push({i:'🌿',t:'Сегодня день отдыха. Прогулка 30–40 минут пойдёт в зачёт активности.',to:'go:rec'});
 /* тренировка уже сделана: сначала факт, затем одно действие — карта восстановления */
 else if(done)try{const L=woOn(td).slice(-1)[0],m=L&&L.dur?durMin(L.dur):0,R=recovery(),ks=Object.keys(MUS),fr=ks.filter(k=>R[k]>=90).length;tr.push({i:'💪',t:`Тренировка завершена${m?' · '+m+' мин':''}. Готовы ${fr} из ${ks.length} групп мышц, остальные восстанавливаются.`,b:'Восстановление',go:'rec'})}catch(e){}
 /* пока тренировка идёт, советы про «сегодня отдых» и «уже потренировался» только спорят с ней */if(!S.active)coachTips().forEach(t=>/^Запиши вес/.test(t)?tr.push({i:'⚖',t,b:'Записать вес',go:'meas'}):/камерой/.test(t)?tr.push({i:'📷',c:'#3a9be8',t,b:'Проверить технику',go:'chk'}):tr.push({i:'•',t,to:/^Готовность/.test(t)?'now:ready':/взвешивание|^За .*вес|^За .*сбросил|^Вес (держится|стоит)/.test(t)?'body:weight':/недел|потренировался/.test(t)?'me:hist':/восстанавлива/.test(t)?'go:rec':c&&!done?'now:today':'go:rec'}));const an=achNext();if(an)tr.push({i:'🏆',t:an,b:'Достижения',go:'hist'});
 /* здоровье */
 try{const h=hcState();const n=nightsLast(2).pop();if(n){const hh=n.min/60;hl.push({i:'🌙',t:hh<6?`Сон ${fmH(n.min)}: мало. Сегодня нагрузку лучше полегче и лечь пораньше.`:n.min<SLEEP_LOW?`Сон ${fmH(n.min)}: чуть меньше нормы. Постарайся лечь на полчаса раньше.`:`Сон ${fmH(n.min)}: выспался, сил на день хватит.`})}
  const t=hlToday(),g=hlGoals();/* без доступа число за день неполное: советовать по нему нельзя */if(hcNoAcc())hl.push({i:'⌚',t:'Нет доступа: '+(srcOn()||{n:''}).n+'. Данные здоровья не обновляются.',b:'Открыть',go:'acc'});else if(h.on||t.steps){const left=g.steps-t.steps;hl.push(left>0?{i:'👟',p:t.steps/g.steps,t:`Шаги: ${t.steps.toLocaleString('ru-RU')} из ${g.steps.toLocaleString('ru-RU')}. До цели около ${Math.max(5,Math.round(left/100/5)*5)} минут ходьбы.`}:{i:'👟',t:`Цель по шагам выполнена: ${t.steps.toLocaleString('ru-RU')}. Отлично!`})}
  const rn=restNow(),base=restBase();if(rn&&base){if(rn-base>=7)hl.push({i:'❤',t:`Пульс покоя на ${Math.round(rn-base)} выше обычного: так бывает при недосыпе или начале простуды. Не перегружайся.`})}
  }catch(e){}
 try{const fs=foodSum(),fg=foodGoals();if(fs.n||fs.water){if(fs.water<fg.water*.5&&hr>=13)hl.push({i:'💧',t:`Воды ${litr(fs.water)} из ${litr(fg.water)} л. Выпей стакан сейчас.`,b:'Записать',go:'food'});if(fs.n&&fs.p<fg.p*.5&&hr>=17)hl.push({i:'🥗',t:`Белка ${fs.p} из ${fg.p} г. Добавь творог, яйца, мясо или рыбу.`,b:'Дневник',go:'food'})}
  else hl.push({i:'🥗',t:'Запиши еду и воду: дневник покажет, хватает ли белка и есть ли дефицит калорий.',b:'Открыть дневник',go:'food'})}catch(e){}
 const ws=S.meas.filter(m=>m.weight);if(!ws.length)hl.push({i:'⚖',t:'Запиши вес, чтобы видеть прогресс и точнее считать калории.',b:'Записать вес',go:'meas'});
 else{const days=Math.round((Date.now()-new Date(ws[ws.length-1].date+'T12:00'))/864e5);if(days>=7)hl.push({i:'⚖',t:`Последнее взвешивание ${days} ${plur(days,'день','дня','дней')} назад. Встань на весы утром натощак.`,b:'Записать вес',go:'meas'});
  const gw=S.settings.goalWeight,cw=wNow();if(gw&&cw>gw)hl.push({i:'🎯',t:`До целевого веса осталось ${num((cw-gw).toFixed(1))} кг, по весу за 7 дней (${num(+cw.toFixed(1))} кг).`})}
 hl.push(...setupTips());
 let hHead=head;try{const t=hlToday(),g=hlGoals();const pr=(Math.min(1,t.kcal/g.kcal)+Math.min(1,t.steps/g.steps)+Math.min(1,t.min/g.min))/3;
  hHead=typeof carePause==='function'&&carePause()&&!S.active&&!done?(carePause().why==='sick'?'Ты на паузе: выздоравливай, серии не сгорят':'Ты на паузе: отдыхай, серии не сгорят'):pr>=1?'Все цели дня закрыты. Отличный день!':done?(woPartDay(td)?'Тренировка сделана частично':'Тренировка сделана. Теперь отдых, вода и сон'):pr>=.6?'Больше половины дневной цели. Осталось немного!':pr>.05?'День начат. Добавь немного движения':dp&&!done?'Сегодня запланировано: '+dp.title:(S.cx.find(x=>x.id===S.week[dow()])&&!done)?'Сегодня по плану: '+S.cx.find(x=>x.id===S.week[dow()]).name:hcState().on?(hr<12?'Новый день: начни с короткой прогулки':'Движения сегодня мало: пройдись 15 минут'):((typeof cycModeHead==='function'&&cycModeHead())||(noPlan?'Начни с плана на неделю':need<=0?'Цель недели выполнена. Так держать!':'Сегодня день отдыха. Прогулка будет кстати'))}catch(e){}
 const tips=scope==='hl'?hl.concat(tr.slice(0,1)):tr;return{head:scope==='hl'?hHead:head,tips,all:scope==='hl'?hl.concat(tr):tr.concat(hl)}}
/* подсказка карточкой: цветной значок, короткий заголовок, одна строка, кнопка-чип */
const TIP_C={'💪':'#19b5a5','🌙':'#8b7cf6','👟':'#58b947','🥗':'#f2a33c','🏋':'#5b6cf0','💧':'#38bdf8','⚖':'#35c26b','❤':'#f0564f','🏆':'#f5a623','🎯':'#ec6ead','⌚':'#8b7cf6','🗓':'#ef6b5e','🌿':'#3bb273','▶':'#5b6cf0','🔥':'#f5683c','⚡':'#8b6cf0','⏱':'#3a9be8','💡':'#f5a623'};
function tipSplit(t){t=String(t).trim();const c=[t.indexOf('. '),t.indexOf(': ')].filter(i=>i>=8&&i<=46).sort((a,b)=>a-b);if(!c.length){const j=t.indexOf(', ');if(j>=8&&j<=40&&t.length>44)c.push(j);else return[t.replace(/\.$/,''),'']}const i=c[0];let s=t.slice(i+2).trim().replace(/\.$/,'');return[t.slice(0,i),s.charAt(0).toUpperCase()+s.slice(1)]}
const TIP_TO={'🌙':'met:sleep','👟':'met:steps','❤':'met:hr','🥗':'go:eat','💧':'go:eat','⚖':'body:weight','🎯':'body:weight','🏋':'go:home','🌿':'go:home','🏆':'me:hist','💡':'go:home','⌚':'now:hc','🗓':'now:plan','▶':'now:resume','🔥':'met:kcal','⚡':'met:load','⏱':'met:min'};
/* единый переход: met:показатель, body:раздел тела, go:вкладка, me:раздел аккаунта, now:действие */
function tipGo(go){if(!go)return;closeSheet();const[k,v]=go.split(':');if(k==='now')nowGo(v);else if(k==='met'){if(typeof openMet==='function')openMet(v)}else if(k==='body'){if(typeof openBody==='function')openBody(v)}else if(k==='me'){/* это окна, а не страницы «Аккаунта»: раньше открывалась пустая */if(v==='dev'||v==='src')return nowGo(v==='dev'?'dev':'hc');window.ME_FROM=view;meGrp=v;show('me')}else if(k==='go'){if(v==='cloud'){meGrp='cloud';show('me')}else{const same=view===v;/* 6.25: переход «на Здоровье» из других мест открывает «Обзор», а не последнюю выбранную вкладку (у Rufat открывалось «Личное») */if(v==='hl'&&!same&&typeof HLT!=='undefined')HLT='ov';/* 6.28: дневник из других мест открывается на сегодня, а не на дне, который смотрели последним */if(v==='eat'&&!same)openFood();else show(v);if(same)setTimeout(()=>tipFlash(document.querySelector(v==='home'?'#nextBox':'#v-'+v+' .card')),60)}}}
/* 5.57: Rufat 22.12 — напомнить про оборудование и сторонние данные, пока их нет. После подключения уходят сами, ✕ скрывает насовсем */
function setupTips(){const off=S.settings.tipOff||{},L=[];try{
 if(!off.dev&&!devList().length)L.push({i:'⌚',set:'dev',t:'Добавь своё оборудование. Браслет, часы, весы, датчик пульса или тренажёр.',b:'Добавить',go:'dev',to:'now:dev'});
 if(!off.src&&!srcOn())L.push({i:'📊',set:'src',c:'#3a9be8',t:'Подключи сторонние данные. Сон, шаги и вес из приложения, которым уже пользуешься.',b:'Подключить',go:'hc',to:'now:hc'})}catch(e){}return L}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tipoff]');if(!b)return;const k=b.dataset.tipoff;S.settings.tipOff=Object.assign({},S.settings.tipOff,{[k]:1});save();const r=b.closest('.tp');if(r)r.remove();render();toast('Скрыто. Найдёшь в настройках: «'+(k==='dev'?'Мои устройства':'Сторонние данные')+'»')});
function tipRow(x){const ic=x.i==='•'||!x.i?'💡':x.i;const col=x.c||TIP_C[ic]||'#5b6cf0';const[h,s]=tipSplit(x.t);const to=x.to===0?'':(x.to||TIP_TO[ic]||'');
 return`<div class="tp"${to?` data-tip="${to}" role="button"`:''}><span class="tpi" style="background:${col}">${ic}</span><div class="sp"><b>${esc(h)}</b>${s?`<div class="mut sm">${esc(s)}</div>`:''}${x.p!=null?`<div class="bar" style="margin-top:6px"><i style="width:${Math.round(Math.max(0,Math.min(1,x.p))*100)}%;background:${col}"></i></div>`:''}${x.b?`<button class="tpb" data-now="${x.go}" style="--c:${col};margin-top:8px">${esc(x.b)} ›</button>`:''}</div>${x.set?`<button class="tpx" data-tipoff="${x.set}" aria-label="Скрыть подсказку">✕</button>`:to&&!x.b?'<span class="mut">›</span>':''}</div>`}
document.addEventListener('click',e=>{if(e.target.closest('.tpb,.tpx'))return;const r=e.target.closest('[data-tip]');if(r)tipGo(r.dataset.tip)});
/* готовые просьбы для своего ИИ: копируем текст и открываем «Поделиться», если телефон умеет */
const AI_ASK=[['📊','Разбери мою неделю','Посмотри мои данные в приложении NookFit за последние 7 дней: тренировки, сон, пульс, шаги, питание и вес. Коротко скажи, что хорошо, что плохо и что сделать на этой неделе. Оставь итог сообщением в приложении.'],['🛠','Поправь план','Посмотри мой план тренировок в приложении NookFit, историю, восстановление мышц и инвентарь. Предложи правки под мою цель и, если я соглашусь, внеси их в комплексы и расписание.'],['📷','Посчитай еду по фото','Посчитай еду по фото в приложении NookFit: посмотри фото на расчёт и запиши блюда в дневник питания с калориями и БЖУ.'],['🍽','Что съесть на ужин','Посмотри мой дневник питания в приложении NookFit за сегодня и цели по калориям и БЖУ. Предложи 2–3 варианта ужина, чтобы уложиться в цель, с примерными граммами.']];
const AI_APP={claude:['Claude',t=>'https://claude.ai/new?q='+encodeURIComponent(t)],chatgpt:['ChatGPT',t=>'https://chatgpt.com/?q='+encodeURIComponent(t)],gemini:['Gemini',()=>'https://gemini.google.com/app'],other:['Другой',null]};
function aiAsks(){const k=S.settings.aiApp;return`<div class="row wrapf" style="gap:8px;margin-top:10px">${AI_ASK.map((a,i)=>`<button class="chip aiq" data-aiq="${i}">${a[0]} ${a[1]}</button>`).join('')}</div><div class="mut xs" style="margin-top:8px">${k&&AI_APP[k]?`Нажми на просьбу: откроется новый чат (${AI_APP[k][0]}) с готовым текстом.`:'Нажми на просьбу: откроется чат твоего ИИ с готовым текстом.'} <button class="lnk" data-aipick="1" style="font-size:12px">${k?'Сменить ИИ':'Выбрать ИИ'}</button></div>`}
function aiPick(then){sheet(`<h2>Каким ИИ ты пользуешься?</h2><div class="mut sm">Просьбы будут открываться сразу в нём, в новом чате.</div><div class="list" style="margin-top:8px">${Object.entries(AI_APP).map(([k,v])=>`<button class="row" data-aik="${k}" style="width:100%;text-align:left;padding:12px 0"><span class="sp"><b>${v[0]}</b>${k==='other'?'<div class="mut xs">текст скопируется, откроется «Поделиться»</div>':k==='gemini'?'<div class="mut xs">текст скопируется, останется вставить</div>':''}</span><span class="mut">${S.settings.aiApp===k?'✓':'›'}</span></button>`).join('')}</div><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>el.onclick=e=>{const b=e.target.closest('[data-aik]');if(!b)return;S.settings.aiApp=b.dataset.aik;save();closeSheet();render();if(then!=null)aiAsk(then);else toast('Мой ИИ: '+AI_APP[S.settings.aiApp][0])})}
async function aiAsk(i){const a=AI_ASK[i];if(!a)return;const k=S.settings.aiApp;if(!k||!AI_APP[k])return aiPick(i);let cp=false;try{await navigator.clipboard.writeText(a[2]);cp=true}catch(e){}
 const mk=AI_APP[k][1];if(mk){const u=mk(a[2]);window.__aiUrl=u;try{window.open(u,'_system')}catch(e){}toast(k==='gemini'?'Текст скопирован: вставь его в чат':'Открываю '+AI_APP[k][0]+'…');return}
 try{if(navigator.share){await navigator.share({text:a[2]});return}}catch(e){}
 if(cp)toast('Скопировано. Вставь в чат своего ИИ');else sheet(`<h2>${a[0]} ${a[1]}</h2><div class="tip" style="user-select:all">${esc(a[2])}</div><div class="mut sm" style="margin-top:8px">Выдели текст, скопируй и отправь своему ИИ.</div><button class="btn" data-close style="margin-top:14px">Готово</button>`)}
document.addEventListener('click',e=>{if(e.target.closest('[data-aipick]'))aiPick()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-aiq]');if(b)aiAsk(+b.dataset.aiq)});
function nowCard(scope){const N=dayNow(scope);const top=N.tips.slice(0,scope==='hl'?3:2);const act=top.find(x=>x.b);
 return`<div class="now"><div class="row"><div class="hd sp">СЕЙЧАС</div><button class="nowAll mut xs" data-scope="${scope}">все советы ›</button></div><b class="nh">${esc(N.head)}</b>${top.map(tipRow).join('')}</div>`}
function tipFlash(el){if(!el)return;el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.remove('tflash');void el.offsetWidth;el.classList.add('tflash');setTimeout(()=>el.classList.remove('tflash'),1300)}
function nowGo(go){if(!go)return;closeSheet();if(go==='today'){show('home');setTimeout(()=>tipFlash($('nextBox')),60)}else if(go==='ready'){if(typeof readySheet==='function')readySheet()}else if(go==='trends'){if(typeof openTrends==='function')openTrends();else show('hl')}else if(go==='resume'){show('home');const b=document.querySelector('#nextBox [data-act=resume]');if(b)b.click()}
 else if(go==='plan')planWizard();
 else if(go==='hist'){window.ME_FROM=view;meGrp='hist';show('me')}else if(go==='hc')openSrc();else if(go==='dev')openStg('Мои устройства')
 else if(go==='acc')openSrc((srcOn()||{}).id)
 else if(go==='chk')chkPick();else if(go==='rec')show('rec');else if(go==='food')openFood();else if(go==='meas')addMeas()}
function nowSheet(scope){const N=dayNow(scope);const n=S.coachNote;const note=n&&n.text?`<div class="coach"><div class="hd">✦ ОТ ТВОЕГО ИИ · ${new Date(n.ts).toLocaleDateString('ru-RU')}</div><div style="margin:6px 0 2px;font-size:14px;white-space:pre-wrap">${md(n.text)}</div></div>`:'';
 sheet(`<div class="sban" style="margin:0 0 10px;padding:14px 16px"><div class="sm" style="opacity:.85;position:relative">Советы на сегодня</div><b style="display:block;font-size:18px;margin-top:2px">${esc(N.head)}</b></div>${note}<div>${N.all.filter((x,i,a)=>a.findIndex(y=>String(y.t).slice(0,24)===String(x.t).slice(0,24))===i).map(tipRow).join('')}</div>${syncOn()?`<div class="coach" style="margin-top:10px"><div class="hd">✦ СПРОСИ ИИ</div>${aiAsks()}</div>`:`<div class="mut xs" style="margin-top:8px">${coachHint()}</div>`}
 <button class="btn" data-close style="margin-top:10px">Закрыть</button>`)}
document.addEventListener('click',e=>{const a=e.target.closest('.nowAll');if(a)return nowSheet(a.dataset.scope);const b=e.target.closest('[data-now]');if(b)nowGo(b.dataset.now)});
/* меню «Ещё» на «Тренировках»: редкое не занимает экран */
function homeMenu(){const T=totals();const w=curWeight();const MC={prog:'#3bb273',pause:'#8b7cf6',hist:'#f5a623',plan:'#ef6b5e',cx:'#5b6cf0',chk:'#3a9be8',inv:'#19b5a5',cloud:'#8b7cf6',stg:'#6b7280'};const row=(g,ic,n,sub)=>`<button class="srow" data-hm="${g}" style="width:100%;text-align:left"><span class="tpi" style="width:36px;height:36px;border-radius:12px;background:${MC[g]||'#5b6cf0'};color:#fff;font-size:18px;margin-right:10px;flex:none">${ic}</span><span class="sp"><b>${n}</b><div class="mut xs">${esc(sub||'')}</div></span><span class="mut">›</span></button>`;
 sheet(`<h2>Ещё</h2><div class="stats" id="stats" style="margin:10px 0"><div class="stat"><b>${woTotal()}</b><span class="mut xs">${plur(woTotal(),'тренировка','тренировки','тренировок')}</span></div><div class="stat"><b>${num(T.tons.toFixed(1))}</b><span class="mut xs">тонн поднято</span></div><div class="stat"><b>${w?num(w):'—'}</b><span class="mut xs">${T.lost?(T.lost>0?'−':'+')+num(Math.abs(T.lost).toFixed(1))+' кг':'вес, кг'}</span></div></div>
 ${row('hist','🏆','История и достижения',meSub('hist'))}${row('plan','🗓','Собрать план на неделю','мастер: цель, дни, инвентарь')}${typeof pgSub==='function'?row('prog','📈','Программа',pgSub()):''}${row('cx','📋','Комплексы',S.cx.length?S.cx.length+' компл.':'пока нет')}${row('chk','📷','Проверить технику','камера считает повторы и подсказывает ошибки')}${row('inv','🏋','Инвентарь и ограничения',meSub('inv'))}${typeof carePause==='function'?row('pause','⏸','Пауза',carePause()?'идёт'+(carePause().t?' по '+careDay(carePause().t):'')+', нажми, чтобы вернуться':'болею или в отпуске: серии не сгорят'):''}${row('cloud','✦','Свой ИИ',syncOn()?'подключён':'подключить ИИ-тренера')}${row('stg','⚙','Настройки','звук, камера, тема, напоминания')}
 <button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,el=>{el.onclick=e=>{const b=e.target.closest('[data-hm]');if(!b)return;const g=b.dataset.hm;closeSheet();if(g==='pause')carePzSheet();else if(g==='plan')planWizard();else if(g==='prog')pgOpen();else if(g==='cx')show('cx');else if(g==='chk')chkPick();else if(g==='stg')openSettings();else{window.ME_FROM=view;meGrp=g;show('me')}}})}
/* выбор упражнения для проверки камерой */
/* c — комплекс выбранного дня: его упражнения идут первыми */
function chkPick(c){const D=c?c.items.map(i=>EX(i.ex)).filter(E=>E.chk||kindOf(E)==='reps'):[];const L=Object.entries(CHK_NAMES).concat([['auto','Любое другое упражнение']]);
 sheet(`<h2>📷 Что проверяем?</h2><div class="mut sm">Камера считает повторы и подсказывает ошибки. Поставь телефон так, чтобы тебя было видно целиком.</div>${D.length?`<h3 style="margin-top:14px">Из плана на день</h3><div class="list" style="margin-top:4px">${D.map(E=>`<div class="row" data-act="check" data-id="${E.chk||'auto'}" data-nm="${esc(E.n)}" style="cursor:pointer"><div class="th">${thumb(E)}</div><b class="sp">${esc(E.n)}</b><span class="mut">›</span></div>`).join('')}</div><h3 style="margin-top:14px">Все</h3>`:''}<div class="row wrapf" style="gap:8px;margin-top:12px">${L.map(([id,n])=>`<button class="chip" data-act="check" data-id="${id}">${n}</button>`).join('')}</div><button class="btn sec" data-close style="margin-top:14px">Отмена</button>`)}

/* ================= ТРЕНИРОВКА (главная) ================= */
let selDay=dow();
function cxCard(c,opts={}){const lk=!opts.plain;const ms=[...new Set(c.items.flatMap(i=>EX(i.ex).m))];const rec=recovery();
 return`<div class="mchips">${ms.slice(0,6).map(m=>`<span class="mchip"${lk?` data-msh="${m}" style="cursor:pointer"`:''}><i style="background:${recColor(rec[m])}"></i>${MUS[m].n}</span>`).join('')}</div>
 ${opts.noTh?'':`<div class="thumbs">${c.items.map(i=>`<div class="th"${lk?` data-ex="${i.ex}" style="cursor:pointer"`:''}>${thumb(EX(i.ex))}</div>`).join('')}</div>`}`}
function itemLine(i){const E=EX(i.ex);const k=kindOf(E);if(k==='cardio')return`${i.reps} мин`;if(k==='time')return`${i.sets}×${i.reps} с`;const ps=perSide(E),db=i.w>0&&!ps&&wMul(i.ex)===2;return`${i.sets}×${i.reps}${ps?(sideLeg(E)?' на ногу':' на руку'):''} · ${kg(i.w)}${db?' ×2':''}`}
function homeSum(){const sk=streaks(),rc=recovery(),LW=loadWeek();const it=[['hist',sk.thisWeek+' из '+(S.profile.freq||3),'трен. за неделю'],['hist',sk.cur,'серия, недель'],['hl',LW.total,'кардиобаллы'],['rec',Object.keys(MUS).filter(m=>rc[m]>=90).length,'мышц свежие']];
 const cs=['#5b6cf0','#f5683c','#8b6cf0','#19b5a5'];return`<div class="sum">${it.map(([g,v,n],i)=>`<button data-hg="${g}" class="smc" style="--c:${cs[i]}"><b>${v}</b><span>${n}</span></button>`).join('')}</div>`}

/* быстрый старт, история и нагрузка на «Тренировках» */
function homeQuick(){const q=(id,ic,n,col)=>`<button class="qs" id="${id}"><span style="background:${col}">${ic}</span><b>${n}</b></button>`;
 return`<div class="qsr">${q('freeBtn','🏋','Комплекс','#5b8def')}${q('genBtn','⚡','На свежие','#3bb273')}${q('qsBike','🚴','Кардио','#f5a623')}${q('qsChk','📷','Техника','#8b6cf0')}${q('qsPlan','🗓','План','#ef6b5e')}</div>`}
function homeHist(){const L=S.hist.slice(-3).reverse();let ld='';try{const t=loadWeek().total;ld=`<button class="card" id="homeLoad" style="display:block;width:100%;text-align:left;margin-top:10px"><div class="row"><b class="sp">Нагрузка за 7 дней</b><b>${t}</b><span class="mut xs" style="margin-left:4px">кардиобаллов ›</span></div>${typeof metScale==='function'?metScale(t,[50,100,150],['Низкая','Средняя','Хорошая','Высокая'],['#7cc4ff','#8fd16a','#3bb273','#f5b82e']):''}</button>`}catch(e){}
 return`<div class="card" style="margin-top:10px"><div class="row"><h3 class="sp">История</h3><button class="lnk" id="homeHistAll">Все ›</button></div>${L.length?`<div class="list" style="margin-top:4px">${L.map(h=>`<div class="row" data-hh="${S.hist.indexOf(h)}" style="cursor:pointer"><span class="tpi" style="width:38px;height:38px;border-radius:19px;background:${h.ex&&h.ex.some(e=>kindOf(EX(e.id||e.ex))==='cardio')?'#f5a623':'#5b6cf0'};color:#fff">${h.ex&&h.ex.some(e=>kindOf(EX(e.id||e.ex))==='cardio')?'🚴':'🏋'}</span><span class="sp"><b>${esc(h.title||'Тренировка')}</b><div class="mut xs">${DAYN[dow(h.date)]}, ${dshort(h.date)} · ${Math.round((h.dur||0)/60)} мин${histKcal(h)?' · '+histKcal(h)+' ккал':''}</div></span>${h.hrAvg?`<span class="sm mut">❤ ${h.hrAvg}</span>`:''}</div>`).join('')}</div>`:'<div class="emp"><span>🏁</span><b>Первая тренировка уже сегодня?</b></div>'}</div>${ld}`}
function homeTiles(){const rec=recovery();const all=Object.keys(MUS).length,fr=Object.keys(MUS).filter(m=>rec[m]>=90).length;const tired=Object.keys(MUS).filter(m=>rec[m]<50);
 const T=(g,ic,n,v,sub,cls)=>`<button class="tile ${cls||''}" data-hg="${g}"><span class="ti">${ic}</span><b>${n}</b>${v?`<span class="tv">${v}</span>`:''}<span class="mut xs">${esc(sub||'')}</span></button>`;
 return`<button class="tile wide" data-hg="rec">${bodySvg(rec)}<span class="sp"><b>Восстановление</b><div class="tv">${fr} из ${all}</div><div class="mut xs">${tired.length?'устали: '+tired.slice(0,3).map(m=>MUS[m].n.toLowerCase()).join(', '):'мышц свежие'}</div></span><span class="mut">›</span></button>
`}
function renderHome(){
 const h=new Date().getHours();$('hello').textContent=(h<5?'Доброй ночи':h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер')+(S.profile.name?', '+S.profile.name:'');
 const st=streaks();$('streakPill').textContent=`🔥 Серия: ${st.cur} нед.`;
 /* сегодня «Запись» без тренировки день не закрывает: план остаётся планом */const wd=weekDates(),dnD=d=>d===today()?woOn(d):doneOn(d);
 $('days').innerHTML=wd.map((d,i)=>`<button data-i="${i}" class="${i===selDay?'on':''} ${dnD(d).length?'done':S.week[i]&&S.cx.some(c=>c.id===S.week[i])?(d<today()&&d>=(S.planFrom||'0')&&!(typeof carePz==='function'&&carePz(d))?'miss':d<today()?'':'plan'):''}" title="${dnD(d).length?'тренировка сделана':S.week[i]?(d<today()?(d>=(S.planFrom||'0')?'пропущено':''):'по плану'):'отдых'}">${DAYN[i]}<b>${+d.slice(8)}</b></button>`).join('');
 $('sumBox').innerHTML=homeSum();$('coachBox').innerHTML=nowCard('home');$('quickBox').innerHTML=homeQuick();$('histBox').innerHTML=homeHist();homeBind();$('homeTiles').innerHTML=homeTiles();
 let html='';
 if(S.active){const a=woFix(S.active);const dn=a.ex.reduce((x,e)=>x+e.sets.filter(s=>s.done).length,0),all=a.ex.reduce((x,e)=>x+e.sets.length,0);
  html+=`<div class="hero"><span class="pill acc">Идёт тренировка</span><h2 style="margin:10px 0 4px">${esc(a.title)}</h2><div class="mut sm">${dn} из ${all} подходов</div><button class="btn" style="margin-top:14px" data-act="resume">Продолжить</button></div>`}
 const cid=S.week[selDay];const c=S.cx.find(x=>x.id===cid);const isToday=selDay===dow();const dd=doneOn(wd[selDay]);const noPlan=!Object.values(S.week).some(Boolean);
 const lg=dd.length&&dd.every(h=>h.log),lgT='✍️ Записано: «'+esc(dd.length?dd[dd.length-1].title||'Тренировка':'')+'»';
 if(S.active&&isToday&&!c){/* идёт тренировка: «День отдыха» рядом с ней только сбивает */}
 else if(!c&&noPlan)html+=`<div class="hero"><span class="pill acc">С чего начать</span><h2 style="margin:10px 0 4px">Собери свой план на неделю</h2><div class="mut">Пара вопросов про цель, дни и инвентарь, и комплексы будут готовы. Потом любое упражнение можно заменить.</div><button class="btn" style="margin-top:14px" id="homePlan">🗓 Собрать план</button>${dd.length?ddTip(dd,lg?lgT:'✓ Сегодня ты уже потренировался'):''}</div>`;
 else if(!c)html+=`<div class="hero"><span class="pill">${DAYN[selDay]}${isToday?' · сегодня':''}</span><h2 style="margin:10px 0 4px">День отдыха</h2><div class="mut">Мышцы растут, пока ты отдыхаешь. Прогулка 30–40 минут будет кстати.</div>${dd.length?ddTip(dd,lg?lgT:'✓ Ты всё равно потренировался'):''}</div>`;
 else{const V=typeof pgFor==='function'?pgFor(c):null,IT=V?V.items:c.items;/* 6.31: числа недели программы, те же, с которыми тренировка начнётся */const sets=IT.reduce((a,i)=>a+(kindOf(EX(i.ex))==='cardio'?0:i.sets),0);const mins=Math.round(IT.reduce((a,i)=>a+(kindOf(EX(i.ex))==='cardio'?i.reps*60:i.sets*(i.rest+40)+60),0)/60)+(c.items.length?5:0);/* как в мастере плана: минута на смену упражнения и 5 минут разминки */
  const mine=dd.filter(h=>h.cx===c.id||h.title===c.name),fd=mine[mine.length-1],sd=wd[selDay],dl=new Date(sd+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'}),rel=sd===dAgo(-1)?'Завтра':sd===dAgo(1)?'Вчера':DAYN[selDay];
  html+=`<div class="hero"><div data-cv="${c.id}" style="cursor:pointer"><span class="pill acc">${isToday?DAYN[selDay]+' · сегодня':rel+' · '+dl}</span><h2 style="margin:10px 0 2px">${esc(c.name)} <span class="mut" style="font-weight:400">›</span></h2><div class="mut sm">${c.items.length} упр.${sets?' · '+sets+' подходов':''} · ~${mins} мин</div></div>
  ${fd?ddTip([fd],(fd.part||woFrag(fd)?'Сделано частично':'✓ Уже сделано')+(fd.dur?` · план ~${mins} мин · факт ${durMin(fd.dur)} мин`:'')):dd.length?ddTip(dd,lg?lgT:'Уже была тренировка: «'+esc(dd[dd.length-1].title||'Тренировка')+'»'):''}
  ${S.active?'':fd&&isToday?`<button class="btn sec" style="margin-top:10px" data-act="start" data-again data-cx="${c.id}">↻ Повторить</button>`:isToday?`<button class="btn" style="margin-top:12px" data-act="start" data-cx="${c.id}">▶ Начать тренировку</button>`:`<div class="mut sm" style="margin-top:12px">Это план на ${dl}${sd<today()?', день уже прошёл':''}. Если начать сейчас, тренировка запишется сегодняшним числом, а план на ${dl} останется.</div><button class="btn" style="margin-top:10px" data-act="start" data-cx="${c.id}">▶ Выполнить сегодня</button>`}
  ${cxCard(c,{noTh:1})}
  <details style="margin-top:10px"${c.items.length<=3?' open':''}><summary class="mut sm" style="cursor:pointer;padding:6px 0">Что в тренировке</summary>${c.items.map((i,k)=>{const E=EX(i.ex);const sg=suggestion(i);return`<div class="exr" data-ex="${E.id}"><div class="th">${thumb(E)}</div><div class="sp"><h3>${esc(E.n)}</h3><div class="mut sm">${itemLine(IT[k])}</div>${V?pgWas(i,IT[k]):''}${sg?`<div class="tip ${sg.up?'up':''}">${esc(sg.t)}</div>`:''}</div><span class="mut">›</span></div>`}).join('')}</details></div>`}
 $('nextBox').innerHTML=html;if($('homePlan'))$('homePlan').onclick=()=>planWizard();
}
$('v-home').addEventListener('click',e=>{const b=e.target.closest('[data-hg]');if(!b)return;const g=b.dataset.hg;if(g==='rec')show('rec');else if(g==='cx')show('cx');else if(g==='hl'){/* «Здоровье» скрыто: вместо вкладки сразу график кардиобаллов */if(!sectOn('hl')){openMet('load');return}if(typeof HLT!=='undefined')HLT='ov';show('hl')}else{window.ME_FROM=view;meGrp=g;show('me')}});
$('recBack').onclick=()=>show('home');$('homeMore').onclick=homeMenu;
$('days').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;selDay=+b.dataset.i;renderHome()});
$('streakPill').onclick=()=>{window.ME_FROM=view;meGrp='hist';show('me')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='resume')openWorkout();if(a==='start')startCx(b.dataset.cx);if(a==='check')openCheck(b.dataset.id,b.dataset.nm)});
document.addEventListener('click',e=>{const mc=e.target.closest('[data-msh]');if(mc)return muscleSheet(mc.dataset.msh);const r=e.target.closest('[data-ex]');if(!r||!r.isConnected||e.target.closest('button,.star,.chk'))return;if(r.closest('#pick'))return;openEx(r.dataset.ex)});
function homeBind(){$('qsBike').onclick=()=>{if(S.active){toast('Сначала закончи текущую тренировку');return}const go=async id=>{await startItems('Кардио',[newItem(id)]);if(S.active)S.active.quick=1};
  if(S.profile.equip.includes('bike')){go('bike');return}
  /* велотренажёра в инвентаре нет: не подсовываем его молча */
  const noJump=S.settings.noJump||(S.med.limits||[]).some(k=>k==='knee'||k==='back'||k==='hernia')||/прыж/i.test((S.med.note||'')+' '+(S.inv.note||''))||invLimit(EX('jacks')).length>0;/* скакалка из инвентаря, если её не запрещают ограничения */const rope=S.profile.equip.includes('rope')&&!noJump&&!invLimit(EX('x_rope_jumping')).length;
  sheet(`<h2>Кардио</h2><div class="mut sm">Велотренажёра в твоём инвентаре нет. Что делаем?</div><button class="btn" id="cdW" style="margin-top:14px">Быстрая ходьба</button>${rope?'<button class="btn sec" id="cdR" style="margin-top:10px">Скакалка</button>':''}${noJump?'':'<button class="btn sec" id="cdJ" style="margin-top:10px">Прыжки «звёздочка»</button>'}<button class="btn sec" id="cdB" style="margin-top:10px">У меня есть велотренажёр</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
   el.querySelector('#cdW').onclick=()=>{closeSheet();go('walk')};if(el.querySelector('#cdJ'))el.querySelector('#cdJ').onclick=()=>{closeSheet();go('jacks')};if(el.querySelector('#cdR'))el.querySelector('#cdR').onclick=()=>{closeSheet();go('x_rope_jumping')};el.querySelector('#cdB').onclick=()=>{closeSheet();S.profile.equip.push('bike');save();go('bike')}})};$('qsChk').onclick=()=>chkPick(S.cx.find(c=>c.id===S.week[selDay]));$('qsPlan').onclick=()=>planWizard();document.querySelectorAll('#histBox [data-hh]').forEach(r=>r.onclick=()=>editHist(+r.dataset.hh));$('homeHistAll').onclick=()=>{window.ME_FROM=view;meGrp='hist';show('me')};if($('homeLoad'))$('homeLoad').onclick=()=>openMet('load','w');$('genBtn').onclick=()=>genFresh();$('freeBtn').onclick=()=>sheet(!S.cx.length?`<h2>Комплексов пока нет</h2><div class="mut sm">Комплекс это готовый набор упражнений на тренировку. Собери план под себя или возьми готовую программу.</div><button class="btn" id="fbPlan" style="margin-top:14px">🗓 Собрать план</button><button class="btn sec" id="fbTpl" style="margin-top:10px">Готовые программы</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`:`<h2>Какой комплекс?</h2><div class="list">${S.cx.map(c=>`<div class="row" data-go="${c.id}" style="cursor:pointer"><div class="sp"><h3>${esc(c.name)}</h3><div class="mut sm">${esc(c.items.map(i=>EX(i.ex).n).join(', '))}</div></div><span class="pill acc">Начать</span></div>`).join('')}</div><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>el.addEventListener('click',e=>{if(e.target.id==='fbPlan'){closeSheet();planWizard();return}if(e.target.id==='fbTpl'){closeSheet();cxTab='tpl';show('cx');return}const r=e.target.closest('[data-go]');if(r){closeSheet();startCx(r.dataset.go)}}));
}

/* ================= КОМПЛЕКСЫ ================= */
let cxTab='mine';
$('cxTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;cxTab=b.dataset.t;renderCx()});
function renderCx(){document.querySelectorAll('#cxTabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===cxTab));
 $('cxMine').classList.toggle('hidden',cxTab!=='mine');$('cxTpl').classList.toggle('hidden',cxTab!=='tpl');
 $('cxList').innerHTML=S.cx.length?S.cx.map(c=>`<div class="card cxc"><div class="row"><h3 class="sp">${esc(c.name)}</h3><button class="btn s out" data-act="start" data-cx="${c.id}">▶ Начать</button><button class="ib" data-edit="${c.id}">⋮</button></div><div class="mut sm" style="margin-top:4px">${c.items.length} упр. · ${Object.keys(S.week).filter(d=>S.week[d]===c.id).map(d=>DAYN[d]).join(', ')||'не в расписании'}</div>${(m=>m.length?`<div class="xs cxMiss" style="color:var(--warn,#f5a623)">Не хватает: ${m.join(', ')}</div>`:'')(invMissing(c.items))}${(L=>L.length?`<div class="xs cxLim" style="color:var(--warn,#f5a623)">⚠ Осторожно: ${L.join(', ').toLowerCase()}. Есть упражнения с нагрузкой на них</div>`:'')([...new Set(c.items.flatMap(i=>invLimit(EX(i.ex))))])}${cxCard(c)}</div>`).join(''):'<div class="card mut">Пока нет комплексов. Создай свой или возьми готовую программу.</div>';
 $('weekBox').innerHTML=[0,1,2,3,4,5,6].map(d=>`<div class="row" style="margin:6px 0"><span class="pill ${S.week[d]?'acc':''}" style="min-width:40px;justify-content:center">${DAYN[d]}</span><select data-wd="${d}"><option value="">Отдых</option>${S.cx.map(c=>`<option value="${c.id}" ${S.week[d]===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div>`).join('');
 /* в зале первыми идут программы для зала, дома они в конце */$('cxTpl').innerHTML=TEMPLATES.map((t,k)=>[t,k]).sort((x,y)=>{const g=t=>/^Зал/.test(t.name)?1:0;return placeNow()==='gym'?g(y[0])-g(x[0]):g(x[0])-g(y[0])}).map(([t,k])=>`<div class="card cxc">${t.cover?`<div class="himg"><img src="${t.cover}" alt=""></div>`:''}<div class="row"><span style="font-size:26px">${t.emoji}</span><div class="sp"><h3>${esc(t.name)}</h3><div class="mut sm">${esc(t.desc)} · ${lvl(t.lv)}</div>${(m=>m.length?`<div class="xs" style="color:var(--warn,#f5a623)">Не хватает: ${m.join(', ')}</div>`:'<div class="xs" style="color:var(--acc)">✓ Подходит под твой инвентарь</div>')(invMissing(t.items))}${(L=>L.length?`<div class="xs tplLim" style="color:var(--warn,#f5a623)">⚠ Осторожно: ${L.join(', ').toLowerCase()}. Есть упражнения с нагрузкой на них</div>`:'')([...new Set(t.items.flatMap(i=>invLimit(EX(i.ex))))])}</div><button class="btn s out" data-tpl="${k}">Сохранить</button></div>${cxCard({items:t.items.map(i=>Object.assign({},i,{w:tplW(i)}))})}<div class="mut sm" style="margin-top:8px">${t.items.map(i=>EX(i.ex).n+' '+itemLine(Object.assign({},i,{w:tplW(i)}))).join(' · ')}</div></div>`).join('')}
$('weekBox').addEventListener('change',e=>{const s=e.target.closest('select');if(!s)return;S.week[s.dataset.wd]=s.value||null;S.planFrom=S.planFrom||today();save();setupRemind();renderCx();toast('Расписание обновлено')});
/* 6.28: вес в готовой программе: как в прошлый раз, а новичку без истории не тяжелее его стартового (в программе «Новичок» всем стояло 16 кг на руку) */
function tplW(i){if(!(i.w>0))return i.w||0;const E=EX(i.ex),L=lastFor(i.ex),mw=L?lastW(L):0;return invSnap(E,mw>0?mw:(S.profile.lv||1)>1?i.w:Math.min(i.w,invStart(E,1)))}
$('cxTpl').addEventListener('click',async e=>{const b=e.target.closest('[data-tpl]');if(!b)return;const t=TEMPLATES[+b.dataset.tpl];/* программа не под инвентарь или с упражнениями ⚠: сохраняем только после вопроса */{const ms=invMissing(t.items),lm=[...new Set(t.items.flatMap(i=>invLimit(EX(i.ex))))];if((ms.length||lm.length)&&!window.T_NOASK&&!(await ask('Сохранить «'+esc(t.name)+'»?<br><span class="mut sm" style="font-weight:400">'+(ms.length?'Не хватает: '+ms.join(', ')+'. ':'')+(lm.length?'Есть упражнения с пометкой ⚠ ('+lm.join(', ').toLowerCase()+'). ':'')+'Их можно заменить в комплексе.</span>','Сохранить','Отмена')))return}S.cx.push({id:uid(),name:t.name,items:clone(t.items).map(i=>(i.w=tplW(i),i))});save();toast('Добавлено в «Мои комплексы»');cxTab='mine';renderCx()});
$('cxList').addEventListener('click',e=>{const b=e.target.closest('[data-edit]');if(b)editCx(b.dataset.edit)});
$('cxNew').onclick=()=>{const c={id:uid(),name:'Мой комплекс',user:true,items:[]};S.cx.push(c);save();editCx(c.id)};
$('cxGen').onclick=()=>genFresh();$('cxPlan').onclick=()=>planWizard();

/* редактор комплекса */
let cxEdit=null;
function editCx(id){cxEdit=S.cx.find(c=>c.id===id);if(!cxEdit)return;cxEdit._s0=cxSig(cxEdit);openFull('cxe');renderCxe()}
/* комплекс из собранного плана, который человек переименовал или поправил, становится его собственным: новый план его не удаляет */
function cxSig(c){return JSON.stringify([c.name,(c.items||[]).map(i=>[i.ex,i.sets,i.reps,i.w,i.rest])])}
function cxKeepMine(){S.cx.forEach(c=>{if(c._s0!=null){if(c.gen&&cxSig(c)!==c._s0){delete c.gen;c.user=true}delete c._s0}})}
{const sv0=save;save=function(){try{const e=typeof cxEdit!=='undefined'&&cxEdit;if(e&&e._s0!=null&&e.gen){const nm=document.getElementById('cxeName');const cur=JSON.stringify([nm&&document.getElementById('cxe').classList.contains('on')?(nm.value.trim()||e.name):e.name,(e.items||[]).map(i=>[i.ex,i.sets,i.reps,i.w,i.rest])]);if(cur!==e._s0){delete e.gen;e.user=true}}}catch(x){}return sv0.apply(this,arguments)}}
function renderCxe(){const c=cxEdit;
 $('cxe').innerHTML=`<div class="topbar"><button class="ib" id="cxeBack">←</button><h2>Комплекс</h2><button class="ib" id="cxeDel" title="Удалить">🗑</button></div><div class="wrap" style="padding-top:0">
 <input id="cxeName" value="${esc(c.name)}" style="font-size:20px;font-weight:700">
 ${c.items.length?cxCard(c,{noTh:1}):''}
 <div class="card">${c.items.length?c.items.map((i,k)=>{const E=EX(i.ex);return`<div class="exr">${exTh(E)}<div class="sp" data-it="${k}" style="cursor:pointer"><h3>${esc(E.n)}${invLimMark(E)}</h3><div class="mut sm">${itemLine(i)}${kindOf(E)==='reps'?' · отдых '+i.rest+' с':''}</div></div><button class="ib" data-sw="${k}" title="Заменить на аналог">⇄</button><div class="ord"><button data-up="${k}">▲</button><button data-dn="${k}">▼</button></div><button class="ib" data-rm="${k}">✕</button></div>`}).join(''):'<div class="mut" style="text-align:center;padding:20px 0">Добавь упражнения</div>'}</div>
 <button class="btn out" id="cxeAdd">+ Добавить упражнение</button>
 <button class="btn" id="cxeStart" style="margin-top:10px" ${c.items.length?'':'disabled'}>▶ Начать</button></div>`;
 $('cxeBack').onclick=()=>{c.name=$('cxeName').value.trim()||'Без названия';/* пустой комплекс не оставляем */if(!c.items.length){S.cx=S.cx.filter(x=>x!==c);for(const d in S.week)if(S.week[d]===c.id)S.week[d]=null;toast('Пустой комплекс не сохранён')}save();closeFull('cxe')};
 $('cxeName').onchange=()=>{c.name=$('cxeName').value.trim()||'Без названия';save()};
 $('cxeDel').onclick=async()=>{if(await ask(`Удалить «${esc(c.name)}»?`,'Удалить')){const W=Object.keys(S.week).filter(d=>S.week[d]===c.id),k=S.cx.indexOf(c);
  delUndo('Комплекс удалён','c:'+c.id,()=>{S.cx=S.cx.filter(x=>x!==c);W.forEach(d=>S.week[d]=null);save();closeFull('cxe')},/* и на прежнее место в списке и в расписании */()=>{const i=S.cx.findIndex(x=>x.id===c.id);if(i>=0&&k>=0)S.cx.splice(k,0,S.cx.splice(i,1)[0]);W.forEach(d=>{if(!S.week[d])S.week[d]=c.id})})}};
 $('cxeAdd').onclick=()=>openPicker(ids=>{ids.forEach(id=>c.items.push(newItem(id)));save();renderCxe()});
 $('cxeStart').onclick=()=>{c.name=$('cxeName').value.trim()||c.name;save();closeFull('cxe');startCx(c.id)};
 $('cxe').querySelector('.card').addEventListener('click',e=>{const t=e.target.closest('button,[data-it]');if(!t)return;
  if(t.dataset.sw!=null){const k=+t.dataset.sw,old=c.items[k],OE=EX(old.ex);openPicker(ids=>{const id=ids[0],it=newItem(id);if(kindOf(EX(id))==='reps'&&kindOf(OE)==='reps'){it.sets=old.sets;it.reps=old.reps;it.rest=old.rest}c.items[k]=it;save();renderCxe();toast('Заменено: '+EX(id).n)},{one:1,base:old.ex,title:'Заменить: '+OE.n,ok:'Заменить',skip:c.items.map(i=>i.ex),near:OE.m[0]})}
  else if(t.dataset.rm!=null){const k=+t.dataset.rm,nm=EX(c.items[k].ex).n;(window.T_NOASK?Promise.resolve(true):ask('Убрать «'+esc(nm)+'» из комплекса?','Убрать')).then(y=>{if(y){c.items.splice(k,1);save()}renderCxe()})}
  else if(t.dataset.up!=null){const k=+t.dataset.up;if(k>0){[c.items[k-1],c.items[k]]=[c.items[k],c.items[k-1]];save();renderCxe()}}
  else if(t.dataset.dn!=null){const k=+t.dataset.dn;if(k<c.items.length-1){[c.items[k+1],c.items[k]]=[c.items[k],c.items[k+1]];save();renderCxe()}}
  else if(t.dataset.it!=null)editItem(c.items[+t.dataset.it],renderCxe)})}
/* 6.35: в редакторе комплекса, при добавлении и замене нажатие на картинку показывает анимацию: понятно, что за упражнение. Остальная строка работает как раньше */
const exTh=e=>`<div class="th thp" data-exi="${esc(e.id)}" role="button" tabindex="0" aria-label="${esc(e.n)}: показать анимацию">${thumb(e)}</div>`;
function exPeek(id){const E=EX(id),K=new Set(E.m||[]);if(E.gone){toast('Этого упражнения больше нет');return}const ani=EX_ANI.has(E.id),ph=exPh(E);
 sheet(`<h2>${esc(E.n)}</h2><div class="demo" id="exPk">${ph?`<img src="${ph}" alt="" style="width:100%">`:E.t==='act'?`<div class="acbig">${actIc(E)}</div>`:ani?`<img class="exani" src="img/an/${E.id}.webp" style="background-image:url(img/at/${E.id}.webp)" alt="">`:EX_ART.has(E.id)?artAnim(E):''}</div>
 ${K.size?`<div class="mut sm">${esc([...K].map(m=>MUS[m]?MUS[m].n:'').filter(Boolean).join(', '))}</div>`:''}${E.tips&&E.tips[0]?`<div class="sm" style="margin-top:6px">${esc(E.tips[0])}</div>`:''}
 <div class="grid2" style="margin-top:14px"><button class="btn sec" id="exMore">Подробнее</button><button class="btn" data-close>Закрыть</button></div>`,el=>{el.querySelector('#exMore').onclick=()=>{closeSheet();openEx(id)};const b=el.querySelector('#exPk');if(!b.firstElementChild){const sv=b.appendChild(document.createElementNS('http://www.w3.org/2000/svg','svg'));sv.setAttribute('viewBox','0 -12 200 200');cancelAnimationFrame(animRaf);animate(sv,E)}})}
/* ловим раньше списка: там нажатие на строку отмечает упражнение */
{const f=e=>{const b=e.target.closest&&e.target.closest('[data-exi]');if(!b||e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();e.stopPropagation();exPeek(b.dataset.exi)};document.addEventListener('click',f,true);document.addEventListener('keydown',f,true)}
function lastWeight(id){const e=lastFor(id);return e?e.pg?e.pg.w:topW(e.sets.map(s=>s.w||0)):0}
function newItem(id){const E=EX(id);const k=kindOf(E);if(k==='cardio')return{ex:id,sets:1,reps:30,w:0,rest:0};if(E.t==='stretch')return{ex:id,sets:id==='s_vacuum'?3:2,reps:id==='s_vacuum'?15:30,w:0,rest:id==='s_vacuum'?30:10};if(k==='time')return{ex:id,sets:3,reps:{n_handstand:20,n_lsit:15,n_hang:20}[id]||40,w:0,rest:45};
 if(isAsst(E))return{ex:id,sets:3,reps:8,w:lastFor(id)?lastWeight(id):asstStart(),rest:S.settings.rest||90,step:5};
 return{ex:id,sets:3,reps:E.t==='core'?15:12,w:lastWeight(id)||invStart(E,1),rest:E.t==='core'?45:(S.settings.rest||90),step:E.stp||(E.eq.includes('bb')?2.5:1)}}
function editItem(i,done){const E=EX(i.ex);const k=kindOf(E);
 sheet(`<h2>${esc(E.n)}</h2><div class="grid2">
 ${k==='cardio'?`<div><label class="f">Минут</label><input id="iR" type="number" inputmode="numeric" value="${i.reps}"></div>`:`
 <div><label class="f">Подходы</label><input id="iS" type="number" inputmode="numeric" value="${i.sets}"></div>
 <div><label class="f">${k==='time'?'Секунд':'Повторы'}</label><input id="iR" type="number" inputmode="numeric" value="${i.reps}"></div>
 ${k==='reps'?`<div><label class="f">${isAsst(E)?'Помощь тренажёра, кг':'Вес, кг (0 = без веса)'}</label><input id="iW" type="number" inputmode="decimal" step="0.5" value="${isAsst(E)?Math.abs(i.w):i.w}"></div><div><label class="f">${isAsst(E)?'Шаг убавки, кг':'Шаг прибавки, кг'}</label><input id="iSt" type="number" inputmode="decimal" step="0.5" value="${i.step||1}"></div>`:''}
 <div><label class="f">Отдых, сек</label><input id="iRe" type="number" inputmode="numeric" step="15" value="${i.rest}"></div>`}</div>
 <button class="btn" id="iOk" style="margin-top:16px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#iOk').onclick=()=>{/* пустые и нелепые поля не подменяем молча */const bad=[['iS','Подходы',1,20],['iR',k==='cardio'?'Минут':k==='time'?'Секунд':'Повторы',k==='cardio'?5:1,k==='cardio'?180:k==='time'?3600:200],['iRe','Отдых',0,900]].find(([id,nm,lo,hi])=>{const x=el.querySelector('#'+id);if(!x)return false;const v=+String(x.value).replace(',','.');return String(x.value).trim()===''||!(v>=lo&&v<=hi)||(id!=='iRe'&&v!==Math.round(v))});if(bad){toast(`${bad[1]}: целое число от ${bad[2]} до ${bad[3]}`);return}const g=(id,lo,hi)=>{const x=el.querySelector('#'+id);return x?Math.min(hi,Math.max(lo,+String(x.value).replace(',','.')||0)):null};
  if(k==='cardio')i.reps=Math.round(g('iR',5,180));else{i.sets=Math.round(g('iS',1,20));i.reps=Math.round(g('iR',1,3600));i.rest=Math.round(g('iRe',0,900));if(k==='reps'){i.w=g('iW',0,500);/* гравитрон: в поле помощь без знака, храним с минусом */if(isAsst(E))i.w=-Math.abs(i.w)||0;i.step=g('iSt',.25,20)}}
  save();closeSheet();done&&done()}})}

/* ================= УПРАЖНЕНИЯ ================= */
const LF={q:'',fav:false,t:[],eq:[],m:[]};
function libFilter(list,f){const L=list.filter(e=>(!f.fav||S.fav.includes(e.id))&&(!f.own||e.custom)&&(!f.mine||eqOk(e))&&(!f.t.length||f.t.includes(e.t))&&(!(f.eq.length||(f.mc||[]).length)||e.eq.some(x=>f.eq.includes(x))||(f.mc||[]).includes(e.mc))&&(!f.m.length||e.m.concat(e.m2||[]).some(x=>f.m.includes(x))));return libQt(f.q).length?libRank(L,f.q):L}
function libRow(e,pickSel){return`<div class="exr" data-ex="${e.id}" ${pickSel?'data-pk="'+e.id+'"':''} style="cursor:pointer">${pickSel?exTh(e):`<div class="th">${thumb(e)}</div>`}<div class="sp"><h3>${esc(e.n)}</h3><div class="mut sm">${esc(mnames(e))}</div><div style="margin-top:3px">${lvl(e.lv)} <span class="mut xs">${esc(eqNames(e).join(', '))}</span>${e.custom?' <span class="xs myxt">своё</span>':''}${invLimit(e).length?' <span class="xs" style="color:var(--warn)">⚠ '+invLimit(e).join(', ').toLowerCase()+'</span>':''}</div></div>${pickSel?`<span class="chk ${pickSel.has(e.id)?'on':''}">${pickSel.has(e.id)?'✓':''}</span>`:''}<button class="star ${S.fav.includes(e.id)?'on':''}" data-fav="${e.id}">★</button></div>`}
/* выбранный фильтр называет себя («Грудь +2»), крестик снимает только его */
function libControls(f){const nm=(k,v)=>k==='t'?TYPES[v]:k==='eq'?EQUIP[v]||MACH[v]:(MUS[v]||{}).n;const lb=(k,d)=>{const L=k==='eq'?f.eq.concat(f.mc||[]):f[k];return L.length?`${esc(String(nm(k,L[0])||d))}${L.length>1?' +'+(L.length-1):''} <span data-fx="${k}" style="margin-left:2px;opacity:.75">×</span>`:d};
 return`<div class="row" style="margin:10px 0"><input class="lq" placeholder="Найти: «попа дома», «спина гантели»" value="${esc(f.q)}"><button class="star ${f.fav?'on':''}" data-ff>★</button></div>
 <div class="chips" style="flex-wrap:wrap;overflow:visible"><button class="chip ${f.mine?'on':''}" data-mineq>${placeNow()==='gym'?'🏋 Мой зал':'🏠 Мой инвентарь'}</button>${S.custom.length||f.own?`<button class="chip ${f.own?'on':''}" data-own>Свои</button>`:''}<button class="chip ${f.t.length?'on':''}" data-flt="t">${lb('t','Тип')}</button><button class="chip ${f.eq.length||(f.mc||[]).length?'on':''}" data-flt="eq">${lb('eq','Оборудование')}</button><button class="chip ${f.m.length?'on':''}" data-flt="m">${lb('m','Мышцы')}</button><button class="chip" data-glos="">📖 Словарик</button>${f.t.length+f.eq.length+(f.mc||[]).length+f.m.length||f.fav||f.mine||f.own?'<button class="chip" data-clr>Сбросить</button>':''}</div>`}
function fltSheet(f,k,re){const opts=k==='t'?TYPES:k==='eq'?EQUIP:Object.fromEntries(Object.entries(MUS).map(([a,b])=>[a,b.n]));
 sheet(`<h2>${k==='t'?'Тип':k==='eq'?'Оборудование':'Мышцы'}</h2>${k==='eq'?(()=>{const t=a=>eqTile(a,f.eq.includes(a),`data-o="${a}"`),mN=f.eq.filter(a=>a==='mach'||EQ_MACH.includes(a)).length+(f.mc||[]).length,cN=f.eq.filter(a=>EQ_CARDIO.includes(a)).length,sm='class="row" style="cursor:pointer;list-style:none;padding:12px 0;border-top:1px solid var(--line);margin-top:10px"';
  /* три группы: инвентарь сразу, тренажёры и кардио раскрываются («есть — выбери какие») */
  return`<label class="f">Инвентарь</label><div class="eqg">${EQ_SIMPLE.concat('none').map(t).join('')}</div>
  <details id="fltM" ${mN?'open':''}><summary ${sm}><b class="sp">Тренажёры</b><span class="mut xs">${mN?'выбрано '+mN:'выбрать'} ›</span></summary><button class="chip ${f.eq.includes('mach')?'on':''}" data-o="mach">Любой тренажёр</button>${machGroups(m=>m.eq?t(m.id):eqTile(m.id,(f.mc||[]).includes(m.id),`data-om="${m.id}"`))}</details>
  <details id="fltC" ${cN?'open':''}><summary ${sm}><b class="sp">Кардио</b><span class="mut xs">${cN?'выбрано '+cN:'выбрать'} ›</span></summary><div class="eqg">${EQ_CARDIO.map(t).join('')}</div></details>
  <button class="btn sec" style="margin-top:12px" data-mine>Только моё оборудование</button>`})():`<div class="row wrapf" style="gap:8px">${Object.entries(opts).map(([a,b])=>`<button class="chip ${f[k].includes(a)?'on':''}" data-o="${a}">${b}</button>`).join('')}</div>`}<button class="btn" style="margin-top:12px" data-close>Готово</button>`,el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-o]');
  if(b){const v=b.dataset.o;f[k]=f[k].includes(v)?f[k].filter(x=>x!==v):f[k].concat(v);if(k==='eq'&&f.eq.length)f.mine=false;/* выбрал оборудование сам: «мой инвентарь» не мешает */b.classList.toggle('on');re()}
  const bm=e.target.closest('[data-om]');if(bm){const v=bm.dataset.om;f.mc=(f.mc||[]).includes(v)?f.mc.filter(x=>x!==v):(f.mc||[]).concat(v);f.mine=false;bm.classList.toggle('on');re()}
  if(e.target.closest('[data-mine]')){f.eq=S.profile.equip.filter(x=>x!=='none'&&!(x==='mach'&&Array.isArray(S.inv.mach)));f.mc=Array.isArray(S.inv.mach)&&S.profile.equip.includes('mach')?S.inv.mach.slice():[];closeSheet();re()}
  if(e.target.closest('[data-close]'))re()}))}
function bindLib(root,f,re){const q=root.querySelector('.lq');q.oninput=()=>{f.q=q.value;re(true)};
 if(root.dataset.bl)return;root.dataset.bl=1;/* слушатель один на окно */
 root.addEventListener('click',e=>{const s=e.target.closest('[data-fav]');if(s){const id=s.dataset.fav;S.fav=S.fav.includes(id)?S.fav.filter(x=>x!==id):S.fav.concat(id);save();/* разбор 5.37, NF05: при фильтре «★» список пересобирается (поиск и фокус остаются), иначе все звёзды этого упражнения (и в «Недавних») меняются вместе */if(f.fav){re(true);return}const on=S.fav.includes(id);root.querySelectorAll('[data-fav]').forEach(x=>{if(x.dataset.fav===id)x.classList.toggle('on',on)});return}
  if(e.target.closest('[data-ff]')){f.fav=!f.fav;re();return}
  if(e.target.closest('[data-mineq]')){f.mine=!f.mine;re();return}
  if(e.target.closest('[data-own]')){f.own=!f.own;re();return}
  const fx=e.target.closest('[data-fx]');if(fx){f[fx.dataset.fx]=[];if(fx.dataset.fx==='eq')f.mc=[];re();return}
  const fl=e.target.closest('[data-flt]');if(fl){fltSheet(f,fl.dataset.flt,re);return}
  if(e.target.closest('[data-clr]')){f.q='';{const q0=root.querySelector('.lq');if(q0)q0.value=''}f.t=[];f.eq=[];f.mc=[];f.m=[];f.fav=false;f.mine=false;f.own=false;re()}})}
function renderLib(listOnly){const box=$('libBox');
 const list=libFilter(allEx(),LF);const filtered=LF.q||LF.fav||LF.own||LF.t.length||LF.eq.length||(LF.mc||[]).length||LF.m.length;
 const rec=S.recent.map(EX).filter(e=>e&&e.m&&!e.gone&&e.n!==e.id).slice(0,3);
 const listHtml=`${!filtered?`<button class="tile wide accent" id="libChk" style="width:100%;margin:12px 0"><span style="font-size:34px">📷</span><span class="sp"><b style="font-size:17px">Проверить технику</b><div class="mut sm">Выбери упражнение, камера подскажет ошибки</div></span><span class="mut">›</span></button>`:''}${!filtered&&rec.length?`<div class="card"><div class="row"><h2 class="sp" style="margin:0">Недавние</h2><button class="pill" data-clrrec>Очистить</button></div>${rec.map(e=>libRow(e)).join('')}</div>`:''}
 <div class="card"><div class="row"><h2 class="sp" style="margin:0">${filtered?'Найдено: '+list.length:'Все упражнения'}</h2><button class="pill acc" data-newex>+ Своё</button></div>${list.map(e=>libRow(e)).join('')||`<div class="mut" style="padding:12px 0">Ничего не нашлось. ${LF.q&&!(LF.fav||LF.own||LF.mine||LF.t.length||LF.eq.length||(LF.mc||[]).length||LF.m.length)?'По запросу «'+esc(LF.q)+'» упражнений нет':'Выбранные фильтры'+(LF.q?' и поиск':'')+' вместе не дают ни одного упражнения'}${LF.mine?' (включён «Мой инвентарь»)':''}.</div><button class="btn sec" data-clr>Сбросить фильтры</button>`}</div>`;
 if(listOnly&&box.querySelector('.libl')){box.querySelector('.libl').innerHTML=listHtml;return}
 box.innerHTML=libControls(LF)+`<div class="libl">${listHtml}</div>`;
 if(!box.dataset.b){box.dataset.b=1;box.addEventListener('click',e=>{if(e.target.closest('#libChk'))chkPick();if(e.target.closest('[data-newex]'))newExercise();if(e.target.closest('[data-clrrec]')){S.recent=[];save();renderLib()}})}bindLib(box,LF,lo=>renderLib(lo))}

/* выбор упражнений для комплекса */
const PF={q:'',fav:false,mine:true,t:[],eq:[],m:[]};let pickSel=new Set(),pickCb=null,pickOpt={};
/* opt.one: выбрать одно (замена упражнения), opt.title/opt.ok: подписи, opt.skip: id, которые не показывать */
function openPicker(cb,opt){pickCb=cb;pickOpt=opt||{};pickSel=new Set();Object.assign(PF,{q:'',fav:false,own:false,t:[],m:[]});openFull('pick');renderPick()}
function renderPick(listOnly){const p=$('pick');const sk=pickOpt.skip||[];let list=libFilter(allEx(),PF).filter(e=>!sk.includes(e.id));/* при замене сначала то, что подходит под ограничения и инвентарь */if(pickOpt.one){const bad=e=>(invLimit(e).length?4:0)+(eqNeed(e).every(x=>x==='none'||S.profile.equip.includes(x))&&machOk(e)?0:2)+(pickOpt.near&&e.m[0]!==pickOpt.near?1:0);list=list.map((e,i)=>[e,i]).sort((x,y)=>bad(x[0])-bad(y[0])||x[1]-y[1]).map(x=>x[0])}const okT=()=>pickOpt.one?(pickOpt.ok||'Выбрать'):`Добавить (${pickSel.size})`;
 const lh=list.map(e=>libRow(e,pickSel)).join('')||'<div class="mut">Ничего не нашлось</div>';
 if(listOnly&&p.querySelector('.libl')){p.querySelector('.libl').innerHTML=lh;p.querySelector('#pkOk').textContent=okT();return}
 p.innerHTML=`<div class="topbar"><button class="ib" id="pkBack">←</button><h2>${esc(pickOpt.title||'Добавить упражнение')}</h2></div><div class="wrap" style="padding-top:0;padding-bottom:90px">${libControls(PF)}<div class="card libl">${lh}</div></div><button class="btn fab" id="pkOk">${okT()}</button>`;
 $('pkBack').onclick=()=>{closeFull('pick');if(pickOpt.back)pickOpt.back()};
 $('pkOk').onclick=()=>{const ids=[...pickSel];if(!ids.length){toast(pickOpt.one?'Нажми на упражнение в списке':'Отметь хотя бы одно упражнение или нажми ←');return}closeFull('pick');pickCb&&pickCb(ids)};
 bindLib(p,PF,lo=>renderPick(lo));
 /* обработчик нажатий вешаем один раз: раньше он копился и каждое второе открытие нажатия гасили друг друга */
 if(!p.dataset.pkb){p.dataset.pkb=1;p.addEventListener('click',e=>{if(e.target.closest('[data-fav]'))return;const r=e.target.closest('.libl [data-pk]');if(!r)return;const id=r.dataset.pk;if(pickOpt.one){pickSel=new Set(pickSel.has(id)?[]:[id])}else pickSel.has(id)?pickSel.delete(id):pickSel.add(id);renderPick(true)})}}

/* карточка упражнения */
function openEx(id){window.EXD_ID=id;const E=EX(id);S.recent=[id].concat(S.recent.filter(x=>x!==id)).slice(0,8);save();
 const hist=[];S.hist.slice().reverse().forEach(h=>{const e=(h.ex||[]).find(x=>x.id===id);if(e&&hist.length<6)hist.push({h,e})});
 const k=kindOf(E);
 $('exd').innerHTML=`<div class="topbar"><button class="ib" id="exBack">←</button><h2>${esc(E.n)}</h2><button class="star ${S.fav.includes(id)?'on':''}" id="exFav">★</button></div><div class="wrap" style="padding-top:0">
 <div class="demo" id="exAnim"></div>
 ${hasAnim(E)?`<div class="seg" id="exMode" style="margin:-4px 0 12px">${EX_ANI.has(E.id)?'<button data-md="v">Анимация</button>':''}${EX_ART.has(E.id)&&!EX_ANI.has(E.id)?'<button data-md="g">Картинка</button>':''}${window.M3D_SHOW&&M3D_OK()?'<button data-md="3">3D</button>':''}${!(EX_ART.has(E.id)||EX_ANI.has(E.id))||window.EX_ALL?'<button data-md="a" class="on">Схема</button>':''}${E.img&&window.EX_ALL?'<button data-md="p">Фото</button>':''}</div>`:''}
 ${E.chk?`<button class="btn out" data-act="check" data-id="${E.chk}" data-nm="${esc(E.n)}" style="margin-bottom:12px">📷 Проверить технику камерой</button>`:kindOf(E)==='reps'?`<button class="btn out" data-act="check" data-id="auto" data-nm="${esc(E.n)}" style="margin-bottom:6px">📷 Проверить камерой (универсальный режим)</button><div class="mut xs" id="noChk" style="margin-bottom:12px">Считает повторы, следит за амплитудой, темпом и раскачкой. Точные подсказки по технике есть для: ${Object.values(CHK_NAMES).join(', ').toLowerCase()}.</div>`:`<div class="mut sm" id="noChk" style="margin:-2px 0 12px">📷 Для упражнений на время камера не нужна: держи позу по таймеру.</div>`}
 <div class="row wrapf" style="gap:8px"><button class="pill" data-lvwhy="${E.id}" aria-label="почему такой уровень">${lvl(E.lv)} ${LEVELS[E.lv]} ›</button><span class="pill">${TYPES[E.t]||''}</span>${eqNames(E).map(x=>`<span class="pill">${esc(x)}</span>`).join('')}</div>
 ${invLimit(E).length?`<div class="tip" id="exWarn" style="margin-top:8px;border-color:#f5a623">⚠ Осторожно, ты указал: ${invLimit(E).join(', ').toLowerCase()}. Это упражнение их нагружает. Возьми аналог или согласуй с врачом.</div>`:''}${k==='reps'&&invLine(E)?`<div class="mut xs" style="margin-top:8px">${invLine(E)}</div>`:''}
 ${E.aka?`<div class="mut sm" style="margin-top:8px">Также называют: ${esc(E.aka)}</div>`:''}
 <div class="card"><h3>Мышцы</h3><div class="mchips">${E.m.map(m=>`<span class="mchip"><i style="background:var(--acc)"></i>${MUS[m].n}</span>`).join('')}${(E.m2||[]).map(m=>`<span class="mchip"><i style="background:#5a6270"></i>${MUS[m].n}</span>`).join('')}</div></div>
 ${E.tips&&E.tips.length?`<div class="card"><h3 style="color:var(--ok)">Как правильно</h3><ul style="margin:8px 0 0;padding-left:18px">${E.tips.map(t=>`<li style="margin:4px 0">${esc(t)}</li>`).join('')}</ul>${E.bad&&E.bad.length?`<h3 style="color:var(--bad);margin-top:12px">Частые ошибки</h3><ul style="margin:8px 0 0;padding-left:18px">${E.bad.map(t=>`<li style="margin:8px 0">${esc(t)}${hintFixHtml(t,E)}</li>`).join('')}</ul>`:''}</div>`:''}
 <div class="card"><h3>Заметка</h3><textarea id="exNote" placeholder="Личные заметки и советы" style="margin-top:8px">${esc(S.notes[id]||'')}</textarea></div>
 ${hist.length?`<div class="card"><h3>История</h3><div class="list" style="margin-top:6px">${hist.map(({h,e})=>`<div class="row"><div class="sp sm">${e.sets.map(s=>s.reps+(k==='time'?' с':k==='cardio'?' мин':'')+(s.w?' × '+wn(s.w):'')).join(', ')}</div><span class="mut xs">${dshort(h.date)}</span></div>`).join('')}</div></div>`:''}
 ${E.custom?'<button class="btn danger" id="exDel">Удалить своё упражнение</button>':''}
 <button class="btn" id="exAdd" style="margin:12px 0">+ Добавить в комплекс</button></div>`;
 /* один вид показа: переключать нечего */if($('exMode')&&$('exMode').children.length<2)$('exMode').style.display='none';
 openFull('exd');const fb=EX_ART.has(E.id)?'g':hasAnim(E)||!E.img?'a':'p';const demo=md=>{cancelAnimationFrame(animRaf);M3D.stop();const box=$('exAnim');box.innerHTML='';if(md==='v'){box.innerHTML=`<img class="exani" src="img/an/${E.id}.webp" style="background-image:url(img/at/${E.id}.webp)" alt="">`/* пока анимация едет, виден её неподвижный кадр, по нему же сразу верная высота (4:3 или 16:9) */;const im=box.firstChild,p=new Image();p.onload=()=>{if(!im.naturalWidth)im.style.aspectRatio=p.naturalWidth+'/'+p.naturalHeight};p.src=`img/at/${E.id}.webp`}else if(md==='3'){m3dDemo(box,E,()=>demo(fb))}else if(md==='g'){box.innerHTML=artAnim(E)}else if(md==='p'&&E.img){box.innerHTML=photoAnim(E)}else{const sv=box.appendChild(document.createElementNS('http://www.w3.org/2000/svg','svg'));sv.setAttribute('viewBox','0 -12 200 200');animate(sv,E)}
  if($('exMode'))$('exMode').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.md===md))};
 demo(EX_ANI.has(E.id)?'v':fb);if($('exMode'))$('exMode').onclick=e=>{const b=e.target.closest('[data-md]');if(b)demo(b.dataset.md)};
 $('exBack').onclick=()=>closeFull('exd');
 $('exFav').onclick=()=>{S.fav=S.fav.includes(id)?S.fav.filter(x=>x!==id):S.fav.concat(id);save();$('exFav').classList.toggle('on')};
 $('exNote').onchange=()=>{const v=$('exNote').value;/* стёрли текст: это удаление заметки, а не пустая заметка */if(!v.trim()){if(!S.notes[id])return;return delUndo('Заметка удалена','n:'+id,()=>{delete S.notes[id];save()},()=>{const n=$('exNote');if(n&&window.EXD_ID===id)n.value=S.notes[id]||''})}S.notes[id]=v;save();toast('Заметка сохранена')};
 if($('exDel'))$('exDel').onclick=async()=>{const nC=S.cx.filter(c=>c.items.some(i=>i.ex===id)).length,nH=S.hist.filter(h=>(h.ex||[]).some(e=>e.id===id)).length;if(await ask('Удалить упражнение?'+(nC||nH?`<br><span class="mut sm" style="font-weight:400">${nC?`Оно уйдёт из ${nC} ${plur(nC,'комплекса','комплексов','комплексов')}. `:''}${nH?'В истории тренировок записи останутся.':''}</span>`:''),'Удалить')){const X0=S.custom.find(x=>x.id===id);if(X0){S.gone=S.gone||{};S.gone[id]=Object.assign({},X0,{gone:1})}S.recent=(S.recent||[]).filter(x=>x!==id);S.custom=S.custom.filter(x=>x.id!==id);S.cx.forEach(c=>c.items=c.items.filter(i=>i.ex!==id));save();closeFull('exd')}};
 $('exAdd').onclick=()=>sheet(`<h2>В какой комплекс?</h2><div class="list">${S.cx.map(c=>`<div class="row" data-to="${c.id}" style="cursor:pointer"><h3 class="sp">${esc(c.name)}</h3><span class="pill acc">+</span></div>`).join('')}<div class="row" data-to="new" style="cursor:pointer"><h3 class="sp" style="color:var(--acc)">+ Новый комплекс</h3></div></div>`,el=>el.addEventListener('click',e=>{const r=e.target.closest('[data-to]');if(!r)return;
  let c;if(r.dataset.to==='new'){c={id:uid(),name:E.n,user:true,items:[]};S.cx.push(c)}else c=S.cx.find(x=>x.id===r.dataset.to);
  c.items.push(newItem(id));save();closeSheet();toast(`Добавлено в «${c.name}»`)}))}

/* своё упражнение: создание и правка в myex.js (newExercise) */

/* ================= ВОССТАНОВЛЕНИЕ ================= */
function renderRec(){const rec=recovery();
 $('bodyMap').style.flexWrap='wrap';$('bodyMap').innerHTML=bodySvg(rec,1);
 const ms=Object.keys(MUS).sort((a,b)=>rec[a]-rec[b]);
 $('recList').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Мышцы</h2><span class="mut sm">Восстановление</span></div>`+`<div class="mtl">${ms.map(m=>`<button class="mtc" data-mu="${m}" style="--c:${recColor(rec[m])}"><div class="row"><span class="sp nm">${MUS[m].n}</span><span class="mut">›</span></div><b>${rec[m]}<small>%</small></b><div class="bar"><i style="width:${rec[m]}%;background:${recColor(rec[m])}"></i></div><em>${rec[m]>=90?'свежая, можно нагружать':rec[m]>=55?'восстанавливается':'уставшая, дай отдых'}</em></button>`).join('')}</div>`}
$('bodyMap').addEventListener('click',e=>{const t=e.target.closest('[data-m]');if(t)muscleSheet(t.dataset.m)});
$('recList').addEventListener('click',e=>{const t=e.target.closest('[data-mu]');if(t)muscleSheet(t.dataset.mu)});
$('recGen').onclick=()=>genFresh();
function muscleSheet(m){const rec=recovery();const pop=allEx().filter(e=>e.m.includes(m)).slice(0,6);
 const hist=[];S.hist.slice().reverse().forEach(h=>(h.ex||[]).forEach(e=>{if(EX(e.id).m.includes(m)&&hist.length<5)hist.push({h,e})}));
 sheet(`<div class="row"><div class="sp"><h2 style="margin:0">${MUS[m].n}</h2><div style="font-size:30px;font-weight:800;color:${recColor(rec[m])}">${rec[m]}%</div><div class="mut sm">восстановление · полное за ~${MUS[m].h} ч</div></div></div>
 ${rec[m]<100?'<button class="btn sec s" id="msFresh" style="margin-top:10px">Отметить как свежую</button>':''}
 <h3 style="margin-top:16px">Упражнения</h3><div class="thumbs" style="gap:10px">${pop.map(e=>`<div style="width:84px;flex:none;cursor:pointer" data-goex="${e.id}"><div class="th" style="width:84px;height:84px">${thumb(e)}</div><div class="xs" style="margin-top:4px">${esc(e.n)}</div></div>`).join('')}</div>
 ${hist.length?`<h3 style="margin-top:16px">История</h3><div class="list">${hist.map(({h,e})=>`<div class="row"><div class="sp"><div class="sm">${esc(EX(e.id).n)}</div><div class="mut xs">${e.sets.length} подх. × ${e.sets[0].reps}${wx(e.sets[0].w)}</div></div><span class="mut xs">${dshort(h.date)}</span></div>`).join('')}</div>`:''}
 <button class="btn" data-close style="margin-top:14px">Закрыть</button>`,el=>{const mf=el.querySelector('#msFresh');if(mf)mf.onclick=()=>{S.recOv[m]=Date.now();save();closeSheet();renderRec();toast(MUS[m].n+': отмечено как свежая')};
  el.addEventListener('click',e=>{const g=e.target.closest('[data-goex]');if(g){closeSheet();openEx(g.dataset.goex)}})})}

/* генератор тренировки на свежие мышцы */
function genFresh(){const rec=recovery();const fresh=Object.keys(MUS).filter(m=>rec[m]>=85);const eq=S.profile.equip;
 const cand=allEx().filter(e=>!noPlan(e)&&e.m.every(m=>fresh.includes(m))&&eqOk(e)&&e.lv<=2&&!invLimit(e).length);
 cand.sort((a,b)=>(S.fav.includes(b.id)-S.fav.includes(a.id))||(gymPref(b)-gymPref(a))||(!!lastFor(b.id)-!!lastFor(a.id)));
 const used=new Set(),pick=[];for(const e of cand){if(pick.length>=5)break;if(used.has(e.m[0]))continue;used.add(e.m[0]);pick.push(e)}
 if(!pick.length){sheet(`<h2>Всё ещё восстанавливается</h2><div class="mut">Свежих мышц почти нет. Сегодня лучше велотренажёр в лёгком темпе или прогулка.</div><button class="btn" style="margin-top:14px" data-close>Понятно</button>`);return}
 const items=pick.map(e=>newItem(e.id));const c={id:uid(),name:'На свежие мышцы',items};
 sheet(`<h2>⚡ Тренировка на свежие мышцы</h2><div class="mut sm">${fresh.length} из ${Object.keys(MUS).length} мышц восстановились. Подобрал под твоё оборудование:</div>${cxCard(c,{plain:1})}<div class="list" style="margin-top:8px">${items.map(i=>`<div><b>${esc(EX(i.ex).n)}</b> <span class="mut sm">${itemLine(i)}</span></div>`).join('')}</div>
 <button class="btn" id="gGo" style="margin-top:14px">▶ Начать</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="gSave">Сохранить</button><button class="btn sec" id="gAgain">Другой вариант</button></div>`,el=>{
  el.querySelector('#gGo').onclick=()=>{closeSheet();startItems(c.name,c.items,null)};
  el.querySelector('#gSave').onclick=()=>{S.cx.push(c);save();closeSheet();toast('Сохранено в «Мои комплексы»');render()};
  el.querySelector('#gAgain').onclick=()=>{cand.sort(()=>Math.random()-.5);const u=new Set(),p=[];for(const e of cand){if(p.length>=5)break;if(u.has(e.m[0]))continue;u.add(e.m[0]);p.push(e)}c.items=p.map(e=>newItem(e.id));
   closeSheet();setTimeout(()=>{sheet('<div></div>');genShow(c,fresh)},0)}})}
function genShow(c,fresh){sheet(`<h2>⚡ Другой вариант</h2>${cxCard(c,{plain:1})}<div class="list" style="margin-top:8px">${c.items.map(i=>`<div><b>${esc(EX(i.ex).n)}</b> <span class="mut sm">${itemLine(i)}</span></div>`).join('')}</div><button class="btn" id="gGo" style="margin-top:14px">▶ Начать</button><button class="btn sec" id="gSave" style="margin-top:10px">Сохранить</button>`,el=>{
 el.querySelector('#gGo').onclick=()=>{closeSheet();startItems(c.name,c.items,null)};el.querySelector('#gSave').onclick=()=>{S.cx.push(c);save();closeSheet();toast('Сохранено');render()}})}

/* ================= АККАУНТ ================= */
const GOALS={lose:'Похудеть',muscle:'Набрать мышцы',keep:'Поддерживать форму',strength:'Стать сильнее'};
const MKEYS={weight:['Вес','кг'],fat:['Жир в теле','%'],waist:['Талия','см'],chest:['Грудь','см'],hips:['Бёдра (обхват)','см'],neck:['Шея','см'],shoulders:['Плечи','см'],arm:['Бицепс','см'],forearm:['Предплечье','см'],thigh:['Бедро','см'],calf:['Голень','см']};
let mKey='weight',mPer=90;
function lastM(k){for(let i=S.meas.length-1;i>=0;i--)if(S.meas[i][k]!=null)return S.meas[i][k];return null}
function bmi(){const w=curWeight(),h=S.profile.height;return w&&h?w/(h/100)**2:null}
const bmiCat=b=>b<18.5?'недостаток':b<25?'норма':b<30?'избыток':'ожирение';
function navyFat(){const p=S.profile,w=lastM('waist'),n=lastM('neck'),hp=lastM('hips'),h=p.height;if(!w||!n||!h)return null;let v;
 if(p.sex==='f'){if(!hp)return null;v=495/(1.29579-.35004*Math.log10(w+hp-n)+.221*Math.log10(h))-450}else{if(w<=n)return null;v=495/(1.0324-.19077*Math.log10(w-n)+.15456*Math.log10(h))-450}
 return v>2&&v<60?v:null}
function measHtml(){const mu=(MKEYS[mKey]||CK[mKey])[1];const G=S.settings.goalWeight;const w=curWeight();const b=bmi();const nf=navyFat();const lf=lastM('fat');
 const from=mPer?ds(new Date(Date.now()-mPer*864e5)):'0';const all=S.meas.filter(m=>mval(m,mKey)!=null);const ms=all.filter(m=>m.date>=from);
 /* 5.59: тот же вид, что у экрана «Тело» */
 let h=`<div style="text-align:center"><div style="font-size:44px;font-weight:800;line-height:1.1">${w?num(w):'—'} <span class="mut" style="font-size:18px;font-weight:400">кг</span></div><div class="mut sm" data-fatinfo style="cursor:pointer">${[b?'ИМТ '+num(b.toFixed(1))+' · '+bmiCat(b):'',lf!=null?'жир '+num(lf)+'%':nf?'жир ≈'+Math.round(nf)+'% ⓘ':'жир — ⓘ'].filter(Boolean).join(' · ')}</div></div>
 <div class="bd3" style="margin-top:14px"><button id="measAdd" style="--c:#5b6cf0"><i>＋</i><b>Запись</b><span>вписать вручную</span></button><button data-scale style="--c:#35c26b"><i>⚖</i><b>Весы</b><span>встать и взвеситься</span></button><button data-bodyopen style="--c:#3a9be8"><i>📈</i><b>График</b><span>история и записи</span></button></div>`;
 h+=compHtml();
 if(G&&w){const ws=S.meas.filter(m=>m.weight);const st=ws[0].weight;const dn=st===G?1:Math.max(0,Math.min(1,(st-w)/(st-G)));
  h+=`<div class="row sm" style="margin-top:12px"><span class="sp mut" data-goalw style="cursor:pointer">🎯 Цель: ${num(G)} кг ✎</span><b>${goalReached(w)?'Цель достигнута! 🎉':'осталось '+num(Math.abs((wNow()||w)-G).toFixed(1))+' кг'}</b></div><div class="mut xs" id="gwBy">${wNow()&&wNow()!==w?'по весу за 7 дней: '+num(+wNow().toFixed(1))+' кг':''}</div><div class="bar"><i style="width:${dn*100}%;background:var(--acc)"></i></div>`}
 else h+=`<button class="pill" style="margin-top:10px" data-goalw>🎯 Задать целевой вес</button>`;
 return h}
/* вкладка «Аккаунт» разбита на разделы: сверху сводка и плитки, раздел открывается отдельным экраном */
let meGrp='';
/* 5.80: в меню «Аккаунта» только то, чего нет на других вкладках (ME_T). Замеры, фото и история открываются со «Здоровья» и «Тренировок», настройки значком вверху.
   «Мои устройства» и «Сторонние данные» ушли сюда из настроек: это не настройки, а подключения (STG_ACC). */
const ME_T=[['dev','⌚','Устройства','#35c26b'],['src','📊','Сторонние данные','#19b5a5'],['inv','🏋️','Инвентарь и ограничения','#5b6cf0'],['cloud','☁️','Облако и ИИ','#3a9be8'],['data','📋','Данные','#f5a623'],['help','💡','Помощь','#9d7bff']];
const STG_ACC=['Мои устройства','Сторонние данные'];
const ME_G={body:['⚖️','Замеры и состав тела'],photo:['📸','Фото прогресса'],hist:['🏆','История и достижения'],inv:['🏋️','Инвентарь и ограничения'],cloud:['☁️','Облако и ИИ'],data:['📋','Данные'],help:['💡','Помощь']};
function meSub(g){try{if(g==='health'){const R=healthReport();return R.ready?'готовность '+R.ready.v+' из 100':hcState().on?'сон, пульс, шаги, калории':'выбрать источник'}
 if(g==='body'){const w=curWeight(),cl=compLast(),c=cl&&cl.c;return w?num(w)+' кг'+(c?' · оценка тела '+c.score:''):'записать вес'}
 if(g==='photo')return typeof PH!=='undefined'&&PH.list.length?PH.list.length+' фото':'добавить первое фото';
 if(g==='hist')return S.hist.length?woTotal()+' '+plur(woTotal(),'тренировка','тренировки','тренировок')+' · серия '+streaks().cur+' нед':'пока пусто';
 if(g==='inv')return invSummary()+(S.med.limits.length?' · беречь: '+S.med.limits.map(k=>LIMITS[k][0].toLowerCase()).join(', '):'');
 if(g==='cloud')return syncOn()?'подключено':'вход, синхронизация, свой ИИ';
 if(g==='data')return'копии, таблица, корзина';if(g==='help')return typeof supNews==='function'&&supNews()||'справка, написать в поддержку';
 if(g==='dev'){const L=devList();return L.length?L.slice(0,2).map(x=>[x.brand,x.model].filter(Boolean).join(' ')||'устройство').join(', ')+(L.length>2?' и ещё '+(L.length-2):''):'браслет, часы, весы, датчик'}
 if(g==='src'){const a=typeof SRC!=='undefined'?SRC.filter(s=>s.on()):[];return a.length?a.map(s=>s.n).join(', '):'сон, шаги, пульс из других приложений'}}catch(e){}return''}
function meOpen(g){meGrp=g;/* снимки рисуются только в открытом разделе */if(g==='photo'||g==='all')renderPhotos();const v=$('v-me');v.querySelectorAll('[data-grp]').forEach(e=>e.classList.toggle('hidden',g==='all'?false:e.dataset.grp!==(g||'menu')));
 $('meHead').classList.toggle('hidden',!g||g==='all');if(ME_G[g])$('meTitle').textContent=ME_G[g][1];
 $('meTiles').innerHTML=ME_T.map(([k,ic,n,c])=>`<button class="card metile sgc" data-meg="${k}" style="--c:${c};display:flex;align-items:center;gap:2px;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer"><span class="sgi" style="width:44px;height:44px;border-radius:14px;font-size:22px">${ic}</span><span class="sp"><b>${n}</b><div class="mut xs">${esc(meSub(k))}</div></span><span class="mut">›</span></button>`).join('')+`<div class="mut xs" style="text-align:center;margin:10px 0 20px">NookFit ${APP_VER}</div>`;
 if(g)window.scrollTo(0,0)}
$('meTiles').addEventListener('click',e=>{const b=e.target.closest('[data-meg]');if(!b)return;const g=b.dataset.meg;if(g==='dev')openStg('Мои устройства');else if(g==='src')openSrc();else meOpen(g)});
$('meBack').onclick=()=>{/* раздел открыли с другой вкладки: стрелка возвращает туда же */const f=window.ME_FROM;window.ME_FROM='';if(f&&f!=='me'){meGrp='';show(f)}else meOpen('')};
function renderMe(){meOpen(meGrp);const p=S.profile;const w=curWeight();
 $('profBox').classList.remove('card');$('profBox').classList.add('sban');$('profBox').innerHTML=`<div class="row"><b class="sp" style="opacity:.85">Профиль</b><button class="pill" id="profEdit" style="background:rgba(20,16,70,.26);color:#fff">Изменить</button></div>
 <div class="row" style="margin-top:10px;gap:12px"><div style="width:56px;height:56px;border-radius:28px;background:#fff;color:#5b6cf0;display:grid;place-items:center;font-size:24px;font-weight:800">${esc((p.name||'?')[0])}</div><div><h2 style="margin:0;color:#fff">${esc(p.name||'Без имени')}</h2><div class="sm" style="opacity:.85">${+p.age?+p.age+' '+plur(+p.age,'год','года','лет'):'— лет'} · ${+p.height||'—'} см${w&&p.height?' · ИМТ '+num((w/(p.height/100)**2).toFixed(1)):''}</div></div></div>
 <div class="grid3" style="margin-top:14px;text-align:center;gap:8px;position:relative">${[['🎯',GOALS[p.goal],'цель','goal'],['⚖',w?num(w)+' кг':'—','вес','w'],['🏋',(+p.freq||3)+'/нед','тренировок','freq']].map(x=>`<button class="sbp" data-ptile="${x[3]}" style="padding:8px 4px;border:0;color:#fff;font:inherit;cursor:pointer"><b style="display:block;font-size:14px">${x[0]} ${x[1]}</b><span style="font-weight:400;opacity:.85">${x[2]} ›</span></button>`).join('')}</div>`;
 $('profBox').querySelectorAll('[data-ptile]').forEach(b=>b.onclick=()=>{const k=b.dataset.ptile;if(k==='w'&&typeof openBody==='function')openBody('weight');else if(k==='freq'){show('home');toast('Тренировок в неделю: меняется в профиле или в плане недели')}else editProfile()});
 $('profEdit').onclick=editProfile;renderInv();
 const st=streaks();const wd=weekDates();const td=today();
 $('calBox').innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Календарь</h2><span class="pill acc">🔥 Серия: ${st.cur} нед.</span></div>
 <div class="wk" style="margin-top:12px">${wd.map((d,i)=>{const h=doneOn(d);const mins=Math.round(h.reduce((a,x)=>a+(x.dur||0),0)/60);return`<div>${DAYN[i]}<i class="${h.length?'s':''} ${d===td?'t':''}">${h.length?'✓':+d.slice(8)}</i><span class="xs">${h.length?mins+' мин':''}</span></div>`}).join('')}</div>
 <div class="smt" style="grid-template-columns:1.3fr 1fr 1fr"><div style="--c:#35c26b"><b>${st.thisWeek}<small> / ${+p.freq||3}</small></b><span>Цель недели</span><div class="bar"><i style="width:${Math.min(100,st.thisWeek/p.freq*100)}%;background:#35c26b"></i></div></div><div style="--c:#f5683c"><b>🔥 ${st.cur}<small> нед.</small></b><span>серия сейчас</span></div><div style="--c:#f5a623"><b>🏆 ${st.best}<small> нед.</small></b><span>Рекорд серии</span></div></div>`;
 $('achBox').innerHTML=achHtml();
 /* замеры */
 $('measBox').innerHTML=measHtml();$('measAdd').onclick=()=>addMeas();
 if(typeof renderHealth==='function')renderHealth();
 renderCloud();
 /* завершённые */
 const hs=S.hist.slice().reverse().slice(0,window.HIST_N||10);
 $('doneBox').innerHTML=`<h2>Завершённые тренировки</h2>${hs.length?'<div class="list">'+hs.map((h,k)=>`<div><div class="row"><div class="sp"${woFrag(h)&&!h.log?' style="opacity:.55"':''}><b>${esc(h.title)}</b><div class="mut xs">${DAYN[dow(h.date)]}, ${dshort(h.date)}${h.log?' · запись без тренировки':woFrag(h)?' · черновик, не считается':h.part?' · частично, в цель недели не идёт':''}</div></div><button class="ib" data-hed="${S.hist.length-1-k}" aria-label="Изменить">✎</button>${(h.ex||[]).some(e=>e.sets&&e.sets.length)?`<button class="btn s out" data-rep="${S.hist.length-1-k}">↻ Повторить</button>`:''}</div><div class="smt" style="grid-template-columns:repeat(${3+(h.hrAvg?1:0)},1fr)">${(()=>{const V=recVol(h);return[['#3a9be8',h.dur?durMin(h.dur):0,' мин','время'],['#f5683c',histKcal(h)?(h.kcal?'':'≈')+histKcal(h):'—','','ккал'],V.v?['#8b6cf0',V.v>=1000?(V.v/1000).toFixed(1).replace('.',','):V.v,V.v>=1000?' т':' кг','поднято']:['#5b6cf0',V.n,'',plur(V.n,'подход','подхода','подходов')]].concat(h.hrAvg?[['#f0564f',h.hrAvg,'','пульс, макс. '+h.hrMax]]:[]).map(q=>`<button data-hed="${S.hist.length-1-k}" style="--c:${q[0]}"><b>${q[1]}<small>${q[2]}</small></b><span>${q[3]}</span></button>`).join('')})()}</div><div class="mut sm" style="margin-top:4px">${(h.ex||[]).map(e=>{const E=EX(e.id);const k2=kindOf(E);return esc(E.n)+': '+e.sets.map(s=>s.reps+(k2==='time'?' с':k2==='cardio'?' мин':'')+(s.w?'×'+wn(s.w):'')).join(', ')+(exRate(e)?' '+rateDot(exRate(e)):'')}).join('<br>')}</div></div>`).join('')+'</div>'+(S.hist.length>hs.length?`<button class="btn sec" id="histMore" style="margin-top:10px">Ещё ${Math.min(20,S.hist.length-hs.length)} из ${S.hist.length-hs.length}</button>`:''):'<div class="mut">Здесь появятся твои тренировки.</div>'}`}
$('measBox').addEventListener('click',e=>{const t=e.target.closest('[data-mk],[data-per],[data-medit],[data-goalw],[data-fatinfo],[data-bodyopen]');if(!t)return;const d=t.dataset;if(d.bodyopen!=null){openBody('weight');return}
 if(d.mk){mKey=d.mk;renderMe()}else if(d.per!=null){mPer=+d.per;renderMe()}else if(d.medit)addMeas(d.medit);else if(d.goalw!=null)setGoalW();
 else if(d.fatinfo!=null)sheet(`<h2>Процент жира</h2><div class="mut">Если есть умные весы или калипер, впиши процент в замерах. Если нет, NookFit посчитает примерно по формуле ВМС США: нужны рост, обхват талии на уровне пупка и шеи под кадыком${S.profile.sex==='f'?', а также обхват бёдер':''}. Точность около ±3%.</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`)});
function achHtml(){const st=streaks(),T=totals();const x=Object.assign({bestStreak:st.best},T);const s=achS(),got=ACH.filter(a=>a.f(s,x));return`<div class="row"><h2 class="sp" style="margin:0">Достижения</h2><span class="mut sm">${got.length} из ${ACH.length}</span></div>
 <div class="grid3" style="margin:12px 0;text-align:center"><div class="stat" style="background:${mixA('#f5683c',14)}"><b>🔥 ${st.cur}</b><span class="mut xs">серия недель</span></div><div class="stat" style="background:${mixA('#5b6cf0',14)}"><b>${woTotal()}</b><span class="mut xs">${plur(woTotal(),'тренировка','тренировки','тренировок')}</span></div><div class="stat" style="background:${mixA('#3a9be8',14)}"><b>${Math.round(T.bikeMin)}</b><span class="mut xs">мин кардио</span></div></div><div class="mut xs" style="margin:-4px 0 10px">Серия: недели подряд, где сделано не меньше ${+S.profile.freq||3} ${plur(+S.profile.freq||3,'тренировки','тренировок','тренировок')} в разные дни (цель недели). Обрывки короче 3 минут не считаются.</div>
 <div class="ach">${ACH_FAM.filter(F=>!(F.k==='lost'&&(S.profile.goal==='keep'||S.profile.goal==='muscle'))).map(F=>{const q=achFam(F,x);const a=ACH.find(z=>z.id===F.L[Math.max(0,q.lv-1)][0]);return`<div class="${q.lv?'':'no'}" data-fam="${F.k}" style="--c:${ACH_LC[q.lv]}"><i class="alv">${q.lv}/${F.L.length}</i><img class="amd" src="img/sp/${q.lv>=F.L.length?'m8':['m1','m1','m3','m6','m7','m4'][q.lv]}.webp" alt="">${esc(q.lv?a.n:F.n)}<span class="apr"><i style="width:${q.pc}%"></i></span><span class="xs mut" style="display:block">${q.nx?num(q.val)+' из '+q.nx+' '+achOf(F,q.nx):'максимум'}</span></div>`}).join('')}${ACH.filter(a=>!ACH_FAM.some(F=>F.L.some(l=>l[0]===a.id))).map(a=>`<div class="${got.includes(a)?'':'no'}" data-ach="${a.id}"><b>${a.ico}</b>${esc(a.n)}${a.t>1?`<span class="xs" style="display:block;color:${inkA(ACH_T[a.t][1])}">${ACH_T[a.t][0]}</span>`:''}</div>`).join('')}</div>`}
const ACH_U={'тренировок':['тренировка','тренировки','тренировок'],'часов':['час','часа','часов'],'тонн':['тонна','тонны','тонн'],'прибавок':['прибавка','прибавки','прибавок'],'дней':['день','дня','дней'],'дней подряд':['день подряд','дня подряд','дней подряд'],'недель':['неделя','недели','недель'],'недель подряд':['неделя подряд','недели подряд','недель подряд'],'минут':['минута','минуты','минут'],'месяцев':['месяц','месяца','месяцев'],'отметок':['отметка','отметки','отметок']};
/* после «из» родительный падеж: из 1 тонны, из 21 дня, но из 2 тонн */
const achOf=(F,n)=>n%10===1&&n%100!==11&&ACH_U[F.u]?ACH_U[F.u][1]:F.u;
function achU(F,n){const u=ACH_U[F.u];return u?n===Math.floor(n)?plur(n,u[0],u[1],u[2]):u[1]:F.u}
/* достижения считают тренировки так же, как остальные экраны: обрывки короче 3 минут не идут */
function achS(){const o=Object.create(S);o.hist=S.hist.filter(h=>!woFrag(h));return o}
function achFam(F,x){const raw=+F.v(achS(),x)||0;const val=raw>=10?Math.floor(raw):Math.floor(raw*10)/10;let lv=0;F.L.forEach(l=>{if(raw>=l[1])lv++});const nx=lv<F.L.length?F.L[lv][1]:0;const pv=lv?F.L[lv-1][1]:0;return{val,lv,nx,pc:nx?Math.max(3,Math.min(100,(raw-pv)/(nx-pv)*100)):100}}
function achSheet(k){const F=ACH_FAM.find(f=>f.k===k);const x=Object.assign({bestStreak:streaks().best},totals());const q=achFam(F,x);
 sheet(`<h2>${esc(F.n)}</h2><div class="mut sm">Сейчас: ${num(q.val)} ${achU(F,q.val)} · уровень ${q.lv} из ${F.L.length}${q.nx?' · до следующего '+num(Math.max(0,Math.round((q.nx-q.val)*10)/10)):''}</div><div style="margin-top:10px">${F.L.map((l,i)=>{const a=ACH.find(z=>z.id===l[0]);const ok=i<q.lv;return`<div class="tp" style="${ok?'':'opacity:.5'}"><span class="tpi" style="background:${ok?ACH_LC[i+1]:'var(--card2)'}">${a.ico}</span><div class="sp"><b>${esc(a.n)}</b><div class="mut sm">${esc(a.d)}${a.t>1?' · '+ACH_T[a.t][0]:''}</div></div><span>${ok?'✓':i===q.lv?Math.round(q.pc)+'%':''}</span></div>`}).join('')}</div><button class="btn" data-close style="margin-top:14px">Закрыть</button>`)}
document.addEventListener('click',e=>{const f=e.target.closest('.ach [data-fam]');if(f){achSheet(f.dataset.fam);return}const b=e.target.closest('.ach [data-ach]');if(!b)return;const a=ACH.find(x=>x.id===b.dataset.ach);toast(a.ico+' '+a.n+(a.t>1?' ('+ACH_T[a.t][0]+')':'')+': '+a.d)});
/* итоги тренировки: всё можно поправить руками, сразу после окончания и потом из истории */
/* минуты кардио в записи: по виду упражнения, а не только по велотренажёру */
function cardioMin(h){let m=0;(h.ex||[]).forEach(e=>{const X=EX(e.id)||{};if(e.kind==='cardio'||kindOf(X)==='cardio')m+=e.sets.reduce((a,s)=>a+(+s.reps||0),0);else if(X.t==='cardio'&&(e.kind==='time'||kindOf(X)==='time'))m+=e.sets.reduce((a,s)=>a+(+s.reps||0),0)/60});return m}
/* тренировка, записанная браслетом в то же время: её калории точнее расчёта */
function bandKcal(h){const wo=((S.health&&S.health.wo)||[]).filter(w=>w.kcal>0);if(!wo.length)return 0;const[s,e]=h.ts?woSpan(h):[0,0];let best=0,bo=0;
 wo.forEach(w=>{const ws=Date.parse(w.s),we=ws+w.min*6e4;if(!ws)return;let o=0;if(e)o=Math.min(e,we)-Math.max(s,ws);else if(ds(new Date(ws))===h.date&&S.hist.filter(x=>x.date===h.date).length===1&&wo.filter(x=>ds(new Date(Date.parse(x.s)))===h.date).length===1)o=1;if(o>bo){bo=o;best=w.kcal}});
 return bo>0&&(!e||bo>=Math.min((h.dur||0)*1000,6e5)*.5)?Math.round(best):0}
/* пересчитать калории в истории (кроме вписанных вручную), чтобы и ИИ видел верные */
function kcalFix(){(S.hist||[]).forEach(h=>{if(h.kcalMan)return;const b=bandKcal(h);const v=b||kcalEst(h)||undefined;h.kcal=v;h.kcalSrc=b?'band':undefined})}
/* вес на день тренировки: чтобы калории старых тренировок не менялись после нового взвешивания */
function wAt(d){let w=0,bd='';(S.meas||[]).forEach(m=>{if(m.weight&&m.date<=d&&m.date>=bd){bd=m.date;w=m.weight}});if(!w){let fd='9';(S.meas||[]).forEach(m=>{if(m.weight&&m.date<fd){fd=m.date;w=m.weight}})}return w||curWeight()}
const cardMet=id=>{const X=EX(id)||{};return X.met>0?X.met:id==='walk'||/ходьб/i.test(X.n||'')?4.8:7};
/* занятие отмечают лёгким, обычным или тяжёлым (оценка 3, 6, 9): расход меняется на пятую часть */
const actK=r=>!r?1:r<=4?.8:r>=8?1.2:1;
function kcalEst(h){const p=S.profile,w=(h.date&&wAt(h.date))||curWeight()||80,age=p.age||35;const cmA=cardioMin(h),min=Math.max((h.dur||0)/60,cmA);if(!(min>0))return 0;
 /* есть пульс: формула Keytel (пульс, вес, возраст, пол) */
 if(h.hrAvg>=90){const perMin=p.sex==='f'?(-20.4022+.4472*h.hrAvg-.1263*w+.074*age)/4.184:(-55.0969+.6309*h.hrAvg+.1988*w+.2017*age)/4.184;return Math.max(0,Math.round(perMin*min))}
 /* нет пульса: MET упражнения × вес × время */
 let k=0,cm=cmA;(h.ex||[]).forEach(e=>{const X=EX(e.id)||{};if(e.kind==='cardio'||kindOf(X)==='cardio')k+=e.sets.reduce((q,s)=>q+(+s.reps||0),0)/60*cardMet(e.id)*(X.t==='act'?actK(e.rate):1)*w;else if(X.t==='cardio'&&(e.kind==='time'||kindOf(X)==='time'))k+=e.sets.reduce((q,s)=>q+(+s.reps||0),0)/3600*7*w});
 const rs=(h.ex||[]).map(e=>e.rate).filter(Boolean);const ar=rs.length?rs.reduce((x,y)=>x+y,0)/rs.length:6;/* тренировка из одной растяжки: 2,3 MET, а не как силовая */const met=(h.ex||[]).length&&h.ex.every(e=>EX(e.id).t==='stretch')?2.3:ar>=8?6:ar>=5?4.5:3.5;
 k+=Math.max(0,min-cm)/60*met*w;return Math.round(k)}
/* калории записанной тренировки не «плывут» вместе с текущим весом: берём сохранённое при окончании */
const histKcal=h=>h.kcalMan?h.kcal:(bandKcal(h)||h.kcal||kcalEst(h)||0);
/* шаги, пройденные за записанную ходьбу: минуты и примерное число шагов. Калории с браслета шаги считают так же */
function actSteps(h){let n=0,m=0;(h.ex||[]).forEach(e=>{const X=EX(e.id),c=X.spm||(kindOf(X)!=='cardio'?0:e.id==='walk'||/ходьб/i.test(X.n||'')?100:/^бег|трусц|пробеж/i.test(X.n||'')?150:0);if(!c)return;const q=(e.sets||[]).reduce((s,x)=>s+(+x.reps||0),0);n+=q*c;m+=q});return{n,m}}
/* расход за день: основной обмен + шаги + тренировки */
function dayBurn(d){d=d||today();const p=S.profile,w=curWeight()||80;const f=lastM('fat');const c=f!=null&&typeof bodyComp==='function'?bodyComp(w,f,p):null;
 const bmr=c?c.bmr:Math.round(10*w+6.25*(p.height||175)-5*(p.age||35)+(p.sex==='f'?-161:5));const st=stepsDay(d);const hs=S.hist.filter(h=>h.date===d);
 /* шаги во время тренировки уже учтены в её калориях: вычитаем долю времени тренировки из активных 16 часов */
 /* тренировки, которые записало только устройство (bandOnly): шаги ходьбы и бега из них считаются один раз */const bx=bandOnly(d);
 const woMin=hs.reduce((s,h)=>s+(h.dur||0)/60,0)+bx.reduce((s,x)=>s+(x.steps?0:x.min),0);/* ходьба, поход, уборка записаны тренировкой: их шаги уже в её калориях */const aw=hs.map(actSteps),sm=aw.reduce((s,x)=>s+x.m,0);const steps=Math.round(Math.max(0,st.v-bx.reduce((s,x)=>s+x.steps,0)-aw.reduce((s,x)=>s+x.n,0))*.0005*w*Math.max(0,1-Math.max(0,woMin-sm)/960));
 const wo=hs.reduce((s,h)=>s+histKcal(h),0)+bx.reduce((s,x)=>s+x.kcal,0);return{bmr,steps,wo,total:bmr+steps+wo}}
/* свой индекс нагрузки «Кардиобаллы»: 100 за неделю = 150 минут умеренного пульса или 75 минут высокого */
/* занятия (6.33): меньше 3 MET это лёгкая активность, в минуты нагрузки не идёт; от 6 MET минута идёт за две. Возвращает поправку к обычным 0,667 */
function actPts(h){return(h.ex||[]).reduce((s,e)=>{const X=EX(e.id);if(X.t!=='act')return s;const m=X.met*actK(e.rate),q=(e.sets||[]).reduce((a,x)=>a+(+x.reps||0),0);return s+q*(m<3?-.667:m>=6?.666:0)},0)}
function loadDay(d){const mx=220-(S.profile.age||35);const hd=((S.health&&S.health.hr)||[]).find(x=>x.d===d);let hc=0;if(hd&&hd.zmin)hc=(hd.zmin[1]+hd.zmin[2])*.667+(hd.zmin[3]+hd.zmin[4])*1.333;
 let wo=0;S.hist.filter(h=>h.date===d&&h.hrAvg).forEach(h=>{const pc=h.hrAvg/mx,m=(h.dur||0)/60;wo+=pc>=.8?m*1.333:pc>=.6?m*.667:0});/* кардио без пульса: считаем как умеренную нагрузку */S.hist.filter(h=>h.date===d&&!h.hrAvg).forEach(h=>{wo+=cardioMin(h)*.667+actPts(h)});return Math.round(Math.max(hc,wo))}
function loadWeek(){const days=[];for(let i=6;i>=0;i--){const d=ds(new Date(Date.now()-i*864e5));days.push({d,v:loadDay(d)})}return{days,total:days.reduce((s,x)=>s+x.v,0)}}
/* черновик d живёт только в окне: в историю попадает один раз, по «Сохранить» (отчёт 5.44, R3). Запись ищется заново, а не по старому номеру (R1) */
/* упражнения комплекса в виде записи истории: подходы, повторы и веса как в комплексе (новая тренировка из комплекса, «Обновить из комплекса») */
function cxToEx(c){return c.items.filter(i=>allEx().some(e=>e.id===i.ex)).map(i=>{const k=kindOf(EX(i.ex)),o={id:i.ex,kind:k,target:i.reps,full:true,sets:k==='cardio'?[{reps:i.reps}]:[...Array(Math.max(1,i.sets||1))].map(()=>k==='reps'?{reps:i.reps,w:i.w||0}:{reps:i.reps})};if(i.rest>0&&k!=='cardio')o.rp=i.rest;if(i.ss)o.ss=i.ss;return o})}
/* длительность записанной вручную тренировки, секунды: та же оценка, что «~N мин» у комплекса (подход с отдыхом, смена упражнений, разминка). Одно кардио: ровно его минуты */
function exEst(ex){const car=e=>kindOf(EX(e.id))==='cardio',cm=e=>e.sets.reduce((a,s)=>a+(+s.reps||0),0);if(ex.every(car))return ex.reduce((a,e)=>a+cm(e),0)*60;
 return woxEst(ex.map(e=>car(e)?{ex:e.id,reps:cm(e)}:{ex:e.id,sets:e.sets.length,rest:e.rp||newItem(e.id).rest}))*60}
/* 6.18: d._new — тренировка за день, собранная вручную (qlog.js): её ещё нет в истории, она попадает туда только по «Сохранить» */
const HE_EDIT=new WeakSet();
function editHist(idx,fresh,dr){const h=dr?dr.h:S.hist[idx];if(!h)return;const d=dr?dr.d:clone(h),dm0=Math.round((h.dur||0)/60),hm=t=>{const x=new Date(t);return String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0')},tm0=d.ts?hm(d.ts):'',/* 6.23: комплекс, из которого эта тренировка (удалённый или пустой не показываем) */hc=d.cx&&S.cx.find(c=>c.id===d.cx&&c.items&&c.items.length)||null;
 const at=()=>{const i=S.hist.indexOf(h);return i>=0?i:S.hist.findIndex(x=>rvIdH(x)===rvIdH(h))};
 const lost=()=>{closeSheet();render();toast('Этой тренировки уже нет в истории')};
 const inp=(id,v,ph,st)=>`<input id="${id}" type="number" inputmode="decimal" step="${st||1}" value="${v!=null&&v!==''?v:''}" placeholder="${ph||''}">`;
 sheet(`<h2>${d._new?'Тренировка':fresh?'Итоги тренировки 💪':'Изменить тренировку'}</h2><div class="mut sm">${d._new?'Сегодня или прошедший день: после «Сохранить» попадёт в историю. Будущий день: встанет в план на этот день.':'Если что-то записалось не так, поправь.'}</div><label class="f">Название</label><input id="heT" maxlength="60" value="${esc(d.title||'')}">${hc?`<div class="mut xs" style="margin-top:4px">Это название только этой тренировки. Сам комплекс от правок здесь не меняется.</div>
 <button class="qle" id="heCx" style="padding:8px 12px"><span class="sp"><span class="mut xs">Комплекс</span><b style="font-size:15px">${esc(hc.name)}</b></span><span class="mut">›</span></button><button class="btn s out" id="heCxRe" style="margin-top:8px">↻ Обновить из комплекса</button>`:''}
 <div class="grid2"><div><label class="f">Дата</label><input id="heD" type="date" value="${d.date}"${d._new?'':` max="${today()}"`}></div><div><label class="f">Время</label><input id="heTm" type="time" value="${tm0}"></div></div>
 <label class="f">Заметка</label><textarea id="heN" maxlength="300" rows="2" placeholder="Как прошло, что запомнить">${esc(d.note||'')}</textarea>${!fresh&&d.hrZ&&typeof hrBlock==='function'?hrBlock(d):''}
 <div class="grid2"><div><label class="f">Длительность, мин</label>${inp('heDur',d._new&&!d.dur?'':Math.round((d.dur||0)/60),d._new?'авто':'')}</div><div><label class="f">Калории, ккал</label>${inp('heKc',histKcal(d)||'','≈ '+kcalEst(d))}<div class="mut xs">${d.kcalMan?'вписано вручную':bandKcal(d)?'из сторонних данных':d.hrAvg>=90?'посчитано по пульсу':'оценка по типу нагрузки и весу'}</div></div>
 <div><label class="f">Пульс средний</label>${inp('heHa',d.hrAvg,'нет данных')}</div><div><label class="f">Пульс макс.</label>${inp('heHm',d.hrMax,'нет данных')}</div></div>
 ${d.ex.map((e,i)=>{const E=EX(e.id),k=kindOf(E);return`<div style="border-top:1px solid rgba(128,128,128,.18);margin-top:12px;padding-top:10px"><div class="row"><b class="sp">${esc(E.n)}</b>${d.ex.length>1||d._new?`<button class="pill" data-hxe="${i}" aria-label="убрать упражнение">Убрать</button>`:''}</div>
  ${k==='cardio'?`<div class="grid2"><div><label class="f">Минут</label>${inp('heM'+i,e.sets.reduce((a,s)=>a+(+s.reps||0),0))}</div><div><label class="f">Дистанция, км</label>${inp('heK'+i,e.km,'',0.1)}</div></div>`
  :e.sets.map((s,j)=>`<div class="row" style="gap:8px;margin-top:6px"><span class="mut xs" style="width:18px">${j+1}</span><input data-hs="${i}.${j}.reps" type="number" inputmode="numeric" value="${s.reps}" data-ngr="${s.reps>0?1:0},${Math.max(k==='time'?3600:200,s.reps||0)}" aria-label="${k==='time'?'секунды':'повторы'}"><span class="mut xs">${k==='time'?'с':'повт'}</span>${k==='reps'?`<input data-hs="${i}.${j}.w" type="number" inputmode="decimal" step="0.25" value="${Math.abs(s.w||0)}" data-ngr="0,${Math.max(isAsst(EX(e.id))?300:500,Math.abs(s.w||0))}" aria-label="${isAsst(EX(e.id))?'помощь':'вес'}"><span class="mut xs">${isAsst(EX(e.id))?'кг помощи':'кг'}</span>`:''}<button class="pill" data-hx="${i}.${j}">✕</button></div>`).join('')+`<button class="btn s out" data-ha="${i}" style="margin-top:8px">+ подход</button>`}
  ${S.settings.rate&&k!=='cardio'?rateHtml('heR'+i,e.rate||0,'Тяжесть упражнения'):''}</div>`}).join('')}
 <button class="btn s out" id="heAddEx" style="margin-top:14px">+ упражнение</button>
 <button class="btn" id="heOk" style="margin-top:16px">${fresh?'Готово':'Сохранить'}</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="heDel">Удалить тренировку</button><button class="btn sec" data-close>${fresh?'Закрыть':'Отмена'}</button></div>`,el=>{
  const q=s=>el.querySelector(s);const nv=s=>{const x=parseFloat(String(q(s).value).replace(',','.'));return x>0?x:null};
  const heK0=histKcal(d)||undefined;
  const read=()=>{d.title=q('#heT').value.trim()||h.title||'Тренировка';{const nt=q('#heN').value.trim();if(nt)d.note=nt;else delete d.note}/* другой день: время начала сдвигается вместе с датой, но не в будущее */{const nd=q('#heD').value;if(/^\d{4}-\d\d-\d\d$/.test(nd)&&(nd<=today()||d._new)&&nd!==d.date){const k=Math.round((new Date(nd+'T12:00')-new Date(d.date+'T12:00'))/864e5);if(d.ts){const t=new Date(d.ts);t.setDate(t.getDate()+k);d.ts=d._new?+t:Math.min(+t,Date.now())}d.date=nd}}/* время начала поменяли руками: ставим его на день записи, но не в будущее */{const tv=q('#heTm').value.slice(0,5);if(/^\d\d:\d\d$/.test(tv)&&tv!==(d.ts?hm(d.ts):'')){d.ts=+new Date(d.date+'T'+tv);/* у плана на будущий день время своё, в прошлое его не сдвигаем */if(d._new)d._tm=tv;else d.ts=Math.min(d.ts,Date.now())}}const dm=nv('#heDur')||0;/* минуты не трогали: секунды остаются точными (R4) */d.dur=dm===dm0?h.dur:Math.round(dm*60);{const kv=nv('#heKc')||undefined;if(kv!==heK0){d.kcal=kv;d.kcalMan=kv?1:undefined}}d.hrAvg=nv('#heHa')||undefined;d.hrMax=nv('#heHm')||undefined;el.querySelectorAll('[data-hs]').forEach(i=>{const[a,b,c]=i.dataset.hs.split('.');const v=parseFloat(String(i.value).replace(',','.'));d.ex[+a].sets[+b][c]=v>=0?(c==='w'&&isAsst(EX(d.ex[+a].id))?-v||0:v):0});/* кардио тоже: окно перерисовывается по черновику, без этого минуты и дистанция возвращались к прежним */d.ex.forEach((e,i)=>{if(!q('#heM'+i))return;e.sets=[Object.assign({},e.sets[0],{reps:nv('#heM'+i)||1})];const km=nv('#heK'+i);if(km)e.km=km;else delete e.km});/* 6.33: в кардио и занятиях поменяли минуты, а длительность не трогали: она едет следом, иначе разница считалась силовой */{const cm=H=>(H.ex||[]).length&&H.ex.every(e=>kindOf(EX(e.id))==='cardio')?H.ex.reduce((s,e)=>s+(e.sets||[]).reduce((q,x)=>q+(+x.reps||0),0),0):0,a0=cm(h),a1=cm(d);if(dm===dm0&&a0&&a1&&a0!==a1)d.dur=Math.max(60,Math.round((h.dur||0)+(a1-a0)*60))}};
  /* окно с правками не закрывается молча: «Назад» и касание фона спрашивают. Пометка живёт на черновике d, он переживает перерисовки окна */
  const LV='Выйти без сохранения? Правки в этой тренировке пропадут.',touch=()=>{HE_EDIT.add(d);el.leave=LV};if(HE_EDIT.has(d))el.leave=LV;
  el.addEventListener('input',touch);el.addEventListener('click',ev=>{const b=ev.target.closest('button');if(b&&b.id!=='heCx'&&b.id!=='heDel'&&b.dataset.close==null)touch()},true);
  d.ex.forEach((e,i)=>rateBind(el,'heR'+i,v=>e.rate=v));
  el.addEventListener('click',ev=>{let b;if(b=ev.target.closest('[data-hx]')){read();const[a,j]=b.dataset.hx.split('.');if(d.ex[+a].sets.length>1){d.ex[+a].sets.splice(+j,1);editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew})}else toast(d.ex.length>1?'Последний подход: упражнение целиком убирает кнопка «Убрать»':'Последний подход: удали упражнение через «Удалить тренировку» или оставь')}
   else if(b=ev.target.closest('[data-hxe]')){read();const a=+b.dataset.hxe;ask('Убрать «'+esc(EX(d.ex[a].id).n)+'» из этой тренировки?','Убрать','Отмена',true).then(y=>{if(y){d.ex.splice(a,1);editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew})}})}
   /* 6.23: посмотреть комплекс и вернуться к правке; правки в окне при этом остаются в черновике */
   else if(ev.target.closest('#heCx')){read();const again=()=>editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew});
    sheet(`<h2>${esc(hc.name)}</h2><div class="mut sm">Комплекс: ${hc.items.length} упр. Здесь он только для просмотра.</div><div id="heCxL">${hc.items.map(i=>{const E=EX(i.ex);return`<div class="exr"><div class="th">${thumb(E)}</div><div class="sp"><h3>${esc(E.n)}</h3><div class="mut sm">${itemLine(i)}${kindOf(E)==='cardio'?'':' · отдых '+i.rest+' с'}</div></div></div>`}).join('')}</div><button class="btn" id="heCxBack" data-sback style="margin-top:14px">← К тренировке</button>`,x=>{if(HE_EDIT.has(d))x.leave=LV;x.querySelector('#heCxBack').onclick=again})}
   /* вернуть упражнения, подходы и веса как в комплексе: всегда с вопросом, остальное в записи не трогаем */
   else if(ev.target.closest('#heCxRe')){read();ask('Обновить из комплекса «'+esc(hc.name)+'»?<br><span class="mut sm" style="font-weight:400">Упражнения, подходы, повторы и веса в этой тренировке заменятся данными комплекса. Дата, время, пульс, калории и заметка останутся. Сам комплекс не изменится.</span>','Да','Нет',true).then(y=>{if(y){d.ex=cxToEx(hc);editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew});toast('Обновлено из комплекса. Не забудь «Сохранить»')}})}
   /* 6.17: в запись истории можно добавить упражнение (подходы и вес как в прошлый раз) */
   else if(ev.target.closest('#heAddEx')){read();closeSheet();openPicker(ids=>{const id=ids[0],k=kindOf(EX(id)),it=newItem(id),l=lastFor(id),s0=l&&l.sets[0],reps=(s0&&s0.reps)||it.reps,w=k==='reps'?(s0?s0.w||0:it.w||0):0;
    d.ex.push({id,kind:k,target:reps,full:true,sets:[...Array(k==='cardio'?1:(l&&l.sets.length)||it.sets)].map(()=>k==='reps'?{reps,w}:{reps})});editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew})},{one:true,title:'Что добавить',ok:'Добавить',back:()=>editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew})})}
   else if(b=ev.target.closest('[data-ha]')){read();const e=d.ex[+b.dataset.ha];const l=e.sets[e.sets.length-1]||{reps:10,w:0};e.sets.push({reps:l.reps,w:l.w});editHist(idx,fresh,{h,d,isNew:dr&&dr.isNew})}});
  q('#heOk').onclick=()=>{read();
   d.ex.forEach(e=>{e.full=e.pg?pgFull(e):!e.low&&!e.cut&&e.sets.every(s=>s.reps>=(e.target||0))});if(d._new){if(!d.ex.length){toast('Добавь хотя бы одно упражнение');return}/* 6.23: будущий день: это план на дату, а не сделанная тренировка (qlog.js) */if(d.date>today()){dpPut(d);closeSheet();render();toast('Запланировано на '+dshort(d.date));return}if(d._dp){dpDel(d._dp);dpRem()}delete d._dp;/* длительность не вписали: оценка */if(!(d.dur>0))d.dur=exEst(d.ex);d.ts=Math.min(d.ts,Date.now());delete d._new;delete d._tm}
   if(!d.kcalMan)d.kcal=kcalEst(d)||undefined;const k=at();if(k<0&&!(dr&&dr.isNew)){lost();return}d.id=d.id||rvIdH(h);if(k<0)S.hist.push(d);else S.hist[k]=d;(window.ARC_X=window.ARC_X||[]).push(d.date);if(k<0||h.date!==d.date){window.ARC_X.push(h.date);S.hist.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)))}if(typeof hcArc==='function')try{hcArc()}catch(e){}save();closeSheet();render();toast('Сохранено')};
  if(d._new){/* длительность новой тренировки можно не вписывать: посчитается по подходам (guard.js пустое поле пропустит) */q('#heDur').dataset.opt=1;/* удалять ещё нечего: остаётся одна «Отмена» */q('#heDel').parentNode.style.display='block';q('#heDel').remove()}else q('#heDel').onclick=async()=>{if(await ask('Удалить эту тренировку из истории?','Удалить','Отмена',true)){const k=at();if(k<0){lost();return}/* архив пульса и калорий за этот день считается заново */const arc=()=>{(window.ARC_X=window.ARC_X||[]).push(d.date);if(typeof hcArc==='function')try{hcArc()}catch(e){}};
   delUndo('Тренировка удалена','h:'+rvIdH(S.hist[k]),()=>{S.hist.splice(k,1);arc();save();render()},arc)}}})}
$('doneBox').addEventListener('click',e=>{if(e.target.closest('#histMore')){window.HIST_N=(window.HIST_N||10)+20;render();return}const he=e.target.closest('[data-hed]');if(he){editHist(+he.dataset.hed);return}const b=e.target.closest('[data-rep]');if(!b)return;const h=S.hist[+b.dataset.rep];
 startItems(h.title,(h.ex||[]).filter(e=>e.sets&&e.sets.length).map(e=>e.pg?/* 6.31: из недели программы повторяем числа комплекса */{ex:e.id,sets:e.pg.s,reps:e.pg.r,w:e.pg.w,rest:90}:({ex:e.id,sets:Math.max(1,e.sets.length),reps:e.target||e.sets[0].reps,w:topW(e.sets.map(s=>s.w||0)),rest:90})),h.cx||null)});
function editProfile(){const p=S.profile;
 sheet(`<h2>Профиль</h2><label class="f">Имя</label><input id="pN" value="${esc(p.name)}">
 <div class="grid2"><div><label class="f">Возраст</label><input id="pA" type="number" inputmode="numeric" value="${p.age||''}"></div><div><label class="f">Рост, см</label><input id="pH" type="number" inputmode="numeric" value="${p.height}"></div></div>
 <label class="f">Пол</label><select id="pS"><option value="m">Мужской</option><option value="f" ${p.sex==='f'?'selected':''}>Женский</option></select>
 <label class="f">Цель</label><select id="pG">${Object.entries(GOALS).map(([a,b])=>`<option value="${a}" ${p.goal===a?'selected':''}>${b}</option>`).join('')}</select>
 <label class="f">Тренировок в неделю (цель)</label><select id="pF">${[1,2,3,4,5,6,7].map(n=>`<option ${p.freq===n?'selected':''}>${n}</option>`).join('')}</select>
 <button class="btn" id="pOk" style="margin-top:16px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#pOk').onclick=()=>{p.name=el.querySelector('#pN').value.trim().slice(0,30)||p.name;p.age=+el.querySelector('#pA').value||p.age;p.height=+el.querySelector('#pH').value||p.height;const kc=goalSet(el.querySelector('#pG').value);p.sex=el.querySelector('#pS').value;p.freq=+el.querySelector('#pF').value;save();closeSheet();render();toast(kc?'Профиль сохранён. Норма калорий снова по расчёту: '+foodGoals().kcal.toLocaleString('ru-RU')+' ккал':'Профиль сохранён')}})}
function addMeas(date){const ed=date?S.meas.find(m=>m.date===date):null;const last={};S.meas.forEach(m=>Object.keys(MKEYS).forEach(k=>{if(m[k]!=null)last[k]=m[k]}));
 sheet(`<h2>${ed?'Запись за '+dshort(date):'Новые замеры'}</h2><div class="mut sm">Заполни только то, что измерил. Вес утром натощак; обхваты по самой широкой части, талию на уровне пупка.</div>
 <label class="f">Дата</label><input id="mD" type="date" value="${date||today()}" max="${today()}">
 <div class="grid2">${Object.entries(MKEYS).map(([k,[n,u]])=>`<div><label class="f">${n}, ${u}</label><input data-k="${k}" type="number" inputmode="decimal" step="0.1" value="${ed&&ed[k]!=null?ed[k]:''}" placeholder="${!ed&&last[k]!=null?num(last[k]):''}"></div>`).join('')}</div>
 <button class="btn" id="mOk" style="margin-top:16px">Сохранить</button>${ed?'<button class="btn danger" id="mDel" style="margin-top:10px">Удалить запись</button>':''}<button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#mOk').onclick=()=>{const k0=typeof foodGoals==='function'?foodGoals().kcal:0;const d=el.querySelector('#mD').value||today();const vals={};
  el.querySelectorAll('[data-k]').forEach(i=>{const v=parseFloat(String(i.value).replace(',','.'));if(v>0&&v<400)vals[i.dataset.k]=Math.round(v*10)/10});
  if(!Object.keys(vals).length){toast('Введи хотя бы одно значение');return}
  const hadFat=lastM('fat')!=null;
  if(ed){measGone(ed,d===ed.date?vals:{});S.meas=S.meas.filter(m=>m!==ed)}let rec=S.meas.find(m=>m.date===d);if(!rec){rec={date:d};S.meas.push(rec)}/* служебное (сопротивление с весов и прочее) переезжает вместе с правкой */if(ed)Object.keys(ed).forEach(k=>{if(!MKEYS[k]&&k!=='src'&&rec[k]==null)rec[k]=ed[k]});Object.assign(rec,vals);
  /* вписанное руками больше не «из данных здоровья»: иначе следующая синхронизация вернула бы своё число. Не тронутое в правке остаётся за источником */
  Object.keys(vals).forEach(k=>{const s0=ed&&ed.src&&ed[k]===vals[k]&&ed.src[k];if(s0)(rec.src=rec.src||{})[k]=s0;else if(rec.src)delete rec.src[k]});
  S.meas.sort((a,b)=>a.date<b.date?-1:1);save();closeSheet();renderMe();{const k1=typeof foodGoals==='function'?foodGoals().kcal:0;if(k0&&k1&&k1!==k0){toast(`Записано. Цель калорий изменилась: ${k0} → ${k1} ккал: ${vals.fat!=null?'с процентом жира обмен считается по составу тела':'она считается от веса'}`);return}}toast(vals.fat!=null&&!hadFat?'Записано. Основной обмен и цель калорий теперь считаются по составу тела':'Записано: '+Object.keys(vals).map(k=>MKEYS[k][0].toLowerCase()).join(', '))};
 const del=el.querySelector('#mDel');if(del)del.onclick=async()=>{if(!(await ask('Удалить запись за '+dshort(ed.date)+'?'+(ed.src&&Object.values(ed.src).includes('hc')?'<br><span class="mut sm" style="font-weight:400">Она пришла из сторонних данных. Там она останется, а сюда больше не вернётся.</span>':''),'Удалить','Отмена',true)))return;delUndo('Запись удалена','m:'+ed.date,()=>{measGone(ed,{});S.meas=S.meas.filter(m=>m!==ed);save();closeSheet();renderMe()})}})}
/* предел веса тела один для всех окон: запись, замер, цель, первый запуск */
const KG_LIM=[20,300],kgOk=v=>v>=KG_LIM[0]&&v<=KG_LIM[1],kgText=n=>(n||'Вес')+' от '+KG_LIM[0]+' до '+KG_LIM[1]+' кг';
/* целевой вес ниже здорового для роста (ИМТ 18,5): текст ошибки или '' */
function goalWLow(v,h){h=+(h||S.profile.height);if(!(v>0&&h>=100))return'';const m=Math.ceil(18.5*(h/100)**2);return v<m?'Это ниже здорового веса для роста '+Math.round(h)+' см. Поставь цель не меньше '+m+' кг':''}
function setGoalW(cb){const g=S.settings.goalWeight;sheet(`<h2>Целевой вес</h2><div class="mut sm">Безопасный темп похудения: 0,5–1 кг в неделю.</div><input id="gw" aria-label="Целевой вес" type="number" inputmode="decimal" step="0.5" value="${g||''}" placeholder="например, 85" style="margin-top:12px"><button class="btn" id="gwOk" style="margin-top:14px">Сохранить</button>${g?'<button class="btn sec" id="gwDel" style="margin-top:10px">Убрать цель</button>':''}`,el=>{
 const done=()=>{save();closeSheet();(cb||render)()};
 el.querySelector('#gwOk').onclick=()=>{const v=parseFloat(String(el.querySelector('#gw').value).replace(',','.'));if(!kgOk(v)){toast(kgText('Целевой вес'));return}{const cw=curWeight(),gl=S.profile.goal;if(cw&&gl==='lose'&&v>=cw){toast('Цель «Похудеть»: целевой вес должен быть меньше текущего ('+num(cw)+' кг)');return}if(cw&&gl==='muscle'&&v<=cw){toast('Цель «Набрать»: целевой вес должен быть больше текущего ('+num(cw)+' кг)');return}}{const lo=goalWLow(v);if(lo){toast(lo);return}}S.settings.goalWeight=Math.round(v*10)/10;done()};
 const d=el.querySelector('#gwDel');if(d)d.onclick=()=>{S.settings.goalWeight=null;glDrop();done()}})}
function chart(pts,color,unit,goal){if(pts.length<2)return`<div class="mut sm" style="padding:14px 0">${pts.length?'Нужна ещё хотя бы одна запись для графика. Сейчас: '+num(pts[0].v)+' '+unit:'За этот период записей нет'}</div>`;
 const W=600,H=190,P=36;const vs=pts.map(p=>p.v).concat(goal?[goal]:[]);let lo=Math.min(...vs),hi=Math.max(...vs);if(hi-lo<1){hi+=.5;lo-=.5}const pd=(hi-lo)*.08;lo-=pd;hi+=pd;
 const t0=Date.parse(pts[0].d),t1=Date.parse(pts[pts.length-1].d);const x=p=>P+(Date.parse(p.d)-t0)/((t1-t0)||1)*(W-2*P),y=v=>H-28-(v-lo)/(hi-lo)*(H-60);
 const d=pts.map((p,i)=>(i?'L':'M')+x(p).toFixed(1)+','+y(p.v).toFixed(1)).join('');const L=pts[pts.length-1];
 return`<svg class="chart" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${color};stop-opacity:.35"/><stop offset="1" style="stop-color:${color};stop-opacity:0"/></linearGradient></defs>
 ${[0,.5,1].map(f=>{const v=lo+(hi-lo)*f;return`<line x1="${P}" x2="${W-P}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${P-6}" y="${y(v)+5}" class="ax" text-anchor="end">${Math.round(v)}</text>`}).join('')}
 ${goal?`<line x1="${P}" x2="${W-P}" y1="${y(goal)}" y2="${y(goal)}" style="stroke:var(--ok)" stroke-dasharray="8 6" stroke-width="2"/><text x="${W-P}" y="${y(goal)-6}" class="ax" style="fill:var(--ok)" text-anchor="end">цель ${num(goal)}</text>`:''}
 <path d="${d}L${x(L)},${H-28}L${x(pts[0])},${H-28}Z" fill="url(#cg)"/><path d="${d}" fill="none" style="stroke:${color}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
 ${pts.map(p=>`<circle cx="${x(p)}" cy="${y(p.v)}" r="5" style="fill:${color}"/>`).join('')}
 <text x="${W-P}" y="${Math.max(22,y(L.v)-14)}" class="vl" text-anchor="end">${num(L.v)} ${unit}</text>
 <text x="${P}" y="${H-6}" class="ax">${dshort(pts[0].d)}</text><text x="${W-P}" y="${H-6}" class="ax" text-anchor="end">${dshort(L.d)}</text></svg>`}
$('exp').onclick=()=>fileOut('nookfit-'+today()+'-'+hm(Date.now()).replace(/\D/g,'')+'.json',stateFile(),'application/json','Копия');
/* выбор файла: на телефоне системное окно документов (модуль NfFile), потому что <input> в Android предлагает ещё и камеру. use получает файлы как у <input>:
   name и text(), а у непрочитанного err: 'big' или 'read'. Модуля нет (браузер, прежняя сборка) или окно не открылось: прежний <input>.
   Он же берёт файл, который для модуля слишком большой, но открыть его сам, без нового нажатия, WebView не даст (FP.old) */
const FP={n:0,at:0,old:false};
function pickFiles(kind,inp,use){const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.NfFile,t0=Date.now();
 if(!P||!P.pick||FP.old){FP.old=false;inp.click();return}
 /* двойное нажатие. Через две минуты без ответа выбор снова доступен, а запоздавший ответ уже не нужен */if(t0-FP.at<12e4){if(t0-FP.at>2000)toast('Подожди, файл открывается');return}
 FP.at=t0;const n=++FP.n;
 P.pick({kind,multiple:!!inp.multiple}).then(r=>{if(n!==FP.n)return;FP.at=0;const L=pickGot(r);if(L.length)use(L)},e=>{if(n!==FP.n)return;FP.at=0;const m=String(e&&e.message||e);if(typeof dbgLog==='function')dbgLog('err','Выбор файла: '+m);
  if(m==='busy')return;if(Date.now()-t0<4000)inp.click();else{FP.old=true;toast('Не получилось открыть выбор файла. Попробуй ещё раз')}})}
/* отмена: пустой список. uri вместо text: файлы вместе не влезли в одно сообщение, этот модуль отдаёт отдельно, когда до него дошла очередь */
function pickGot(r){const L=(r&&!r.cancelled&&r.files||[]).map(x=>{const o={name:x.name||'файл',err:x.err||'',text:async()=>{if(!o.err&&x.uri){let y;try{y=await Capacitor.Plugins.NfFile.read({uri:x.uri})}catch(e){}o.err=y?y.err||'':'read';if(o.err==='big')FP.old=true;else if(!o.err)return y.text||''}if(o.err)throw new Error(o.err);return x.text||''}};return o});if(L.some(x=>x.err==='big'))FP.old=true;return L}
/* что сказать о непрочитанных: каждый назван, сначала слишком большие */
function pickWhy(L){const nm=e=>{const a=L.filter(f=>f.err===e).map(f=>'«'+f.name.slice(0,60)+'»');return a.length?[(a.length>1?'ы ':' ')+a.slice(0,5).join(', ')+(a.length>5?' и ещё '+(a.length-5):''),a.length>1]:null},b=nm('big'),r=nm('read');
 return[b?'Файл'+b[0]+(b[1]?' слишком большие':' слишком большой')+' для этого окна. Нажми кнопку ещё раз и выбери '+(b[1]?'их':'его')+': откроется другое, оно берёт и большие':'',r?'Не получилось открыть файл'+r[0]+'. Скачай '+(r[1]?'их':'его')+' на телефон и выбери снова':''].filter(Boolean).join('. ')}
/* Android выгрузил приложение, пока окно было открыто: ответ приходит при новом запуске, продолжаем с того же места */
function pickBack(r){if(!r||r.pluginId!=='NfFile'||!r.success)return;const L=pickGot(r.data);if(!L.length)return;const go=()=>setTimeout(()=>{if(r.data.kind==='csv'){hrdSheet();hrdRun(L,$('hrdRes'))}else if(r.data.kind==='table')imxRun(L);else impRun(L)},500);
 storeReady.then(()=>{if(document.readyState==='complete')go();else window.addEventListener('load',go,{once:true})})}
const impPick=()=>pickFiles('json',$('impFile'),impRun);
$('imp').onclick=impPick;
/* политика внутри приложения: в окне, чтобы «Назад» не уводил со страницы */
document.addEventListener('click',e=>{if(e.target.closest('#ppLink,[data-pp]'))sheet('<iframe src="privacypolicy.html" title="Конфиденциальность" style="width:100%;height:70vh;border:0;border-radius:12px;background:#0e1013"></iframe><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>')});
/* статус копий: «Копия · сегодня 14:30» или «Копий нет» */
function bkWhen(t){if(!(t>0))return'';const d=new Date(t);const td=ds(d)===today()?'сегодня':ds(d)===ds(new Date(Date.now()-864e5))?'вчера':dshort(ds(d));return td+' '+hm(t)}
function bkStatus(){const a=$('bkPhone'),b=$('bkCloud');let t=0;try{t=+localStorage.getItem('nf-snap-at')||0}catch(e){}
 if(a)a.textContent=t?'Копия · '+bkWhen(t):'Копий нет';if(b)b.textContent=!syncOn()?'Не подключено':S.dirty?'Есть несохранённое':S.sync.at?'Копия · '+bkWhen(S.sync.at):'Подключено'}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){try{DBS.flush()}catch(e){}if(S.dirty&&syncOn()&&!syncBusy)push()}});
/* авто-копии по дням */
$('snapBtn').onclick=async()=>{const L=await DBS.snaps();if(!L.length){toast('Авто-копий пока нет: первая появится сегодня');return}
 sheet(`<h2>Авто-копии</h2><div class="mut sm">Приложение само сохраняет копию за каждый день, когда ты что-то записывал, и хранит последние 7. Выбери день, на который вернуться.</div><div class="list" style="margin-top:8px">${L.map(x=>`<div class="row" data-snap="${x.k}" style="cursor:pointer"><div class="sp"><b>${dshort(x.d)}${x.at?' '+x.at+' · перед загрузкой копии или переносом':''}</b><div class="mut xs">тренировок ${x.hist} · замеров ${x.meas} · дней питания ${x.food} · комплексов ${x.cx}</div></div><span class="pill acc">Вернуть</span></div>`).join('')}</div><button class="btn sec" data-close style="margin-top:12px">Отмена</button>`,el=>el.addEventListener('click',async e=>{const r=e.target.closest('[data-snap]');if(!r)return;closeSheet();
  if(!(await ask('Вернуть данные на '+dshort(r.dataset.snap.slice(5,15))+r.dataset.snap.slice(15)+'? '+copyNote(),'Вернуть')))return;
  let d=null;try{d=copyClean(JSON.parse(await DBS.get(r.dataset.snap)))}catch(x){}if(!d){toast('Не получилось прочитать копию');return}toast(copyDone(await copyApply(d),'Данные возвращены'))}))};
$('impFile').onchange=e=>{const L=[...e.target.files];if(L.length)impRun(L);e.target.value=''};
async function impRun(L){const f=L[0];let d=null,tx='';try{tx=await f.text()}catch(x){if(f.err){toast(pickWhy([f]));return}}try{d=JSON.parse(tx);if(d&&d.plan&&!d.cx&&Array.isArray(d.hist)){const n=defaults();migrate(d,n);d=n}d=copyClean(d)}catch(x){d=null}
 if(!d){toast('Это не файл копии NookFit');return}
 const fd=Object.values((d.food&&d.food.days)||{}).filter(x=>x&&(x.items||[]).length).length;
 if(!(await ask('Заменить текущие данные копией? В файле: тренировок '+d.hist.length+', замеров '+(d.meas||[]).length+', дней питания '+fd+', комплексов '+(d.cx||[]).length+'. '+copyNote(),'Заменить')))return;
 const r=await copyApply(d);$('onb').classList.remove('on');toast(copyDone(r,'Загружено'))}

/* достижения: уведомление о новых */
function checkAch(){try{const st=streaks();const x=Object.assign({bestStreak:st.best},totals());const s=achS(),got=ACH.filter(a=>a.f(s,x)).map(a=>a.id);const nw=got.filter(id=>!S.flags.ach.includes(id));
 if(nw.length){S.flags.ach=got;persist();const a=ACH.find(q=>q.id===nw[0]);/* кнопку «Вернуть» в тосте поздравление не сбивает: ждёт, пока она уйдёт */const show=()=>{const w=(toast.act||0)-Date.now();if(w>0)return setTimeout(show,w);toast('🏆 Новое достижение: '+a.n);beep(2,1175,.12)};setTimeout(show,600)}}catch(e){}}

/* ================= ПРОВЕДЕНИЕ ТРЕНИРОВКИ ================= */
let woTimer=null;
async function startCx(id){const c=S.cx.find(x=>x.id===id);if(!c)return;if(!c.items.length){toast('В комплексе нет упражнений');editCx(id);return}
 /* комплекс уже сделан сегодня: повтор только после подтверждения, отмена ничего не создаёт */
 if(!S.active&&!window.T_NOASK&&doneOn(today()).some(h=>h.cx===c.id||h.title===c.name)&&!(await ask('«'+esc(c.name)+'» сегодня уже сделан. Начать его ещё раз?','Начать ещё раз','Отмена')))return;
 return startItems(c.name,c.items,c.id)}
/* можно ли начинать новую тренировку: есть упражнения, а прежняя закрыта. Её сделанные подходы уходят в историю.
   Обёртки startItems, которые смотрят на S.active (care, today, coach), зовут это первыми: дальше они видят, что прежней тренировки уже нет */
async function woReady(items){if(!Array.isArray(items)||!items.some(i=>i&&i.ex)){toast('В этой тренировке нет упражнений');return false}
 const a=S.active;if(!a)return true;if(!woFix(a).ex.length){S.active=null;return true}
 const dn=a.ex.reduce((q,e)=>q+e.sets.filter(s=>s.done).length,0),all=a.ex.reduce((q,e)=>q+e.sets.length,0),bk=woBkSec(a)>=60;
 if(!(await ask('Уже идёт тренировка «'+esc(a.title)+'»'+(a.date&&a.date!==today()?' от '+dshort(a.date):'')+'. Начать новую?<br><span class="mut sm" style="font-weight:400">'+(dn||bk?(dn?'Сделано '+dn+' из '+all+' подходов.':'Таймер кардио идёт.')+' Прежняя тренировка сохранится в истории.':'В прежней ничего не отмечено, она закроется без записи.')+'</span>','Начать новую','Продолжить старую'))){if(S.active)openWorkout();return false}
 if(S.active===a)woKeep(a);return true}
/* секунды идущего или приостановленного таймера кардио, если он от этой тренировки */
function woBkSec(a){const e=a.ex[bike.item];return e&&e.kind==='cardio'&&!e.sets[0].done&&(bike.run||bike.paused>0)?Math.max(0,(bike.run?(Date.now()-bike.start)/1000:bike.paused)-(bike.skip||0)):0}
/* тренировка заканчивается, а таймер кардио идёт или на паузе: от минуты записываем, меньше просто гасим. Иначе он пищал бы дальше и всплыл в следующей */
function woBkEnd(a,quiet){if(!bike.run&&!(bike.paused>0))return;const l=a.last||0;let el=woBkSec(a);
  /* таймер забыли на полдня: берём не больше плана */if(el>3*3600){bike.run=false;bike.paused=el=bike.phases.reduce((q,x)=>q+x.s,0);bike.skip=0}
  const end=bike.run?Date.now():Math.max(l,Math.min(Date.now(),(bike.t0||a.start)+el*1000));
  if(el>=60){const id=a.idle;finishBike(false,quiet);a.last=end;a.idle=id}else bkReset()}
/* закрыть прежнюю тренировку ради новой: сделанное в историю, как по «Закончить», но без окон, числом, когда её начали */
function woKeep(a){woBkEnd(a);
 if(typeof SR==='object'&&SR)srStop();
 const has=a.ex.some(e=>e.sets.some(s=>s.done));if(has){const rec=woRec(a,woDur(a),a.last||Date.now()),p=S.hist[S.hist.length-1];S.hist.push(rec);if(p&&(p.ts||0)>rec.ts)S.hist.sort((x,y)=>(x.ts||Date.parse(x.date))-(y.ts||Date.parse(y.date)));woCxUp(rec);
  if(a.date!==today()){(window.ARC_X=window.ARC_X||[]).push(a.date);if(typeof hcArc==='function')try{hcArc()}catch(e){}}}
 S.active=null;save();stopRest();closeWorkout();if(typeof dpSweep==='function')dpSweep();if(has)toast('«'+a.title+'» сохранена в истории')}
/* пустая или битая запись идущей тренировки: оставляем только то, что можно показать */
function woFix(a){const g=(Array.isArray(a.ex)?a.ex:[]).filter(e=>e&&e.id&&Array.isArray(e.sets)&&e.sets.length&&e.sets.every(Boolean));if(!Array.isArray(a.ex)||g.length!==a.ex.length){a.ex=g;a.cur=null}if(!(a.start>0))a.start=Date.now();return a}
async function startItems(title,items,cxId){if(!(await woReady(items)))return;items=items.filter(i=>i&&i.ex);/* таймер кардио не переходит в новую тренировку */if(bike.run||bike.paused>0)bkReset();
 S.active={date:today(),cx:cxId,title,start:Date.now(),ex:items.map(i=>{const E=EX(i.ex);const k=kindOf(E);return{id:i.ex,kind:k,rest:i.rest,target:i.reps,sets:[...Array(k==='cardio'?1:i.sets)].map(()=>({reps:i.reps,w:i.w,done:false}))}})};
 save();beep(1,660,.01);say('Начинаем. Первое упражнение: '+EX(items[0].ex).n);openWorkout();/* день начинается с кардио: сразу экран таймера, старт всё равно кнопкой */if(S.active.ex[0].kind==='cardio')openBike(0)}
function openWorkout(){if(typeof hrConnect==='function'&&S.settings.hrDevice&&!HR.id&&BLE())/* сам, без нажатия: не вышло, значит короткая подсказка, а не окно поверх подхода */hrConnect(false,'t').catch(()=>{});openFull('wo');wake(true);renderWo();restoreRest();clearInterval(woTimer);woTimer=setInterval(()=>{if(S.active&&$('woClock'))$('woClock').textContent=fmt((Date.now()-S.active.start-woIdle(S.active))/1000)},1000)}
function closeWorkout(){clearInterval(woTimer);closeFull('wo')}
function nextSet(){for(let i=0;i<S.active.ex.length;i++){const j=S.active.ex[i].sets.findIndex(s=>!s.done);if(j>=0)return[i,j]}return null}
function woHero(a,nx){const hr=typeof hrLive==='function'?hrLive():0,z=hr?hrZone(hr):null;const hrT=`<button class="wot hrp" data-hr style="${z?'color:'+z[1]:''}"><span class="mut xs">❤ пульс</span><b>${hr||'подключить'}</b></button>`;
 if(!nx)return`<div class="card wohero" style="text-align:center"><div style="font-size:44px">🎉</div><h2 style="margin:6px 0">Все подходы сделаны</h2><div class="mut sm">Нажми «Закончить тренировку» внизу, чтобы сохранить результат.</div><div class="wotr" style="justify-content:center">${hrT}</div></div>`;
 const [i,j]=nx,e=a.ex[i],E=EX(e.id),s=e.sets[j],u=unitOf(e.kind);const an=EX_ANI.has(E.id)?`<img class="exani" src="img/an/${E.id}.webp" alt="">`:EX_ART.has(E.id)?artAnim(E):`<div class="woth">${thumb(E)}</div>`;
 const tg=e.kind==='cardio'?`<b>${e.target}</b> мин`:e.kind==='time'?`<b>${s.reps}</b> с`:`<b>${s.reps}</b> повт.${s.w<0?` · помощь <b>${num(-s.w)}</b> кг`:s.w?` × <b>${num(s.w)}</b> кг`:''}`;const left=e.sets.filter(q=>!q.done).length-1;
 return`<div class="card wohero"><div class="row"><span class="pill acc">Сейчас</span><button class="pill vcp ${typeof VC==='object'&&VC.on?'on':''}" data-vc="tg" aria-label="голосовое управление">🎙${S.settings.vc?'':' выкл'}</button><span class="mut sm sp" style="text-align:right">упражнение ${i+1} из ${a.ex.length}${e.kind==='cardio'?'':` · подход ${j+1} из ${e.sets.length}`}</span></div>
 <div class="woan" data-ex="${E.id}">${an}</div><h2 style="margin:10px 0 2px">${esc(E.n)}</h2><div class="wotg">${tg}</div>
 ${e.kind==='cardio'?`<button class="btn" style="margin-top:12px" data-bike="${i}">▶ Запустить таймер</button>`:`<button class="btn" id="woGo" style="margin-top:12px" data-go="${i},${j}">▶ Начать подход</button>`}
 <div class="mut xs" id="woHrL" style="margin-top:8px;min-height:14px">${typeof hrLine==='function'&&hrLine()?hrLine():''}</div><div class="wotr" style="margin-top:4px">${hrT}<div class="wot"><span class="mut xs">⏱ отдых после</span><b>${e.rest?e.rest+' с':'нет'}</b></div><div class="wot"><span class="mut xs">осталось</span><b>${e.kind==='cardio'?'1':left+1} ${e.kind==='cardio'?'заезд':'подх.'}</b></div></div>
 <div class="row" style="gap:8px;margin-top:10px">${e.kind==='cardio'?'':`<button class="btn sec s sp" id="woDo" data-i="${i}" data-j="${j}">✓ Уже сделан</button><button class="btn sec s sp" data-wed="${i},${j}">✎ Изменить</button>`}</div></div>`}
function renderWo(){const a=S.active;if(!a)return;woFix(a);const nx=typeof curSet==='function'?curSet():nextSet();
 const dn=a.ex.reduce((x,e)=>x+e.sets.filter(s=>s.done).length,0),all=a.ex.reduce((x,e)=>x+e.sets.length,0);
 /* 6.30: страница камеры живёт всю тренировку. Вынуть её из разметки значит загрузить заново, поэтому меняем всё вокруг неё */[...$('wo').childNodes].forEach(n=>{if(n.nodeName!=='IFRAME')n.remove()});
 $('wo').insertAdjacentHTML('beforeend',`<div class="topbar wotop"><button class="ib" id="woClose" aria-label="свернуть" title="Свернуть">⌄</button><div class="sp"><div class="mut xs" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(a.title)} · ${dn} из ${all}</div><b${a.ex.every(e=>e.kind==='cardio')?' style="display:none"':''}>Время: <span id="woClock">${fmt((Date.now()-a.start-woIdle(a))/1000)}</span></b></div><button class="ib" id="woSnd" aria-label="голос">${S.settings.voice?'🔊':'🔇'}</button><button class="lnk" id="woFinTop" style="font-weight:800">Готово</button></div><div class="wrap" style="padding-top:0">
 <div class="bar" style="margin:0 0 6px"><i style="width:${all?dn/all*100:0}%;background:var(--acc)"></i></div>
 ${a.ex.length?woHero(a,nx)+'<h3 style="margin:16px 4px 6px">Вся тренировка</h3>':'<div class="card" id="woNone" style="text-align:center;margin-bottom:12px"><h2 style="margin:6px 0">Здесь нет упражнений</h2><div class="mut sm">Добавь упражнение или закрой эту тренировку.</div></div>'}
 ${a.ex.map((e,i)=>{const E=EX(e.id);const u=unitOf(e.kind);return`<div class="card"><div class="row"><div class="th" data-ex="${E.id}" style="cursor:pointer">${thumb(E)}</div><div class="sp" data-ex="${E.id}" style="cursor:pointer"><h3>${esc(E.n)}</h3><div class="mut sm">${e.kind==='cardio'?e.target+' мин':e.sets.length+'×'+e.target+(u?' '+u:'')+(e.kind==='reps'?' · '+kg(e.sets[0].w):'')}</div></div>${E.chk||e.kind==='reps'?`<button class="pill acc" data-act="check" data-id="${E.chk||'auto'}" data-nm="${esc(E.n)}" style="padding:7px 11px;font-size:13px">📷 Техника</button>`:''}</div>
 ${e.kind==='cardio'?(e.sets[0].done?`<div class="tip up">✓ ${e.sets[0].reps} мин${e.km?' · '+num(e.km)+' км':''}</div>`:`<button class="btn out" style="margin-top:12px" data-bike="${i}">▶ ${e.id==='bike'?'Запустить таймер велотренажёра':'Запустить таймер'}</button>`):
 `<div class="sets">${e.sets.map((s,j)=>`<button class="set ${s.done?(s.reps>=e.target?'ok':'part'):''} ${nx&&nx[0]===i&&nx[1]===j?'next':''}" data-i="${i}" data-j="${j}"><b>${s.reps}${u?'<small> '+u+'</small>':''}</b>${s.w?wn(s.w)+' кг':e.kind==='time'?'▶':'×'}${s.rpe?' '+rateDot(s.rpe):''}</button>`).join('')}<button class="set" data-add="${i}"><b>+</b>подход</button></div>`}</div>`}).join('')}
 <button class="btn sec" id="woAddEx">+ Упражнение</button>
 <button class="btn" id="woFinish" style="margin:10px 0 ${a.ex.length?10:24}px">${!a.ex.length?'Закрыть тренировку':nx?'Закончить досрочно':'Закончить тренировку ✓'}</button>${a.ex.length?'<button class="btn sec" id="woCancel" style="margin:0 0 24px">Отменить тренировку</button>':''}</div>`);if($('woCancel'))$('woCancel').onclick=woCancel;
 $('woClose').onclick=()=>{/* быстрое «Кардио», в котором ничего не сделано: не оставляем висеть. Таймер идёт или на паузе: только сворачиваем */const q=S.active;if(q&&q.quick&&!bike.run&&!(bike.paused>0)&&!q.ex.some(e=>e.sets.some(x=>x.done))&&!(typeof SR==='object'&&SR)){woDrop();return}closeWorkout()};
 $('woFinish').onclick=finishWorkout;
 $('woAddEx').onclick=()=>openPicker(ids=>{ids.forEach(id=>{const i=newItem(id);const k=kindOf(EX(id));S.active.ex.push({id,kind:k,rest:i.rest,target:i.reps,sets:[...Array(k==='cardio'?1:i.sets)].map(()=>({reps:i.reps,w:i.w,done:false}))})});save();renderWo()});
 $('wo').querySelector('.wrap').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.add!=null){const E=S.active.ex[+b.dataset.add];const l=E.sets[E.sets.length-1];E.sets.push({reps:l.reps,w:l.w,done:false});save();renderWo()}
  else if(b.dataset.wed){const q=b.dataset.wed.split(',');if(S.active.ex[+q[0]].kind==='cardio'){bkEdit(+q[0]);return}openSet(+q[0],+q[1],true);const o=document.querySelector('#sheetIn #seOk'),sx=S.active.ex[+q[0]].sets[+q[1]];if(o&&!sx.done){o.textContent='Сохранить';o.onclick=()=>{if(!(ed.reps>0)){toast('Поставь число больше нуля');return}/* «Стороны»: в плане подхода левая и правая хранятся так же, как в сделанном */const sd=ed.sd&&typeof sdReps==='function';if(sd){ed.reps=sdReps(ed.l,ed.r);if(!(ed.reps>0)){toast('Поставь число больше нуля');return}}const chg=sx.reps!==ed.reps||sx.w!==ed.w||sd&&(sx.l!==ed.l||sx.r!==ed.r);if(sx.w!==ed.w)sx.wm=1;sx.reps=ed.reps;sx.w=ed.w;if(sd){sx.l=ed.l;sx.r=ed.r}S.active.ex[+q[0]].sets.forEach((x,k)=>{if(k>+q[1]&&!x.done&&!x.wm)x.w=ed.w});save();closeSheet();renderWo();if(chg)toast('План подхода изменён')}}}
  else if(b.dataset.bike!=null)openBike(+b.dataset.bike);
  else if(b.dataset.i!=null){if(lpFired){lpFired=false;return}const i=+b.dataset.i,j=+b.dataset.j;const E=S.active.ex[i],st=E.sets[j];
   if(S.settings.quickSet&&!S.settings.camSet&&!st.done&&E.kind==='reps'){ed={i,j,reps:st.reps,w:st.w,rpe:0};doneSet()}else openSet(i,j)}});
 /* долгое нажатие на подход: открыть правку */
 const W=$('wo').querySelector('.wrap');let lpT=0;const lpOff=()=>clearTimeout(lpT);
 W.addEventListener('pointerdown',e=>{const b=e.target.closest('.set[data-i]');lpOff();if(!b)return;lpFired=false;lpT=setTimeout(()=>{lpFired=true;buzz(40);openSet(+b.dataset.i,+b.dataset.j,true)},480)});
 ['pointerup','pointercancel','pointerleave','pointermove'].forEach(n=>W.addEventListener(n,e=>{if(n!=='pointermove'||Math.abs(e.movementX)+Math.abs(e.movementY)>6)lpOff()}));
 W.addEventListener('contextmenu',e=>{if(e.target.closest('.set'))e.preventDefault()})}
let lpFired=false;
let ed=null;
/* оценка 1–10: насколько тяжело */
const RATE_F=['','😴','😌','🙂','😊','😀','😅','😤','🥵','😫','💀'],RATE_T=['','Вообще не почувствовал','Очень легко','Легко','Комфортно','Нормально','Ощутимо','Тяжело','Очень тяжело','На пределе','Не смог бы больше ни одного'];
const rateColor=v=>`hsl(${Math.round(125-(v-1)*13.5)} 75% 50%)`;
function rateHtml(id,v,label){return`<div class="rate" id="${id}" style="margin:12px 0"><div class="row" style="justify-content:space-between"><span class="mut">${label}</span><b class="rv" style="color:${v?rateColor(v):'var(--mut)'}">${v?v+' из 10':'не оценено'}</b></div>
 <div class="row" style="gap:10px;margin-top:6px"><span class="rf" style="font-size:34px;line-height:1">${v?RATE_F[v]:'🤔'}</span><div class="sp"><input type="range" min="1" max="10" step="1" value="${v||5}" style="width:100%;accent-color:${v?rateColor(v):'#888'}"><div class="mut xs rt">${v?RATE_T[v]:'Потяни ползунок: 1 легко, 10 предел'}</div></div></div></div>`}
function rateBind(el,id,cb){const b=el.querySelector('#'+id);if(!b)return;const i=b.querySelector('input');const up=()=>{const v=+i.value;b.querySelector('.rv').textContent=v+' из 10';b.querySelector('.rv').style.color=rateColor(v);b.querySelector('.rf').textContent=RATE_F[v];b.querySelector('.rt').textContent=RATE_T[v];i.style.accentColor=rateColor(v);cb(v)};i.oninput=up;i.onpointerdown=()=>setTimeout(up,0)}
const rateDot=v=>v?`<span class="rdot" style="display:inline-block;min-width:18px;padding:0 4px;border-radius:9px;background:${rateColor(v)};color:#111;font-size:11px;font-weight:700;text-align:center">${v}</span>`:'';
function exRate(e){if(e.rate)return e.rate;const v=(e.sets||[]).map(s=>s.rpe).filter(Boolean);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):0}
function rateExSheet(i){const E=S.active&&S.active.ex[i];if(!E)return;let v=E.rate||exRate(E)||0;sheet(`<h2>${esc(EX(E.id).n)}: как прошло?</h2><div class="mut sm">Оценка упражнения в целом. По ней подбирается вес на следующий раз.</div>${rateHtml('rtEx',v,'Тяжесть')}
 <button class="btn" id="rtOk">Сохранить оценку</button><button class="btn sec" data-close style="margin-top:10px">Пропустить</button>`,el=>{rateBind(el,'rtEx',x=>v=x);el.querySelector('#rtOk').onclick=()=>{if(v)E.rate=v;save();closeSheet();renderWo()}})}
function camSetStart(i,j){const E=S.active.ex[i];const X=EX(E.id);try{localStorage.setItem('podhod-set',JSON.stringify({i,j,target:E.sets[j].reps,delay:S.settings.camDelay||0,name:X.n,n:j+1}));localStorage.removeItem('podhod-set-result')}catch(e){}openCheck(X.chk||'auto',X.n)}
function camSetResult(){let r=null;try{r=JSON.parse(localStorage.getItem('podhod-set-result'));localStorage.removeItem('podhod-set-result');localStorage.removeItem('podhod-set')}catch(e){}
 if(!r||!S.active||!S.active.ex[r.i]||!S.active.ex[r.i].sets[r.j])return;if(!$('wo').classList.contains('on'))openWorkout();openSet(r.i,r.j,true);if(r.reps>0){ed.reps=r.reps;const o=$('seReps');if(o)o.textContent=r.reps;toast(`Камера насчитала ${r.reps} повт.${r.good!=null?' Чистых: '+r.good:''}`)}}
window.addEventListener('pageshow',()=>setTimeout(()=>{let b=0;try{b=localStorage.getItem('podhod-back-wo');localStorage.removeItem('podhod-back-wo')}catch(e){}if(b&&S.active&&!$('wo').classList.contains('on'))openWorkout();camSetResult()},50));
const exAlt=X=>!!(X&&(X.alt||/поперемен/i.test(X.n||'')));
const twoDb=X=>!!(X&&X.eq&&X.eq.includes('db')&&!X.one&&!/одной|гоблет|пуловер/i.test(X.n||''));
function openSet(i,j,noCam){const E=S.active.ex[i],s=E.sets[j];const X=EX(E.id);ed={i,j,reps:s.reps,w:s.w,rpe:s.rpe||0};const isT=E.kind==='time';
 if(!noCam&&!s.done&&S.settings.camSet&&E.kind==='reps'){camSetStart(i,j);return}
 sheet(`<h2>${esc(X.n)} · подход ${j+1}</h2>${perSide(X)&&!isT?`<div class="tip" id="seAlt" style="margin-top:8px">${exAlt(X)?'Попеременно':sideLeg(X)?'По очереди каждой ногой':'По очереди каждой рукой'}: ${s.reps} левой и ${s.reps} правой. Записывай число на одну сторону.${s.w&&!sideLeg(X)&&(X.eq||[]).some(q=>q==='db'||q==='kb')?` Вес ${num(s.w)} кг — это одна гантель в руке.`:''}</div>`:twoDb(X)&&!isT&&s.w?`<div class="tip" id="seAlt" style="margin-top:8px">${num(s.w)} кг — вес одной гантели, в каждой руке по ${num(s.w)} кг.</div>`:''}
 <div class="row" style="justify-content:space-between;margin:14px 0"><span class="mut">${isT?'Секунды':perSide(X)?'Повторы на каждую руку':'Повторы'}</span><div class="step"><button data-d="-1" data-k="reps">−</button><output id="seReps">${ed.reps}</output><button data-d="1" data-k="reps">+</button></div></div>
 ${E.kind==='reps'?`<div class="row seWr" style="justify-content:space-between;margin:14px 0"><span class="mut">${isAsst(X)?'Помощь тренажёра, кг':X.eq&&X.eq.includes('db')&&!X.one?'Вес одной гантели, кг':'Вес, кг'}</span><div class="step stw"><button data-d="-1" data-k="w">−1</button><button data-d="-0.5" data-k="w">−0,5</button><output id="seW">${num(isAsst(X)?Math.abs(ed.w):ed.w)}</output><button data-d="0.5" data-k="w">+0,5</button><button data-d="1" data-k="w">+1</button></div></div>`:''}
<div id="seInv"></div>${isAsst(X)&&E.kind==='reps'?'<div class="tip" id="seAsst" style="margin:0 0 10px">Здесь вес тренажёра, который помогает тебе подняться. Чем он меньше, тем тяжелее: убавляй, когда подходы идут чисто. 0 — без помощи.</div>':''}
 ${S.settings.rate?rateHtml('seRate',ed.rpe,'Насколько тяжело'):''}
 ${E.kind==='reps'&&!s.done&&!s.dur/* подход только что сделан по таймеру: кнопка камеры под пальцем при двойном нажатии запускала подход заново */?'<button class="btn out" id="seCam">📷 Сделать подход с камерой</button>':''}
 ${isT?'<button class="btn out" id="seTimer">▶ Запустить таймер</button>':''}
 <button class="btn" id="seOk" style="margin-top:10px">Подход сделан</button>
 <div class="grid2" style="margin-top:10px">${s.done?'<button class="btn sec" id="seUndo">Не сделан</button>':'<button class="btn sec" id="seDel">Удалить подход</button>'}<button class="btn sec" data-close>Отмена</button></div>`,el=>{
 /* шаг кнопок: повторы и секунды по 1; если кнопку держать, число бежит само, секунды через 1,5 с идут по 5 */
 const stp=(b,m)=>{const d=+b.dataset.d;
  if(b.dataset.k==='reps'){const o=el.querySelector('#seReps');if(o.querySelector('input'))return;let v=ed.reps+d*m;if(m>1)v=d>0?Math.floor(v/m)*m:Math.ceil(v/m)*m;ed.reps=Math.min(isT?3600:200,Math.max(0,v));o.textContent=ed.reps}
  else if(isAsst(X)){/* кнопки меняют величину помощи: «+1» = помощь больше = легче */ed.w=-Math.min(300,Math.max(0,+(-ed.w+d).toFixed(2)))||0;el.querySelector('#seW').textContent=num(-ed.w||0)}
  else{ed.w=Math.min(500,Math.max(0,+(ed.w+d).toFixed(2)));el.querySelector('#seW').textContent=num(ed.w);seInvHint(X)}};
 let hT=0,hI=0,hHeld=0;const hStop=()=>{clearTimeout(hT);clearInterval(hI);hT=hI=0};
 el.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-k]');if(!b)return;hStop();hHeld=0;const t0=Date.now();
  hT=setTimeout(()=>{hHeld=1;hI=setInterval(()=>{if(!b.isConnected){hStop();return}stp(b,isT&&b.dataset.k==='reps'&&Date.now()-t0>1900?5:1)},90)},400)});
 ['pointerup','pointercancel','pointerleave'].forEach(n=>el.addEventListener(n,hStop,true));
 el.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;if(hHeld){hHeld=0;return}stp(b,1)});seInvHint(X);
 el.querySelector('#seOk').onclick=()=>doneSet(false);rateBind(el,'seRate',v=>ed.rpe=v);if(el.querySelector('#seCam'))el.querySelector('#seCam').onclick=()=>{closeSheet();camSetStart(i,j,true)};
 if(el.querySelector('#seTimer'))el.querySelector('#seTimer').onclick=()=>{closeSheet();const me=ed;/* пока таймер идёт, можно открыть другой подход: секунды пишем в тот, с которого запускали */runTimer(me.reps,X.n,sec=>{const a=S.active,i2=a?a.ex.indexOf(E):-1,j2=i2<0?-1:E.sets.indexOf(s);if(j2<0){toast('Этого подхода в тренировке уже нет');return}ed=Object.assign({},me,{i:i2,j:j2,reps:sec>0?sec:me.reps});doneSet(false)})};
 if(el.querySelector('#seUndo'))el.querySelector('#seUndo').onclick=()=>{s.done=false;save();closeSheet();renderWo()};
 if(el.querySelector('#seDel'))el.querySelector('#seDel').onclick=async()=>{/* подход уже сделан по таймеру: случайное нажатие не должно стирать его */if(s.dur&&!(await ask('Удалить подход '+(j+1)+'?','Удалить','Отмена',true)))return;if(E.sets.length>1)E.sets.splice(j,1);else if(S.active.ex.length>1){if(!(await ask('Это последний подход. Убрать упражнение «'+esc(EX(E.id).n)+'» из тренировки?','Убрать упражнение')))return;S.active.ex.splice(i,1);woShift(i,-1);S.active.cur=null}else{toast('В тренировке должно остаться хотя бы одно упражнение');return}save();closeSheet();renderWo()}})}
/* вес, который не собрать из инвентаря: подсказка с ближайшими весами (нажатием подставляются) */
function seInvHint(X){const b=document.querySelector('#sheetIn #seInv');if(!b||!ed)return;const o=typeof invOptions==='function'?(invOptions(X)||[]).filter(v=>v>0):[];if(!o.length||!ed.w||o.some(v=>Math.abs(v-ed.w)<.01)){b.innerHTML='';return}const lo=o.filter(v=>v<ed.w).pop(),hi=o.find(v=>v>ed.w);
 b.innerHTML=`<div class="tip" style="margin:0 0 10px">${num(ed.w)} кг из твоего инвентаря не собрать. Ближайшие: ${[lo,hi].filter(v=>v!=null).map(v=>`<button class="chip" data-sew="${v}" style="margin-left:6px">${num(v)} кг</button>`).join('')}</div>`;b.querySelectorAll('[data-sew]').forEach(c=>c.onclick=ev=>{ev.stopPropagation();ed.w=+c.dataset.sew;document.querySelector('#sheetIn #seW').textContent=num(ed.w);seInvHint(X)})}
document.addEventListener('click',e=>{const o=e.target.closest('#seW');if(!o||o.querySelector('input')||typeof ed==='undefined'||!ed)return;o.innerHTML=`<input id="seWIn" inputmode="decimal" data-ng-off value="${num(Math.abs(ed.w))}" style="width:74px;text-align:center;font:inherit;padding:4px;margin:0">`;const i=o.firstChild;i.focus();i.select();
 i.onblur=()=>{const v=parseFloat(String(i.value).replace(',','.'));const as=(()=>{try{return isAsst(EX(S.active.ex[ed.i].id))}catch(x){return false}})();if(i.value!==''&&v>=0&&v<=500)ed.w=as?-Math.round(v*100)/100||0:Math.round(v*100)/100;else if(i.value!=='')toast('Вес: от 0 до 500 кг');o.textContent=num(Math.abs(ed.w));try{seInvHint(EX(S.active.ex[ed.i].id))}catch(x){}};i.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();i.blur()}}});
/* простой: перерыв дольше 20 минут между отметками в длительность и расход не идёт. Время до первой отметки (a.t1) идёт целиком, пока не дольше двух часов:
   телефон лежал в шкафчике, а подходы отметили в конце. Дольше двух часов: начал и забыл */
const WO_LEAD=2*36e5;
function woMark(){const a=S.active;if(!a)return;const n=Date.now(),l=a.last||a.start;if(!a.last)a.t1=n;if(n-l>(a.last?20*60000:WO_LEAD))a.idle=(a.idle||0)+(n-l);a.last=n}
function woIdle(a){const n=Date.now(),d=a.idle||0;if(bike.run)return d;if(!a.last)return d+Math.max(0,n-a.start-WO_LEAD);return d+(n-a.last>20*60000?n-a.last:0)}
function doneSet(){woMark();if(!(ed.reps>0)){toast('Поставь число больше нуля: подход с нулём не засчитывается');return}const E=S.active.ex[ed.i];const s=E.sets[ed.j];const was=s.done,g0=s.reps,w0=s.w||0;s.reps=ed.reps;s.w=ed.w;if(ed.rpe)s.rpe=ed.rpe;s.done=true;
 E.sets.forEach((x,k)=>{/* вес, вписанный в подход руками (x.wm), не затираем */if(k>ed.j&&!x.done&&!x.wm)x.w=ed.w});if(!was&&typeof coAdjust==='function')coAdjust(E,ed.j,g0,w0);save();closeSheet();renderWo();
 const exDone=!was&&S.settings.rate&&E.sets.every(x=>x.done);
 /* «Дальше» в голосе, уведомлении и на экране одно и то же: выбранное в ленте упражнение, а в суперсете и круговой следующее по кругу */{const a=S.active;if(a.cur===ed.i&&(E.ss||a.circ))a.cur=null}
 if(!was){const nx=typeof curSet==='function'?curSet():nextSet();if(nx){const n=S.active.ex[nx[0]];{const c=cheerFor(ed.i,ed.j);if(E.rest>0){startRest(E.rest,`Дальше: ${EX(n.id).n}, подход ${nx[1]+1}`);$('rCheer').innerHTML=`<span>${c[0]}</span> ${esc(c[1])}`;if(c[0]==='🏆'){beep(2,1175,.12);buzz([120,60,120])}}else toast(c[0]+' '+c[1])}if(E.rest>0){say(`Отдых ${E.rest} секунд. Дальше ${EX(n.id).n}`)}}else{beep(3,988);buzz([200,100,200]);say('Все подходы сделаны. Отличная работа!');toast('Все подходы сделаны! Нажми «Закончить»')}}
 if(exDone)setTimeout(()=>rateExSheet(ed.i),350)}
/* длительность тренировки a, секунды. fin: заканчивают сейчас; иначе (закрываем забытую) считаем до последней отметки.
   q: по отметкам не понять, сколько человек занимался. Два случая: почти всё время вычтено как простой, а подходов отмечено больше, чем помещается в остаток;
   либо первая отметка была очень поздно, а дальше подходы шли в обычном темпе (занимался до неё или отложил начало) */
function woDur(a,fin){const dn=a.ex.filter(e=>e.sets.some(s=>s.done)),onlyC=dn.length&&dn.every(e=>e.kind==='cardio'&&e.sec>0);
 /* только кардио: время и пульс считаем по самому таймеру, а не от кнопки «Начать тренировку» */
 if(onlyC)return{sec:dn.reduce((q,e)=>q+e.sec,0),from:Math.min(...dn.map(e=>e.t0||a.start))};
 const l=a.last,n=Date.now(),span=(l||n)-a.start,idle=a.idle||0,lead=a.t1?a.t1-a.start:0,cnt=a.ex.reduce((q,e)=>q+(e.kind==='cardio'?0:e.sets.filter(s=>s.done).length),0);
 let ms=l&&!fin?span-idle:n-a.start-woIdle(a),q=0;const est=woxEst(dn.map(e=>({ex:e.id,reps:e.sets[0].reps,sets:e.sets.filter(s=>s.done).length,rest:e.rest})))*6e4;
 if(lead>45*6e4&&lead<=WO_LEAD&&cnt>1&&l-a.t1>=(cnt-1)*45e3){ms=Math.max(ms-lead,est);q=1}else if(idle>span/2&&ms<est){ms=est;q=1}
 return{sec:Math.max(60,Math.round(ms/1000)),from:a.start,q,span,gap:Math.max(idle,lead>45*6e4?lead:0)}}
const durTxt=m=>m>=60?Math.floor(m/60)+' ч'+(m%60?' '+m%60+' мин':''):m+' мин';
/* вопрос о длительности, когда по отметкам её не понять. Закрыли окно: тренировка продолжается */
function askDur(D){return new Promise(res=>{const m=Math.round(D.sec/60),all=Math.round(D.span/6e4);
 sheet(`<h2>Сколько длилась тренировка?</h2><div class="mut sm">От начала до последней отметки прошло ${durTxt(all)}, из них ${durTxt(Math.round(D.gap/6e4))} без отметок. Поправь, если не так.</div>
 <div class="row" style="gap:10px;margin-top:12px"><input id="fdMin" type="number" inputmode="numeric" data-ng-off value="${m}" style="width:110px;margin:0"><span class="mut">мин</span>${all<=300&&all!==m?`<button class="chip" id="fdAll">Всё время, ${all} мин</button>`:''}</div>
 <button class="btn" id="fdOk" style="margin-top:14px">Закончить</button><button class="btn sec" data-close style="margin-top:10px">Продолжить тренировку</button>`,el=>{const i=el.querySelector('#fdMin'),b=el.querySelector('#fdAll');if(b)b.onclick=()=>{i.value=all};
  el.querySelector('#fdOk').onclick=()=>{const v=Math.round(+i.value);if(!(v>=1&&v<=600)){toast('Длительность: от 1 до 600 минут');return}ASK_R=null;closeSheet();res(v)}});ASK_R=()=>res(0)})}
/* запись истории из тренировки a: общая для «Закончить» и для прежней тренировки, вместо которой начали новую. end: когда закончилась */
function woRec(a,D,end){const rec={...(typeof hrSummary==='function'?hrSummary(D.from,end):{}),date:a.date,ts:end||Date.now(),cx:a.cx,title:a.title,short:a.short?1:undefined,pg:a.pg?{w:a.pg.w,k:a.pg.k}:undefined,dur:D.sec,kcal:undefined,ex:a.ex.map(e=>({id:e.id,kind:e.kind,/* 6.31: в неделю программы (e.pb: числа комплекса) цель и «всё чисто» считаются по комплексу, а не по числам недели */target:e.pb?e.pb.r:e.target,pg:e.pb?{k:e.pb.k,s:e.pb.s,r:e.pb.r,w:e.pb.w,n:e.pb.n}:undefined,km:e.km,full:e.pb?pgFull(e):!e.low&&!e.cut&&e.sets.every(s=>s.done&&s.reps>=e.target),low:e.low?1:undefined,cut:e.cut||undefined,back:e.back||undefined,soft:a.light||e.back||e.pb&&e.pb.k==='i'?1:undefined,rate:exRate({rate:e.rate,sets:e.sets.filter(s=>s.done)})||undefined,rp:e.kind!=='cardio'&&e.rest>0&&e.sets.some(s=>s.rs>=0)?e.rest:undefined,sets:e.sets.filter(s=>s.done).map(s=>({reps:s.reps,w:s.w,rpe:s.rpe,rs:s.rs>=0?s.rs:undefined,l:s.l>=0&&s.r>=0?s.l:undefined,r:s.l>=0&&s.r>=0?s.r:undefined}))})).filter(e=>e.sets.length)};
 {const all=a.ex.reduce((q,e)=>q+e.sets.length,0),dnN=a.ex.reduce((q,e)=>q+e.sets.filter(s=>s.done).length,0);if(all>=4&&dnN<all/2)rec.part=1}
 rec.kcal=kcalEst(rec)||undefined;return rec}
/* сделал все подходы с весом больше плана: план комплекса догоняет сделанное */
function woCxUp(rec){const c=S.cx.find(x=>x.id===rec.cx);if(!c)return;let ch=0;c.items.forEach(i=>{const e=rec.ex.find(x=>x.id===i.ex);if(!e||!e.full||kindOf(EX(i.ex))!=='reps'||!(i.w>0||i.w<0))return;const mw=Math.min(...e.sets.map(s=>s.w||0));if(mw>i.w){i.w=mw;ch=1}});if(ch)save()}
/* закрыть тренировку без записи в историю */
function woDrop(){S.active=null;save();bkReset();stopRest();closeWorkout();wake(false);if(typeof dpSweep==='function')dpSweep();render()}
async function woCancel(){const a=S.active;if(!a)return;const dn=a.ex.reduce((q,e)=>q+e.sets.filter(s=>s.done).length,0),bk=woBkSec(a)>=60;
 if(await ask('Отменить тренировку «'+esc(a.title)+'»?'+(dn||bk?'<br><span class="mut sm" style="font-weight:400">'+[dn?'Сделанные подходы ('+dn+')':'',bk?'минуты кардио':''].filter(Boolean).join(' и ')+' в историю не попадут. Чтобы их сохранить, нажми «Закончить досрочно».</span>':''),'Отменить тренировку','Продолжить')&&S.active===a)woDrop()}
/* из списка убрали (d=-1) или вставили (d=1) упражнение at: сдвигаются все, кто помнит его номер */
function woShift(at,d){const a=S.active,f=i=>i>=at?i+d:i;if(bike.run||bike.paused>0){if(d<0&&bike.item===at)bkReset();else bike.item=f(bike.item)}if(a.rs){if(d<0&&a.rs.i===at)delete a.rs;else a.rs.i=f(a.rs.i)}}
async function finishWorkout(){const a=S.active;if(!a)return;/* идёт или стоит на паузе таймер кардио: его минуты считаем сделанными, пишем после подтверждения */const bk=woBkSec(a)>=60;const prs=[];a.ex.forEach(e=>{const P=exPrev(e.id),d=e.sets.filter(s=>s.done);if(!P.any||!d.length)return;const w=Math.max(...d.map(s=>s.w||0)),r=Math.max(...d.map(s=>s.reps||0));if(w>P.w)prs.push({n:EX(e.id).n,t:isAsst(EX(e.id))?(w<0?'помощь всего '+num(-w)+' кг':'без помощи'):num(w)+' кг'});else if(!w&&r>P.r&&e.kind!=='cardio')prs.push({n:EX(e.id).n,t:r+(e.kind==='time'?' с':' повт.')})});
 if(!bk&&!a.ex.some(e=>e.sets.some(s=>s.done))){if(!a.ex.length||await ask('Ни одного подхода не отмечено. Отменить тренировку?','Отменить тренировку','Продолжить'))woDrop();return}
 {const all=a.ex.reduce((q,e)=>q+e.sets.length,0),dnN=a.ex.reduce((q,e)=>q+e.sets.filter(s=>s.done).length,0)+(bk?1:0);if(dnN<all&&!window.T_NOASK&&!(await ask(`Сделано ${dnN} из ${all} подходов${bk?', минуты кардио запишутся':''}. Закончить тренировку?`,'Закончить','Продолжить')))return}
 if(S.active!==a)return;woBkEnd(a,1);const woFull=a.ex.every(e=>e.sets.every(s=>s.done));
 const D=woDur(a,true);if(D.q&&!window.T_NOASK){const m=await askDur(D);if(!m)return;D.sec=m*60}
 const rec=woRec(a,D);S.hist.push(rec);S.active=null;save();bkReset();stopRest();closeWorkout();wake(false);
 const c=S.cx.find(x=>x.id===rec.cx);
 woCxUp(rec);const ups=c&&woFull&&!rec.short?c.items.map(i=>({i,sg:suggestion(i)})).filter(x=>x.sg&&x.sg.up):[];
 if(ups.length&&await ask('Отличная тренировка! 💪<br><span class="mut sm" style="font-weight:400">Всё сделано чисто, можно прибавить:<br>'+ups.map(x=>`${esc(EX(x.i.ex).n)}: `+(x.sg.nw===x.i.w?`${x.i.reps} → ${x.sg.nr} повт. (${kg(x.i.w)})`:`${kg(x.i.w)} → ${kg(x.sg.nw)}`+(x.sg.nr?`, повторов ${x.sg.nr}`:''))).join('<br>')+'</span>','Прибавить в комплексе','Пока оставить')){ups.forEach(x=>{x.i.w=x.sg.nw;if(x.sg.nr)x.i.reps=x.sg.nr});save();render();toast('Комплекс обновлён')}
 if(typeof hrKeep==='function'){HR.log=HR.log.slice(-50);hrKeep()}setTimeout(()=>woFinal(rec,prs),350)}


/* подбадривание и итоговый экран */
const CHEER=['Отлично!','Так держать!','Красавчик!','Чистая работа!','Мощно!','Есть!','Хороший подход!','Идёшь по плану!'];
function exPrev(id){/* гравитрон: рекорд — наименьшая помощь, поэтому отсчёт не от нуля */let w=isAsst(EX(id))?-1e9:0,r=0,vol=0;S.hist.forEach(h=>h.ex.forEach(e=>{if(e.id!==id)return;e.sets.forEach(s=>{w=Math.max(w,s.w||0);r=Math.max(r,s.reps||0);vol=Math.max(vol,(s.w||0)*(s.reps||0))})}));return{w,r,vol,any:r>0&&EX(id).t!=="stretch"}}
function cheerFor(i,j){const a=S.active,e=a.ex[i],s=e.sets[j],P=exPrev(e.id);const done=a.ex.reduce((q,x)=>q+x.sets.filter(y=>y.done).length,0),all=a.ex.reduce((q,x)=>q+x.sets.length,0);
 if(P.any&&isAsst(EX(e.id))){if((s.w||0)>P.w)return['🏆',s.w<0?'Рекорд: помощь всего '+num(-s.w)+' кг!':'Рекорд: без помощи тренажёра!']}else
 if(P.any&&s.w>P.w)return['🏆','Рекорд веса: '+num(s.w)+' кг!'];if(P.any&&e.kind!=='time'&&(s.w||0)>=P.w&&(s.w||0)*s.reps>P.vol&&P.vol>0)return['🏆','Лучший подход за всё время!'];
 if(done===all)return['🎉','Все подходы сделаны!'];if(e.sets.every(x=>x.done))return['✅','Упражнение закрыто. '+(all-done)+' подх. до конца'];
 if(done===Math.ceil(all/2))return['🔥','Половина позади!'];if(all-done===1)return['💪','Остался один подход!'];
 return['👍',CHEER[(done+i)%CHEER.length]+' '+done+' из '+all]}
/* повторы в окне подхода: нажатие на число открывает клавиатуру, кнопки − и + остаются */
document.addEventListener('click',e=>{const o=e.target.closest('#seReps');if(!o||o.querySelector('input')||typeof ed==='undefined'||!ed)return;const isT=/Секунды/.test(o.closest('.row').textContent),mx=isT?3600:200;
 o.innerHTML=`<input id="seRepsIn" type="number" inputmode="numeric" data-ng-off value="${ed.reps}" style="width:74px;text-align:center;font:inherit;padding:4px;margin:0">`;const i=o.firstChild;i.focus();i.select();
 const done=()=>{const v=Math.round(+i.value);if(i.value!==''&&v>=0&&v<=mx)ed.reps=v;else if(i.value!=='')toast((isFinite(v)&&v>mx?'Слишком много. ':'')+'Можно от 0 до '+mx+', оставил '+ed.reps);o.textContent=ed.reps};i.onblur=done;i.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();i.blur()}}});
function recVol(h){let v=0,n=0,r=0;h.ex.forEach(e=>e.sets.forEach(s=>{n++;r+=e.kind==='time'||e.kind==='cardio'?0:(typeof sdHas==='function'&&sdHas(s)&&perSide(EX(e.id))?s.l+s.r:(s.reps||0));v+=(s.w||0)*repsMul(s,e.id)}));return{v:Math.round(v),n,r}}
/* просмотр пройденной тренировки: те же итоги без поздравлений + что сделано по упражнениям */
function histView(idx){const h=S.hist[idx];if(h)woFinal(h,[],true)}
function histSets(rec){return`<div class="card" style="text-align:left" id="hvEx"><h3>Что сделано</h3>${rec.ex.map(e=>{const E=EX(e.id),dn=e.sets.filter(s=>s.done!==false);return`<div class="row" style="margin-top:8px;align-items:flex-start"><span class="sp">${esc(E.n)}</span><b style="text-align:right;max-width:55%">${e.kind==='cardio'?(e.sets[0].reps||0)+' мин'+(e.km?' · '+num(e.km)+' км':''):dn.length?dn.map(s=>(typeof sdRep==='function'?sdRep(s):s.reps||0)+(e.kind==='time'?' с':'')+(s.w?'×'+wn(s.w):'')).join(', '):'—'}</b></div>`}).join('')}</div>`}
/* дни недели и пустые дни: плашка «сделано» открывает итоги */
function ddTip(dd,t){const i=S.hist.indexOf(dd[dd.length-1]);return`<button class="tip up" data-hv="${i}" style="display:flex;width:100%;border:0;text-align:left;font:inherit;cursor:pointer"><span class="sp">${t}</span><b>Итоги ›</b></button>`}
/* план несделанной тренировки */
function cxView(id){const c=S.cx.find(x=>x.id===id);if(!c)return;const V=typeof pgFor==='function'?pgFor(c):null,IT=V?V.items:c.items;sheet(`<h2>${esc(c.name)}</h2><div class="mut sm">План: ${c.items.length} упр.${V?` · неделя ${V.w}, «${PG_ST[V.k][0]}»`:''}</div><div id="cvList">${IT.map((i,k)=>{const E=EX(i.ex);return`<div class="exr" data-ex="${E.id}"><div class="th">${thumb(E)}</div><div class="sp"><h3>${esc(E.n)}</h3><div class="mut sm">${itemLine(i)}${kindOf(E)==='cardio'?'':' · отдых '+i.rest+' с'}</div>${V?pgWas(c.items[k],i):''}</div><span class="mut">›</span></div>`}).join('')||'<div class="mut">В комплексе пока нет упражнений.</div>'}</div><div class="grid2" style="margin-top:14px"><button class="btn sec" id="cvEdit">Изменить</button>${S.active?'<button class="btn" data-close>Закрыть</button>':'<button class="btn" id="cvGo">▶ Начать</button>'}</div>`,el=>{el.querySelector('#cvEdit').onclick=()=>{closeSheet();setTimeout(()=>editCx(c.id),150)};el.querySelectorAll('[data-ex]').forEach(r=>r.addEventListener('click',()=>{closeSheet();window.CV_RET=c.id}));const g=el.querySelector('#cvGo');if(g)g.onclick=()=>{closeSheet();const b=document.querySelector('#nextBox [data-act=start]');if(b)b.click()}})}
document.addEventListener('click',e=>{const v=e.target.closest('[data-hv]');if(v){histView(+v.dataset.hv);return}const c=e.target.closest('[data-cv]');if(c&&!e.target.closest('button,[data-ex]'))cxView(c.dataset.cv)});
function woFinal(rec,prs,view){const V=recVol(rec),min=durMin(rec.dur);const prev=/* «Мало времени»: сжатую тренировку с полной по объёму не сравниваем */rec.short?null:S.hist.filter(h=>h!==rec&&h.cx&&h.cx===rec.cx&&!h.short).slice(-1)[0];const pgK=h=>h.pg&&h.pg.k!=='b'?h.pg.k:'';/* 6.31: разные недели программы не сравниваем: лишний подход и лёгкая неделя не успех и не спад */const pv=prev&&pgK(prev)===pgK(rec)?recVol(prev).v:0;
 /* то же число, что на «Сводке» и «Тренировках»: дни этой недели с засчитанной тренировкой */const wk=view?0:streaks().thisWeek,wkG=S.profile.freq||3;const T=['Отличная работа!','Тренировка в копилке!','Готово, это победа!','Ещё один шаг к цели!'][S.hist.length%4];
 const cmp=pv&&V.v?(V.v>pv?`<div class="tip" style="margin-top:10px">📈 Поднято на ${Math.round((V.v/pv-1)*100)}% больше, чем в прошлый раз на этой тренировке.</div>`:V.v===pv?'<div class="tip" style="margin-top:10px">Тот же объём, что в прошлый раз. Стабильность тоже результат.</div>':''):'';
 sheet(`<div class="wfin">${view?`<h2 style="margin:0 0 2px">${esc(rec.title||'Тренировка')}</h2><div class="mut sm">Итоги · ${dshort(rec.date)}</div>`:`<div class="wfc" aria-hidden="true">${'🎉✨💪🔥⭐🎊'.split(/(?:)/u).map((c,i)=>`<i style="left:${8+i*16}%;animation-delay:${i*.12}s">${c}</i>`).join('')}</div>
 <div style="font-size:54px;line-height:1">🏅</div><h2 style="margin:6px 0 2px">${T}</h2><div class="mut sm">${esc(rec.title||'Тренировка')}${wk?` · ${wk} из ${wkG} на этой неделе`:''}</div>`}
 <div class="wotr" style="margin-top:12px"><div class="wot" style="--c:#3a9be8"><span class="mut xs">⏱ время</span><b>${min} мин</b></div><div class="wot" style="--c:#f5683c"><span class="mut xs">🔥 расход</span><b>${histKcal(rec)||'—'}${histKcal(rec)?' ккал':''}</b></div>${rec.ex.every(e=>e.kind==='cardio')?(rec.km||rec.ex.some(e=>e.km)?`<div class="wot" style="--c:#5b6cf0"><span class="mut xs">📍 дистанция</span><b>${num(rec.ex.reduce((q,e)=>q+(e.km||0),0)||rec.km)} км</b></div>`:''):`<div class="wot" style="--c:#5b6cf0"><span class="mut xs">подходов</span><b>${V.n}</b></div>`}</div>
 ${woCounts(rec)?'':`<div class="tip" id="wfNo" style="margin-top:10px">${rec.log?'Запись без тренировки: в цель недели не идёт.':woFrag(rec)?'Короче 3 минут: в цель недели не идёт.':rec.part?'Сделано меньше половины подходов: в цель недели не идёт.':'Кардио вне плана: в цель недели не идёт.'}</div>`}
 ${V.v?`<div class="wotr"><div class="wot" style="--c:#8b6cf0"><span class="mut xs">🏋 поднято всего</span><b>${V.v>=1000?(V.v/1000).toFixed(1).replace('.',',')+' т':V.v+' кг'}</b></div><div class="wot" style="--c:#35c26b"><span class="mut xs">повторов</span><b>${V.r}</b></div></div>`:''}
 ${prs.length?`<div class="card" style="text-align:left;background:${mixA('#f59e0b',14)}"><h3>🏆 Рекорды</h3>${prs.map(p=>`<div class="row" style="margin-top:6px"><span class="sp">${esc(p.n)}</span><b>${p.t}</b></div>`).join('')}</div>`:''}
 ${typeof hrBlock==='function'?(hrBlock(rec)||'<div class="tip" style="margin-top:10px">❤ Пульс не записан. Подключи устройство с пульсом кнопкой ❤ в начале тренировки, и здесь будут средний, минимум, максимум и зоны.</div>'):''}${cmp}
 ${rec.note?`<div class="tip" id="hvNote" data-own style="margin-top:10px;text-align:left;white-space:pre-wrap">📝 ${esc(rec.note)}</div>`:''}${view?histSets(rec):''}<div class="grid2" style="margin-top:14px"><button class="btn sec" id="wfEdit">Изменить итоги</button><button class="btn" data-close>${view?'Закрыть':'Готово'}</button></div></div>`,el=>{el.querySelector('#wfEdit').onclick=()=>{closeSheet();const hi=S.hist.indexOf(rec);if(hi>=0)setTimeout(()=>editHist(hi,!view),150)}})}
/* таймер отдыха и таймер подхода на время */
let rest={end:0,total:0,t:null,cb:null};
function restNextCard(){const nx=S.active&&(typeof curSet==='function'?curSet():nextSet());if(nx){const e=S.active.ex[nx[0]],s=e.sets[nx[1]];return`<div class="rnx">Дальше: <b>${esc(EX(e.id).n)}</b><br>${e.kind==='cardio'?e.target+' мин':`подход ${nx[1]+1} из ${e.sets.length} · ${s.reps}${e.kind==='time'?' с':' повт.'}${wx(s.w)}`}</div>`}return'';if(!nx)return'';const [i,j]=nx,e=S.active.ex[i],E=EX(e.id),s=e.sets[j];const an=EX_ANI.has(E.id)?`<img class="exani" src="img/an/${E.id}.webp" alt="">`:EX_ART.has(E.id)?artAnim(E):`<div class="woth">${thumb(E)}</div>`;
 const tg=e.kind==='cardio'?`<b>${e.target}</b> мин`:e.kind==='time'?`<b>${s.reps}</b> с`:`<b>${s.reps}</b> повт.${s.w<0?` · помощь <b>${num(-s.w)}</b> кг`:s.w?` × <b>${num(s.w)}</b> кг`:''}`;
 return`<div class="rnx"><div class="row"><span class="pill acc">Дальше</span><span class="mut sm sp" style="text-align:right">упражнение ${i+1} из ${S.active.ex.length}${e.kind==='cardio'?'':` · подход ${j+1} из ${e.sets.length}`}</span></div><div class="woan" data-ex="${E.id}">${an}</div><h2 style="margin:8px 0 2px">${esc(E.n)}</h2><div class="wotg">${tg}</div></div>`}
function startRest(sec,next){runTimer(sec,'Отдых',null,next);/* отдых переживает перезагрузку страницы */if(S.active){S.active.rest={end:rest.end,total:sec,next:next||''};save()}$('rNextBox').innerHTML=restNextCard();if($('rNextBox').innerHTML)$('rNext').textContent=''}
function runTimer(sec,title,cb,next){rest.t0=Date.now();rest.total=sec;rest.end=Date.now()+sec*1000;rest.warned=false;rest.cnt=0;rest.over=false;rest.cb=cb;$('rNextBox').innerHTML='';$('rCheer').innerHTML='';if(typeof hrPaint==='function')setTimeout(hrPaint,0);$('rLeft').style.color='';$('rTitle').textContent=title;$('rNext').textContent=next||'';$('rSkip').textContent=cb?'Готово':'⏭ Пропустить';try{$('wo').scrollTop=0}catch(e){}
 $('rArc').style.stroke=cb?'#7cc4ff':'#c8f04a';$('rest').classList.remove('min');$('rest').classList.add('on');clearInterval(rest.t);rest.t=setInterval(tickRest,250);tickRest();rest.nText=cb?title:next;if(!cb)restNotify(sec,next);else{restNotify.title='Время вышло';restNotify(sec,title)}if(cb){beep(1,660,.1);say('Поехали')}}
/* экран тренировки сейчас перед глазами: приложение открыто и тренировка не закрыта другой вкладкой */
function restSeen(){return!document.hidden&&(!S.active||$('wo').classList.contains('on'))}
function tickRest(){const left=(rest.end-Date.now())/1000;if(typeof restTile==='function')restTile();/* отдых светлеет к концу: и фон, и само окно, иначе окно закрывает анимацию и перемены не видно (Rufat 23.12) */{const p=Math.max(0,Math.min(1,left/(rest.total||1))),R=$('rest');R.style.setProperty('--rd',(.5*p).toFixed(2));R.style.setProperty('--rb',(left<=0?.92:.45+.47*p).toFixed(2))}$('rLeft').textContent=fmt(Math.ceil(left));$('rArc').style.strokeDashoffset=615.8*(1-Math.max(0,left)/rest.total);
 {const c=Math.ceil(left);if(left>0&&c<=5&&c!==rest.cnt&&rest.total>=8){rest.cnt=c;beep(1,c===1?784:660,.1)}}
 /* время вышло: только сигнал. Ничего не закрывается и не начинается само, таймер считает сверх плана до нажатия кнопки */
 if(left<=0){if(!rest.over){rest.over=true;/* уведомление отменяем, только если человек сейчас смотрит на тренировку: на другой вкладке и в другом приложении оно должно прийти (Rufat 23.12) */if(restSeen())restNotify(0);else if(!document.hidden)toast(rest.cb?'⏱ Время вышло':'⏱ Отдых закончен, пора дальше');beep(3,988);buzz([300,120,300]);$('rLeft').style.color='#ff6b6b';if(rest.cb){say('Время вышло');$('rTitle').textContent='Время вышло, нажми «Готово»'}else{say('Отдых закончен');$('rTitle').textContent='Пора дальше';$('rSkip').textContent='Дальше ▶'}}
  $('rLeft').textContent='+'+fmt(Math.floor(-left));$('rArc').style.strokeDashoffset=0}}
/* вернуть отдых, который идёт в фоне (после «Назад», сворачивания или перезагрузки) */
function restoreRest(){try{const r=S.active&&S.active.rest;if(!r||!r.end||$('rest').classList.contains('on'))return;const tot=r.total,end=r.end;startRest(Math.max(1,Math.round((end-Date.now())/1000)),r.next);rest.total=tot||rest.total;rest.end=end;S.active.rest.end=end;S.active.rest.total=rest.total;save();if(end<=Date.now())restNotify(0);tickRest()}catch(e){}}
function stopRest(){if(S.active&&S.active.rest){delete S.active.rest;save()}restNotify(0);clearInterval(rest.t);$('rest').classList.remove('on','min');if(typeof restTile==='function')restTile()}
$('rSkip').onclick=()=>{const cb=rest.cb;const el=rest.t0?Math.round((Date.now()-rest.t0)/1000):Math.round(rest.total-(rest.end-Date.now())/1000);stopRest();if(cb)cb(el)};
/* «+15» и «−15»: вместе с таймером переносится и уведомление о конце отдыха, иначе оно приходит по старому времени (Rufat 23.12) */
function restShift(d){if(d>0){/* отдых уже вышел: добавка считается от текущего момента */rest.end=Math.max(rest.end,Date.now())+d*1000;rest.total+=d}else rest.end=Math.max(Date.now(),rest.end+d*1000);
 if(S.active&&S.active.rest){S.active.rest.end=rest.end;S.active.rest.total=rest.total;save()}const left=Math.round((rest.end-Date.now())/1000);
 if(left>0){if(rest.over){rest.over=false;$('rLeft').style.color='';$('rTitle').textContent=rest.cb?rest.nText||'':'Отдых';if(!rest.cb)$('rSkip').textContent='⏭ Пропустить'}rest.cnt=0;if(rest.cb)restNotify.title='Время вышло';restNotify(left,rest.nText)}
 tickRest()}
$('rPlus').onclick=()=>restShift(15);
$('rMinus').onclick=()=>restShift(-15);

/* велотренажёр */
/* бережный режим нагрузки: возраст от 60 либо отмечены давление или сердце */
function careful(){try{return(S.profile.age||0)>=60||(S.med.limits||[]).some(k=>k==='bp'||k==='heart')}catch(e){return false}}
const bike={mode:'int',run:false,start:0,paused:0,phases:[],t:null,idx:-1,item:null,min:35};
/* разминка и заминка в кардио: минуты на каждую, 0 = без них (S.settings.bikeWarm=false) */
function bkWarmMin(){return S.settings.bikeWarm===false?0:(+S.settings.bikeWarmMin||5)}
function bkWarmSet(m){m=+m||0;S.settings.bikeWarm=m>0;if(m>0)S.settings.bikeWarmMin=m;save()}
function bkFastHint(){try{return S.active&&S.active.ex[bike.item]&&S.active.ex[bike.item].id!=='bike'?'ускорь шаг':'выше сопротивление или каденс'}catch(e){return'быстрее'}}
function bikePhases(mode,min){const wm=bkWarmMin(),W=wm>0,ws=wm*60;
 /* сумма этапов всегда равна заданным минутам: остаток уходит в последний спокойный отрезок; на короткой тренировке разминка и заминка не ставятся */
 min=Math.max(1,min);const evn=m=>({n:'Ровный темп',s:m*60,c:'#c8f04a',h:'чуть запыхался, но можешь говорить'});
 const ints=m=>{const r=Math.floor(m/3),q=[];if(r<1)return[evn(m)];for(let i=0;i<r;i++){q.push({n:`Быстро ${i+1}/${r}`,s:60,c:'#ef4444',h:bkFastHint()});q.push({n:'Спокойно',s:120,c:'#c8f04a',h:'восстанови дыхание'})}q[q.length-1].s+=Math.round((m-3*r)*60);return q};
 const main=min-2*wm;if(!W||main<3)return mode==='even'?[evn(min)]:ints(min);
 return[{n:'Разминка',s:ws,c:'#7cc4ff',h:'лёгкий темп'}].concat(mode==='even'?[evn(main)]:ints(main),[{n:'Заминка',s:ws,c:'#7cc4ff',h:'медленно'}])}
/* приложение свернули или погасили экран: таймеры страницы могут встать, поэтому о смене этапов и конце плана скажут уведомления 910–949. Вернулись, пауза, конец: снимаем */
function bkNotes(on){try{const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;if(!N)return;if(bkNotes.on){bkNotes.on=false;N.cancel({notifications:[...Array(40)].map((_,i)=>({id:910+i}))}).catch(()=>{})}
 if(!on||!bike.run||!S.active||!sigCh())return;const L=[],P=bike.phases;let t=bike.start;P.forEach((p,i)=>{t+=p.s*1000;const x=P[i+1];if(t>Date.now()+500&&L.length<40)L.push({id:910+L.length,channelId:restChan(),title:x?x.n.replace(/\s*\d+\/\d+/,''):'План выполнен',body:x?x.h+', '+Math.round(x.s/60)+' мин':'Можно завершать или продолжать сверх плана',schedule:{at:new Date(t+300),allowWhileIdle:true}})});
 if(L.length){bkNotes.on=true;N.schedule({notifications:L}).catch(()=>{})}}catch(e){}}
document.addEventListener('visibilitychange',()=>bkNotes(document.hidden));
/* Android мог выгрузить приложение в фоне: уведомления прошлого запуска остались в телефоне, а здесь о них никто не помнит. Считаем, что они стоят, и снимаем, как только приложение на экране */
bkNotes.on=true;if(!document.hidden)bkNotes(false);
function bkHide(){$('bk').classList.remove('on');$('bk').style.zIndex=''}
/* таймер кардио принадлежит одной тренировке: закончилась или отменена она, обнуляется и он */
function bkReset(){clearInterval(bike.t);bike.run=false;bike.paused=0;bike.skip=0;bike.over=false;bike.t0=0;$('bkKm').value='';bkHide();bkNotes(false)}
function openBike(i){/* режим: тот, что человек выбрал в прошлый раз; иначе ровный темп для ходьбы и бережного режима */if(!bike.run&&!bike.paused){const id=S.active.ex[i].id,sv=(S.settings.bikeModes||{})[id];bike.mode=careful()?'even':sv||(id==='bike'?'int':'even')}{const X=EX(S.active.ex[i].id),nm=$('bkName'),im=document.querySelector('#bk .bkst img.exani');if(nm)nm.textContent=X.n;/* 6.28: анимация своего упражнения. Адрес ставится здесь, а не в разметке: там ошибка загрузки случалась раньше, чем появлялась докачка (cat.js) */if(im){const an=EX_ANI.has(X.id);im.style.display=an?'':'none';if(an&&(im.dataset.id!==X.id||/img\/at\//.test(im.src))){im.dataset.id=X.id;delete im.dataset.mx;delete im.dataset.at;im.src=`img/an/${X.id}.webp`}}}setTimeout(()=>{if(typeof hrPaint==='function')hrPaint()},0);bike.item=i;bike.min=S.active.ex[i].target||35;/* через openFull: таймер всегда выше окна тренировки, каким бы по счёту оно ни открылось */{const t=$('bk').scrollTop,was=$('bk').classList.contains('on');openFull('bk');if(was)$('bk').scrollTop=t}if(!bike.run)setBikeMode(bike.mode);if(!$('bkKm').value&&S.active.ex[i].km)$('bkKm').value=S.active.ex[i].km;wake(true)}
function setBikeMode(m){if(bike.run)return;bike.mode=m;bike.phases=bikePhases(m,bike.min);
 $('bkModes').innerHTML=[['int','Интервалы'],['even','Ровный темп']].map(([k,t])=>`<button class="btn s ${k===m?'':'sec'}" data-m="${k}">${t}</button>`).join('');
 const tot=bike.phases.reduce((a,x)=>a+x.s,0);$('bkTotal').textContent='';$('bkLeft').textContent=fmt(tot);$('bkLbl').textContent='время тренировки';$('bkPhase').textContent='Готов?';$('bkPhase').style.color='';$('bkNext').textContent='';
 const W=S.settings.bikeWarm!==false,G=[];bike.phases.forEach(x=>{const n=x.n.replace(/\s*\d+\/\d+/,''),l=G[G.length-1];if(m==='int'&&(n==='Быстро'||n==='Спокойно')){if(l&&l.n==='Интервалы')l.s+=x.s;else G.push({n:'Интервалы',s:x.s,c:'#ef4444'})}else G.push({n,s:x.s,c:x.c})});
 $('bkPlan').innerHTML=`<b>Этапы</b> <span class="mut">в круге время до конца тренировки, сверху текущий этап</span><div class="bkst3" style="display:grid;grid-template-columns:repeat(${G.length},1fr);gap:6px;margin-top:8px">${G.map(x=>`<div style="border-radius:14px;padding:8px 10px;background:${mixA(x.c,16)}"><b style="font-size:17px">${Math.round(x.s/60)} мин</b><div class="sm">${x.n}</div></div>`).join('')}</div><div style="margin-top:12px"><b>Разминка и заминка</b><div class="row wrapf" id="bkWm" style="gap:6px;margin-top:6px">${[[0,'Без них'],[3,'по 3 мин'],[5,'по 5 мин'],[10,'по 10 мин']].map(q=>`<button class="chip ${bkWarmMin()===q[0]?'on':''}" data-bkwm="${q[0]}">${q[1]}</button>`).join('')}</div></div><div class="mut" style="margin-top:8px">`+(m==='int'?'Интервалы сжигают больше за то же время. ':'Ровный темп проще для суставов и в первые недели. ')+`Пульс в рабочей части примерно ${Math.round((220-(S.profile.age||35))*.6)}–${Math.round((220-(S.profile.age||35))*(careful()?.7:.75))}.${careful()?' Не выше: при твоём возрасте или давлении нагрузку согласуй с врачом.':''}</div>`;$('bkArc').style.strokeDashoffset=0;$('bkGo').textContent='Старт'}
$('bkPlan').addEventListener('click',e=>{const b=e.target.closest('[data-bkwm]');if(!b)return;if(bike.run||bike.paused){toast('Таймер уже идёт. Чтобы уйти с разминки сейчас, нажми «Пропустить этот этап»');return}bkWarmSet(b.dataset.bkwm);setBikeMode(bike.mode);toast(+b.dataset.bkwm?(bike.phases.some(x=>x.n==='Разминка')?'Разминка и заминка по '+b.dataset.bkwm+' мин':'Тренировка короткая: разминка и заминка по '+b.dataset.bkwm+' мин не помещаются'):'Без разминки и заминки')});
$('bkModes').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.m==='int'&&careful()&&!bike.run&&!(await ask('Интервалы поднимают пульс высоко. При твоём возрасте или отмеченных давлении и сердце их лучше согласовать с врачом. Включить?','Включить')))return;setBikeMode(b.dataset.m);try{const id=S.active.ex[bike.item].id;(S.settings.bikeModes=S.settings.bikeModes||{})[id]=b.dataset.m;save()}catch(x){}});
$('bkGo').onclick=()=>{if(!bike.run){if(typeof woMark==='function')woMark();if(!bike.paused)bike.t0=Date.now();bike.run=true;bike.start=Date.now()-bike.paused*1000;bike.idx=-1;beep(1,660);/* каналы и разрешение: спрашиваем сейчас, пока приложение открыто */if(window.Capacitor&&sigCh())restChan();clearInterval(bike.t);bike.t=setInterval(tickBike,300);$('bkGo').textContent='Пауза';tickBike()}
 else{bike.run=false;bkNotes(false);clearInterval(bike.t);bike.paused=(Date.now()-bike.start)/1000;/* ехал до этой минуты: время до паузы не простой */if(S.active)S.active.last=Date.now();$('bkGo').textContent='Продолжить';$('bkPhase').textContent='Пауза'}};
function tickBike(){if(!S.active){bkReset();return}const el=(Date.now()-bike.start)/1000;let acc=0,i=0;for(;i<bike.phases.length;i++){if(el<acc+bike.phases[i].s)break;acc+=bike.phases[i].s}
 if(i>=bike.phases.length){/* план выполнен: сигнал один раз, дальше считаем сверх плана до кнопки «Завершить» */
  if(!bike.over){bike.over=true;beep(4,988);buzz([400,150,400]);say('План выполнен. Можно завершать');toast('План выполнен. Нажми «Завершить», когда закончишь')}
  $('bkPhase').textContent='Сверх плана';$('bkPhase').style.color='#c8f04a';$('bkLeft').textContent='+'+fmt(Math.floor(el-acc));$('bkArc').style.stroke='#c8f04a';$('bkArc').style.strokeDashoffset=0;$('bkLbl').textContent='сверх плана';$('bkNext').textContent=(S.active&&S.active.ex[bike.item]&&S.active.ex[bike.item].id!=='bike'?'Продолжай':'Крути дальше')+' или нажми «Завершить»';$('bkTotal').textContent='всего '+fmt(Math.floor(el-(bike.skip||0)));return}
 const ph=bike.phases[i];if(i!==bike.idx){if(bike.idx>=0){beep(ph.c==='#ef4444'?3:2,ph.c==='#ef4444'?1046:784);buzz([250,100,250])}/* подсказки по пульсу выключены: про темп голос молчит, сигналы этапов остаются (Rufat, 22.12) */if((bike.idx>=0||i===0)&&CO().hr)say(ph.n.replace(/\s*\d+\/\d+/,'')+'. '+ph.h);bike.idx=i}
 const left=acc+ph.s-el,TT=bike.phases.reduce((a,x)=>a+x.s,0),tl=TT-el;/* у кардио одно время: время тренировки; этап показан строкой сверху */$('bkPhase').textContent=ph.n;$('bkPhase').style.color=ph.c;$('bkLeft').textContent=fmt(Math.ceil(tl));$('bkArc').style.stroke=ph.c;$('bkArc').style.strokeDashoffset=615.8*(1-tl/TT);
 const nx=bike.phases[i+1];$('bkNext').textContent=ph.h+(nx?' · дальше: '+nx.n.toLowerCase():'');
 $('bkLbl').textContent='до конца';$('bkTotal').textContent=bike.phases.length>1?`Этап ${i+1} из ${bike.phases.length} · ещё ${fmt(Math.ceil(left))}`:''}
function finishBike(auto,quiet){if(S.active){if(bike.run)S.active.last=Date.now();else if(bike.paused>0)woMark()}const el=Math.max(0,(bike.run?(Date.now()-bike.start)/1000:bike.paused)-(bike.skip||0));clearInterval(bike.t);bike.run=false;bike.paused=0;bike.skip=0;bike.over=false;bkNotes(false);
 if(el>=60&&S.active&&S.active.ex[bike.item]){const e=S.active.ex[bike.item];e.sets[0].reps=Math.max(1,Math.round(el/60));e.sets[0].done=true;e.sec=Math.round(el);e.t0=bike.t0||Date.now()-el*1000;const km=parseFloat(String($('bkKm').value).replace(',','.'));if(km>0&&km<=200)e.km=km;save();if(!quiet)toast(`${e.id==='bike'?'Велик':EX(e.id).n}: ${Math.round(el/60)} мин 🚴`)}
 if(auto){beep(4,988);buzz([400,150,400])}
 if(el>0&&el<60)toast('Меньше минуты не записывается. Нажми «Запустить таймер», чтобы продолжить, или «Готово», чтобы закончить');
 $('bkKm').value='';bkHide();setBikeMode(bike.mode);renderWo();
 if(S.active&&!quiet&&!nextSet())toast('Все упражнения сделаны. Нажми «Закончить»')}
$('bkEnd').onclick=()=>finishBike(false);
/* пропустить текущую фазу (разминку, интервал, заминку): пропущенное время в тренировку не засчитывается */
$('bkSkip').onclick=()=>{if(!bike.run){toast('Сначала нажми «Старт»');return}const el=(Date.now()-bike.start)/1000;let acc=0,i=0;for(;i<bike.phases.length;i++){if(el<acc+bike.phases[i].s)break;acc+=bike.phases[i].s}
 if(i>=bike.phases.length){toast('План уже выполнен');return}const left=acc+bike.phases[i].s-el;bike.skip=(bike.skip||0)+left;bike.start-=left*1000;toast('Пропущено: '+bike.phases[i].n);tickBike()};
$('bkClose').onclick=()=>{bkHide();/* открыл «Кардио» и сразу закрыл: тренировку не оставляем висеть */
 const a=S.active;if(a&&a.quick&&!bike.run&&!bike.paused&&a.ex.length===1&&!a.ex[0].sets.some(q=>q.done)){woDrop();return}renderWo()};


/* ================= НАСТРОЙКИ ================= */
/* одна тема в светлом и тёмном виде; режим: light, dark или auto (как в телефоне) */
/* светлая: #4f5fe8 даёт белому тексту кнопки 5:1 (WCAG AA), прежний #5b6cf0 давал 4,3 */const THEME_ACC={light:'#4f5fe8',dark:'#7f8cff'};const sysDark=()=>{try{return matchMedia('(prefers-color-scheme: dark)').matches}catch(e){return false}};
function themeNow(){const m=S.settings.mode||'auto';return m==='auto'?(sysDark()?'dark':'light'):m}
try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if((S.settings.mode||'auto')==='auto'){applyTheme();try{render()}catch(e){}}})}catch(e){}
const FONTS=[['','Системный'],['Manrope','Manrope'],['Inter','Inter'],['Nunito','Nunito'],['Rubik','Rubik'],['Golos Text','Golos'],['Montserrat','Montserrat']];
function applyTheme(){const s=S.settings;const r=document.documentElement;if(s.font&&FONTS.some(f=>f[0]===s.font))r.style.setProperty('--font',"'"+s.font+"'");else r.style.removeProperty('--font');const t=themeNow();s.theme=t;s.accent=THEME_ACC[t];s.skin=t==='light'?'air':'airD';r.dataset.theme=t;r.style.setProperty('--acc',s.accent);r.dataset.skin=s.skin;try{localStorage.setItem('podhod-mode',s.mode||'auto')}catch(e){}/* его читает первый скрипт страницы */
 const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(r).getPropertyValue('--bg').trim()||'#0e1013'}
const tg=(k,on)=>`<button class="tg ${on?'on':''}" data-tg="${k}" aria-label="переключить"></button>`;
/* время всегда в 24-часовом виде, независимо от языка телефона */
function timeSel(id,val,st){val=esc(val);const o=[];for(let h=5;h<24;h++)for(const m of['00','30'])o.push(String(h).padStart(2,'0')+':'+m);if(val&&!o.includes(val))o.push(val);o.sort();
 return`<select id="${id}" style="${st||''}">${o.map(v=>`<option ${v===val?'selected':''}>${v}</option>`).join('')}</select>`}
/* настройки сразу на нужном разделе */
function openStg(k){closeSheet();if(!$('stg').classList.contains('on'))openFull('stg');if(typeof stgWinClose==='function')stgWinClose();STG_OPEN[k]=true;renderSet();$('stg').scrollTop=0}
function openSettings(){openFull('stg');renderSet()}
document.addEventListener('change',e=>{if(e.target.id==='stCamD'){S.settings.camDelay=+e.target.value;save()}if(e.target.id==='stCamF'){S.settings.camFace=e.target.value;try{localStorage.setItem('podhod-chk-facing',e.target.value);localStorage.removeItem('podhod-chk-facing-ch')}catch(x){}save()}if(e.target.id==='stDuck'){S.settings.duck=e.target.value;save()}});
/* свои устройства: тип, марка, модель; действие зависит от типа */
const DEV_T={scale:['⚖','Весы'],band:['⌚','Браслет или часы'],hr:['❤','Датчик пульса'],bike:['🚴','Тренажёр'],other:['📟','Другое']};
function devList(){if(!Array.isArray(S.devices)){const s=S.settings,L=[];if(s.scaleName)L.push({id:uid(),type:'scale',brand:'',model:s.scaleName});if(s.hrDevice)L.push({id:uid(),type:'hr',brand:'',model:s.hrName||''});try{if(hcState().on)L.push({id:uid(),type:'band',brand:'',model:''})}catch(e){}S.devices=L}return S.devices}
const devName=x=>[x.brand,x.model].filter(Boolean).join(' ')||DEV_T[x.type][1];
function devRow(x){const s=S.settings,T=DEV_T[x.type]||DEV_T.other;let act='',sub=T[1];
 if(x.type==='scale'){act='<button class="btn s" data-dev="scale">Взвеситься</button>';sub+=' · напрямую по Bluetooth'}
 else if(x.type==='hr'){act=s.hrDevice?'<button class="btn s sec" data-dev="hrDel">Отключить</button>':'<button class="btn s" data-dev="hr">Подключить</button>';sub+=s.hrDevice?' · подключён'+(s.hrName?': '+esc(s.hrName):''):' · пульс вживую по Bluetooth'}
 else if(x.type==='band'){act=s.hrDevice?'':'<button class="btn s sec" data-dev="hr">Пульс вживую</button>';sub+=' · сон и шаги придут через «Сторонние данные»'}
 else if(x.type==='bike')sub+=' · учитывается в инвентаре и кардио';
 return`<div class="srow"><button data-devedit="${esc(x.id)}" class="sp" style="text-align:left"><b>${T[0]} ${esc(devName(x))}</b><div class="mut xs">${sub}</div></button>${act}<button class="ib" data-devdel="${esc(x.id)}" aria-label="Убрать" style="width:34px;height:34px">✕</button></div>`}
function devRows(){return devList().map(devRow).join('')}
function devEdit(id){const x=id?devList().find(q=>q.id===id):null;let type=x?x.type:'scale';
 const body=()=>`<h2>${x?'Устройство':'Новое устройство'}</h2><label class="f">Тип</label><div class="row wrapf" style="gap:8px">${Object.entries(DEV_T).map(([k,v])=>`<button class="chip ${k===type?'on':''}" data-dt="${k}">${v[0]} ${v[1]}</button>`).join('')}</div>
 <label class="f">Марка</label><input id="dvB" placeholder="например, название производителя" value="${esc(x?x.brand||'':'')}"><label class="f">Модель</label><input id="dvM" placeholder="как написано на коробке" value="${esc(x?x.model||'':'')}">
 <button class="btn" id="dvOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`;
 sheet(body(),el=>{el.onclick=e=>{const c=e.target.closest('[data-dt]');if(c){type=c.dataset.dt;el.querySelectorAll('[data-dt]').forEach(q=>q.classList.toggle('on',q===c));return}
  if(e.target.closest('#dvOk')){const br=el.querySelector('#dvB').value.trim().slice(0,40),md=el.querySelector('#dvM').value.trim().slice(0,60);if(x){x.type=type;x.brand=br;x.model=md}else devList().push({id:uid(),type,brand:br,model:md});save();closeSheet();if($('stg').classList.contains('on'))renderSet();toast('Устройство сохранено')}}})}
function renderSet(){const s=S.settings;const r=s.remind;
 $('stg').innerHTML=`<div class="topbar"><button class="ib" id="stBack">←</button><h2>Настройки</h2></div><div class="wrap" style="padding-top:0">
 <div class="card"><h3>Тренировка</h3>
  <div class="srow"><div class="sp">Отдых по умолчанию<div class="mut xs">для новых упражнений в комплексах</div></div></div>
  <div class="seg">${[45,60,90,120,180].map(v=>`<button class="${s.rest===v?'on':''}" data-rest="${v}">${v<60?v+' с':v%60?fmt(v):v/60+' мин'}</button>`).join('')}</div>
  <div class="srow"><div class="sp">Звуковые сигналы<div class="mut xs">конец отдыха, интервалы кардио</div></div>${tg('sound',s.sound)}</div>
  ${s.sound?`<button class="srow" data-sndset id="stSnd" style="width:100%;text-align:left"><div class="sp">Звук и громкость</div><b class="sm">${(SND[s.snd]||SND[''])[0]}</b><span class="mut">›</span></button>`:''}
  <div class="srow" id="stWarm"><div class="sp">Разминка и заминка в кардио<div class="mut xs">велотренажёр, ходьба и другое на время</div></div><select id="stWarmSel" style="width:auto;margin:0">${[[0,'Без них'],[3,'по 3 мин'],[5,'по 5 мин'],[10,'по 10 мин']].map(q=>`<option value="${q[0]}" ${bkWarmMin()===q[0]?'selected':''}>${q[1]}</option>`).join('')}</select></div>
  <div class="srow"><div class="sp">Голосовые подсказки<div class="mut xs">«Отдых 90 секунд», «Поехали», фазы велика</div></div>${tg('voice',s.voice)}</div>
  <button class="srow" data-coach id="coRow" style="width:100%;text-align:left"><div class="sp">Подсказки по пульсу и времени<div class="mut xs">«сбавь темп», «ускорься», «прошло 50%»: что и как часто</div></div><span class="mut">›</span></button>
  <div class="srow"><div class="sp">Музыка во время сигнала<div class="mut xs">когда отдых закончился, звук других приложений</div></div><select id="stDuck" style="width:auto"><option value="duck" ${s.duck==='duck'?'selected':''}>приглушать</option><option value="pause" ${s.duck==='pause'?'selected':''}>ставить на паузу</option><option value="" ${!s.duck?'selected':''}>не трогать</option></select></div>
  <div class="srow"><div class="sp">Вибрация</div>${tg('vibro',s.vibro)}</div>
  <div class="srow"><div class="sp">Не гасить экран<div class="mut xs">во время тренировки</div></div>${tg('awake',s.awake)}</div>
  <div class="srow"><div class="sp">Быстрая отметка подхода<div class="mut xs">одно нажатие: подход сделан по плану и пошёл отдых; удерживай подход, чтобы изменить повторы и вес</div></div>${tg('quickSet',s.quickSet)}</div>
  <div class="srow" id="stQlog"><div class="sp">Запись<div class="mut xs">плитка в окне «+»: упражнение сразу в историю, без запуска тренировки</div></div>${tg('qlog',s.qlog!==false)}</div>
  <div class="srow" id="stRestLog"><div class="sp">Отдых в истории<div class="mut xs">запоминать, сколько на самом деле отдыхал между подходами</div></div>${tg('restLog',s.restLog!==false)}</div>
  <div class="srow" id="stSides"><div class="sp">Стороны<div class="mut xs">в упражнениях одной рукой или ногой левая и правая записываются отдельно</div></div>${tg('sides',s.sides!==false)}</div>
  <div class="srow" id="stBreath"><div class="sp">Дыхание<div class="mut xs">под анимацией в тренировке: на каком движении вдох, на каком выдох</div></div>${tg('breath',s.breath!==false)}</div>
  <div class="srow"><div class="sp">Оценка подходов и упражнений<div class="mut xs">ползунок 1–10 после подхода</div></div>${tg('rate',s.rate)}</div>
  <div class="srow"><div class="sp">Подстраивать подходы<div class="mut xs">тяжело: следующий легче, легко: чуть больше</div></div>${tg('coAdj',s.coAdj!==false)}</div>
  <div class="srow"><div class="sp">Разминка<div class="mut xs">перед силовой: 3 минуты и разминочный подход</div></div>${tg('warm',s.warm!==false)}</div>
  <div class="srow"><div class="sp">Заминка<div class="mut xs">после силовой: растяжка на 2–3 минуты</div></div>${tg('cool',s.cool!==false)}</div>
  <div class="srow"><div class="sp">Без прыжков<div class="mut xs">беречь суставы: без прыжков и отжиманий от пола, с заменами</div></div>${tg('noJump',!!s.noJump)}</div>
  <div class="srow"><div class="sp">Лёгкая неделя<div class="mut xs">предлагать раз в 5 недель без передышки или при плохом восстановлении</div></div>${tg('careDl',s.careDl!==false)}</div></div>
 <div class="card"><h3>Камера</h3>
  <div class="srow"><div class="sp">Камера при старте подхода<div class="mut xs">нажал на подход: сразу открывается анализ техники, повторы запишутся сами</div></div>${tg('camSet',s.camSet)}</div>
  <div class="srow"><div class="sp">Пауза перед анализом<div class="mut xs">обратный отсчёт, чтобы встать на место</div></div><select id="stCamD" style="width:auto">${[0,3,5,10,15,20].map(n=>`<option value="${n}" ${s.camDelay==n?'selected':''}>${n?n+' с':'без паузы'}</option>`).join('')}</select></div>
  <div class="srow"><div class="sp">Камера по умолчанию<div class="mut xs">фронтальная: видишь себя на экране; основная: точнее</div></div><select id="stCamF" style="width:auto"><option value="environment" ${s.camFace!=='user'?'selected':''}>основная</option><option value="user" ${s.camFace==='user'?'selected':''}>фронтальная</option></select></div>
  <div class="srow"><div class="sp">Голос в камере<div class="mut xs">считает повторы и подсказывает ошибки вслух</div></div>${tg('camVoice',s.camVoice!==false)}</div></div>
 <div class="card"><h3>Напоминания</h3>
  <div class="srow"><div class="sp">Напоминать о тренировке<div class="mut xs">в дни из расписания недели и в день, на который запланировал</div></div>${tg('remind',r.on)}</div>
  <div class="srow ${r.on?'':'dim'}"><div class="sp">Время</div>${timeSel('stTime',r.time,'width:110px')}</div>${typeof remCard==='function'?remCard():''}</div>
 <div class="card"><h3>Внешний вид</h3>
  <div class="srow"><div class="sp">Оформление<div class="mut xs">«Как в телефоне» переключается вместе с системной тёмной темой</div></div></div><div class="seg">${[['light','☀ Светлая'],['dark','🌙 Тёмная'],['auto','📱 Как в телефоне']].map(([k,t])=>`<button class="${(s.mode||'auto')===k?'on':''}" data-th="${k}">${t}</button>`).join('')}</div>
  <div class="srow" style="margin-top:10px"><div class="sp">Шрифт<div class="mut xs">каждая кнопка написана своим шрифтом, нажми и сразу увидишь</div></div></div><div class="fntc" id="fntBox">${FONTS.map(([k,t])=>`<button class="${(s.font||'')===k?'on':''}" data-fnt="${k}" style="font-family:${k?`'${k}',`:''}system-ui,sans-serif">${t}<small>Пульс 128 · Aa</small></button>`).join('')}</div></div>
 <div class="card"><h3>Профиль и цели</h3>
  <div class="srow" data-go="onb" style="cursor:pointer"><div class="sp">Пройти настройку заново<div class="mut xs">мастер: профиль, инвентарь, замеры, план</div></div><span class="mut">›</span></div>
  <div class="srow" data-go="prof" style="cursor:pointer"><div class="sp">Имя, возраст, рост, пол, цель</div><span class="mut">›</span></div>
  <div class="srow" data-go="goalw" style="cursor:pointer"><div class="sp">Целевой вес</div><b>${s.goalWeight?num(s.goalWeight)+' кг':'не задан'}</b><span class="mut">›</span></div></div>
 ${typeof foodSetCard==='function'?foodSetCard():''}
 <div class="card" id="devCard"><h3>Мои устройства</h3>
  ${devList().length?devRows():'<div class="emp"><span>⌚</span><b>Устройств пока нет</b></div>'}
  <button class="btn out" id="devAdd" style="margin-top:10px">+ Добавить</button>
  <div class="mut xs" style="margin-top:8px">Данные с твоего устройства всегда важнее сторонних: если показатель есть и там, и там, берём с устройства.</div></div>
 ${typeof lifeSetCard==='function'?lifeSetCard():''}
 ${typeof vcCard==='function'?vcCard():''}
 ${typeof pmCard==='function'?pmCard():''}
 ${typeof dbgCard==='function'?dbgCard():''}
 <div class="card" id="srcCard"><h3>Сторонние данные</h3>
  ${srcCard()}</div>
</div>`;
 $('stBack').onclick=()=>closeFull('stg');
 $('stTime').onchange=()=>{r.time=$('stTime').value||'18:00';save();setupRemind()}}
$('stg').addEventListener('click',async e=>{const s=S.settings;const b=e.target.closest('button,[data-go],[data-dev]');if(!b)return;const d=b.dataset;
 if(b.id==='devAdd'){devEdit();return}if(d.devdel){if(await ask('Убрать устройство из списка? Уже полученные данные останутся.','Убрать')){const x=devList().find(q=>q.id===d.devdel);const mine=x&&(x.type==='hr'||x.type==='band')&&dvMine(x);S.devices=devList().filter(q=>q.id!==d.devdel);if(mine){s.hrDevice='';s.hrName='';if(typeof hrDisconnect==='function')hrDisconnect();hbgDev()}save();renderSet()}return}if(d.devedit){devEdit(d.devedit);return}
 if(d.tg){if(d.tg==='remind'){s.remind.on=!s.remind.on;save();const ok=await setupRemind();if(s.remind.on&&!ok)toast(window.Capacitor?'Разреши уведомления для NookFit в настройках телефона':'Напоминания работают в приложении на телефоне')}
  else{if(d.tg==='camVoice'&&s.camVoice==null)s.camVoice=true;if(d.tg==='coAdj'&&s.coAdj==null)s.coAdj=true;if(d.tg==='careDl'&&s.careDl==null)s.careDl=true;if((d.tg==='qlog'||d.tg==='restLog'||d.tg==='sides'||d.tg==='breath')&&s[d.tg]==null)s[d.tg]=true;s[d.tg]=!s[d.tg];save();if(d.tg==='noJump'&&s.noJump&&typeof careNjReview==='function'){renderSet();careNjReview();return}if(d.tg==='voice'&&s.voice)say('Голосовые подсказки включены');if(d.tg==='sound'&&s.sound)beep(1,880);if(d.tg==='vibro'&&s.vibro)buzz(80)}
  renderSet();return}
 if(d.rest){s.rest=+d.rest;save();renderSet()}
 else if(d.th){s.mode=d.th;save();applyTheme();renderSet()}
 else if(d.fnt!=null){s.font=d.fnt;save();applyTheme();renderSet();toast(d.fnt?'Шрифт: '+d.fnt:'Шрифт: системный')}
 else if(d.dev==='hcSync'){if(typeof HC==='function'&&HC()){toast('Обновляю…');await hcSync(true);renderSet()}else toast('Работает в приложении на телефоне')}
 else if(d.dev==='hr'){if(typeof hrConnect==='function')Promise.resolve(hrConnect(true)).then(()=>{if($('stg').classList.contains('on'))renderSet()})}
 else if(d.dev==='hrDel'){s.hrDevice='';s.hrName='';save();if(typeof hrDisconnect==='function')hrDisconnect();hbgDev();renderSet()}
 else if(d.dev==='scale'){if(typeof scaleStart==='function')scaleStart()}
 else if(d.go==='prof')editProfile();
 else if(d.go==='onb'){closeFull('stg');onbStart()}
 else if(d.go==='goalw')setGoalW(renderSet)});
$('meSet').onclick=openSettings;
/* настройки свёрнуты по разделам: на экране только названия, раздел раскрывается нажатием */
const STG_IC={'Тренировка':['🏋','#5b6cf0'],'Камера':['📷','#3a9be8'],'Напоминания':['📅','#f5a623'],'Внешний вид':['🎨','#9d7bff'],'Профиль и цели':['🎯','#ec6ead'],'Мои устройства':['⌚','#35c26b'],'Личные разделы':['❤','#ef5d7a'],'Голосовое управление':['🎙','#3a9be8'],'Отладка':['🔧','#8b93a1'],'О приложении':['💡','#f5a623'],'Облако и ИИ':['☁','#3a9be8'],'Питание':['🥗','#35c26b'],'Здоровье':['❤','#ef5d7a'],'Сторонние данные':['📊','#35c26b']};
const STG_OPEN={},STG_HINT={'Питание':'клетчатка, сахар, соль, голодание, «Часто ем»','Тренировка':'отдых, звук, голос, вибрация, отметка подходов','Камера':'проверка техники при старте подхода','Напоминания':'тренировки, еда, вода, вес, самочувствие','Внешний вид':'тема и шрифт','Профиль и цели':'имя, рост, цель, целевой вес, мастер настройки','Мои устройства':'браслеты, часы, весы, датчики','Личные разделы':'самочувствие, цикл, близость','Отладка':'журнал событий для разбора любых проблем','Сторонние данные':'сон, пульс, шаги из других приложений здоровья','Голосовое управление':'«готово», «дальше» и другие команды в тренировке','О приложении':'версия и лицензии'};
function stgFold(){document.querySelectorAll('#stg .wrap>.card').forEach(c=>{const h=c.querySelector('h3');if(!h||c.tagName==='DETAILS')return;const k=h.textContent;const d=document.createElement('details');d.className='card fold';if(c.id)d.id=c.id;d.open=!!(STG_OPEN[k]||window.STG_ALL);
 const s=document.createElement('summary');const ic=STG_IC[k]||['⚙','#8b93a1'];d.classList.add('sgc');d.style.setProperty('--c',ic[1]);s.innerHTML=`<span class="sgi" style="width:44px;height:44px;border-radius:14px;font-size:22px;flex:none">${ic[0]}</span><span class="sp"><b>${esc(k)}</b><span class="mut xs" style="display:block">${STG_HINT[k]||''}</span></span><span class="mut ch">›</span>`;d.appendChild(s);h.remove();while(c.firstChild)d.appendChild(c.firstChild);d.addEventListener('toggle',()=>{STG_OPEN[k]=d.open});c.replaceWith(d)})}
const STG_GRP=[['Тренировка',['Тренировка','Камера','Голосовое управление']],['Приложение',['Напоминания','Внешний вид','Профиль и цели','Питание','Личные разделы']],['Дополнительно',['Отладка']]];
function stgGroup(){const w=document.querySelector('#stg .wrap');if(!w)return;w.querySelectorAll('.stgh').forEach(e=>e.remove());const by={};w.querySelectorAll(':scope>details.fold').forEach(d=>{const b=d.querySelector('summary b');if(b)by[b.textContent]=d});const used=new Set();
 STG_GRP.forEach(([g,L])=>{const have=L.filter(k=>by[k]);if(!have.length)return;const h=document.createElement('div');h.className='stgh';h.textContent=g;w.appendChild(h);have.forEach(k=>{w.appendChild(by[k]);used.add(k)})});
 STG_ACC.forEach(k=>{if(by[k]){if(!window.STG_ALL)by[k].classList.add('acc');w.appendChild(by[k]);used.add(k)}});const rest=Object.keys(by).filter(k=>!used.has(k));if(rest.length){const h=document.createElement('div');h.className='stgh';h.textContent='Другое';w.appendChild(h);rest.forEach(k=>w.appendChild(by[k]))}}
/* маленькие значки у строк внутри разделов настроек */
const STG_ROW=[[/напоминать о еде/i,'🍽'],[/напоминать о воде/i,'💧'],[/напоминать взвес/i,'⚖'],[/самочувств/i,'🙂','#f5a623'],[/календарь цикла/i,'🌸','#ef5d7a'],[/цикл партн/i,'👫','#5b6cf0'],[/близост/i,'💞','#ec6ead'],[/отдых/i,'⏱'],[/звуков/i,'🔔'],[/голосов|команды голосом/i,'🎙'],[/музык/i,'🎵'],[/вибрац/i,'📳'],[/экран/i,'💡'],[/быстрая отметка/i,'⚡'],[/оценка/i,'⭐'],[/камер/i,'📷'],[/пауза|задержк/i,'⏱'],[/напомина|тренировк/i,'📅'],[/еда|питани/i,'🥗'],[/вода/i,'💧'],[/вес|взвеш/i,'⚖'],[/настройку заново|мастер/i,'🗓'],[/имя|рост/i,'🧍'],[/цел/i,'🎯'],[/health connect|данные/i,'📊'],[/отладк/i,'🔧'],[/тема|цвет/i,'🎨']];
function stgRowIcons(){document.querySelectorAll('#stg details.fold .srow').forEach(r=>{if(r.querySelector(':scope>.sgi')||r.querySelector('[data-devedit]'))return;const sp=r.querySelector(':scope>.sp');if(!sp||sp.querySelector(':scope>select,:scope>button'))return;/* в строке только выбор: подпись не нужна (раньше «Среда» находилась как «еда») */const t=(sp.childNodes[0]&&sp.childNodes[0].textContent||sp.textContent||'').trim();const m=STG_ROW.find(x=>x[0].test(t));if(!m)return;const i=document.createElement('span');i.className='sgi';i.style.cssText='width:32px;height:32px;border-radius:10px;font-size:16px;flex:none;margin-right:2px';if(m[2])i.style.setProperty('--c',m[2]);i.textContent=m[1];r.insertBefore(i,r.firstChild)})}
{const rs0=renderSet;renderSet=function(){rs0();stgFold();stgGroup();stgRowIcons();if(typeof artPass==='function')artPass()}}
/* напоминания (только в приложении) */
/* quiet: пересборка сама по себе (запуск, облако, сохранение): системный запрос доступа всплывает только от нажатия */
async function setupRemind(quiet){const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;if(!N)return false;
 try{const R=S.settings.remind;
  if(R.on){let p=await N.checkPermissions();if(p.display!=='granted'&&!quiet)p=await N.requestPermissions();if(p.display!=='granted')return false}
  const pend=await N.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=100&&n.id<107||n.id>=110&&n.id<190);if(old.length)await N.cancel({notifications:old.map(n=>({id:n.id}))});
  if(!R.on)return true;const [hh,mm]=R.time.split(':').map(Number);const list=[],DP=(typeof dpList==='function'?dpList():[]).filter(p=>p.date>=today()).sort((a,b)=>a.date<b.date?-1:1).slice(0,20);let q=130;
  for(let d=0;d<7;d++){const c=S.cx.find(x=>x.id===S.week[d]);if(!c)continue;
   /* в день с тренировкой на дату «Сводка» предлагает её, поэтому и напоминаем только о ней. Повтор по неделям один день пропустить не умеет:
      такой день недели ставим разовыми на 8 недель вперёд, при каждом запуске они собираются заново */const m={title:'Пора тренироваться 💪',body:`Сегодня: ${c.name}. Начни, пока есть настрой!`},W=[...Array(56)].map((_,i)=>dAgo(-i)).filter(x=>dow(x)===d);
   if(W.some(x=>DP.some(p=>p.date===x))){W.forEach(x=>{const at=new Date(x+'T'+R.time);if(at>new Date()&&!DP.some(p=>p.date===x))list.push({id:q++,...m,schedule:{at,allowWhileIdle:true}})});continue}
   list.push({id:100+d,...m,schedule:{on:{weekday:(d+1)%7+1,hour:hh,minute:mm},allowWhileIdle:true}})}
  /* 6.28: тренировка на дату: разово в её день, в своё время, если его вписали */DP.forEach((p,k)=>{const at=new Date(p.date+'T'+(p.tm||R.time));if(at>new Date())list.push({id:110+k,title:'Пора тренироваться 💪',body:`Сегодня запланировано: ${p.title}`,schedule:{at,allowWhileIdle:true}})});
  if(list.length)await N.schedule({notifications:list});return true}catch(e){return false}}

/* проверка техники */
function openCheck(id,name){if(typeof hrKeep==='function')hrKeep();try{if(localStorage.getItem('podhod-chk-facing-ch')){S.settings.camFace=localStorage.getItem('podhod-chk-facing')||'environment';localStorage.removeItem('podhod-chk-facing-ch')}localStorage.setItem('podhod-chk-facing',S.settings.camFace||'environment');localStorage.setItem('podhod-chk-voice',S.settings.camVoice===false?'0':'1');if(S.active&&$('wo').classList.contains('on'))localStorage.setItem('podhod-back-wo','1');else localStorage.removeItem('podhod-back-wo');localStorage.setItem('fitai-ex',id);localStorage.setItem('fitai-exname',name||'');{const A=allEx().find(e=>e.n===name&&EX_ANI.has(e.id));localStorage.setItem('podhod-chk-ani',A?A.id:EX_ANI.has(id)?id:'')}localStorage.setItem('podhod-chk-lock',id?'1':'');localStorage.setItem('podhod-chk-delay',S.settings.camDelay||0)}catch(e){}try{sessionStorage.setItem('nf-ret',JSON.stringify({v:view,ex:$('exd').classList.contains('on')?window.EXD_ID:''}))}catch(e){}S.flags.checked=true;save();location.href=CHECK_URL}

/* кнопка «Назад» на Android */
/* одно правило и для кнопки телефона, и для «Назад» в браузере: закрыть верхнее окно (WIN), выйти из раздела, вернуться на «Сводку», а с неё свернуть приложение */
function backKey(){
  const e=WIN.top();if(e){WIN.close(e);return true}
  /* справочник встроен в «Питание» вкладкой: «Назад» ведёт к дневнику; на скрытой вкладке он ничего не перехватывает (разбор 5.37, NF02) */
  if(view==='eat'&&$('fref').classList.contains('emb')&&WIN.on('fref')){closeFull('fref');return true}
  if(view==='me'&&meGrp){$('meBack').click();return true}
  /* «Сводка» есть всегда, остальные разделы можно скрыть; «Восстановление» — страница внутри «Тренировок» */
  if(view!=='sum'){show(view==='rec'?'home':'sum');return true}
  return false}
try{const A=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
 if(A){A.addListener('backButton',()=>{if(!backKey())A.minimizeApp?A.minimizeApp():A.exitApp()});A.addListener('appRestoredResult',pickBack)}
 else{/* в браузере держим запасную запись в истории, чтобы «Назад» не выбрасывал из приложения */
  const arm=()=>{try{history.pushState({nf:1},'')}catch(e){}};arm();window.addEventListener('popstate',()=>{if(backKey())arm()})}}catch(e){}
/* возврат со страницы проверки техники: туда, откуда ушёл */
window.addEventListener('pageshow',()=>{let r=null;try{r=JSON.parse(sessionStorage.getItem('nf-ret')||'null');sessionStorage.removeItem('nf-ret')}catch(e){}if(!r||S.active&&$('wo').classList.contains('on'))return;setTimeout(()=>{if(r.v&&r.v!==view)show(r.v);if(r.ex&&EX(r.ex))openEx(r.ex)},80)});

/* ================= ОБЛАКО: синхронизация и ИИ ================= */
const md=t=>esc(t).replace(/^#{1,4}\s*(.+)$/gm,"<b>$1</b>").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");
const SERVER='https://api.nookfit.app';/* адрес сервера аккаунтов */
/* 6.38: прежний адрес того же сервера. Он работает и дальше: на нём версии до 6.38 и адреса MCP, которые люди уже вставили в свой ИИ.
   Записанный в телефоне старый адрес читаем как новый. Новый не открылся (сеть его не пускает) — до перезапуска ходим через старый */
const SERVER_WAS='https://podhod.rufat2005.workers.dev';let srvOld=false;
const srvOrg=u=>u===SERVER_WAS?SERVER:u,srvAt=u=>srvOld&&String(u).startsWith(SERVER+'/')?SERVER_WAS+String(u).slice(SERVER.length):u;
async function srvFetch(url,opt){const p=fetch(srvAt(url),opt);try{return await p}catch(e){const sg=opt&&opt.signal;/* return p: отдаём исходный отказ */if(srvOld||!String(url).startsWith(SERVER+'/')||sg&&sg.aborted||navigator.onLine===false)return p;
 let up=false;const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{up=(await fetch(SERVER_WAS+'/api/app/latest',{cache:'no-store',signal:c.signal})).ok}catch(x){}clearTimeout(t);if(!up)return p;
 srvOld=true;/* запись сама не повторяется: первая могла дойти. Повторит её тот, кто отправлял */return opt&&opt.method&&opt.method!=='GET'?p:fetch(srvAt(url),opt)}}
const GOOGLE_CLIENT_ID='888518041363-r29idjfqropbvfkrnbl9torfhg91o8h1.apps.googleusercontent.com';
const syncOn=()=>!!(S.sync&&S.sync.url&&S.sync.token);
const mcpUrl=()=>apiUrl('/mcp/'+(S.sync.mcp||S.sync.token));
/* ---------- вход через Google ---------- */
async function googleIdToken(){if(window.__gid)return window.__gid();const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SocialLogin;if(!P)throw new Error('Вход через Google работает в приложении на телефоне');
 await P.initialize({google:{webClientId:GOOGLE_CLIENT_ID,skipAuthOnlyAuthorizationAfterSignIn:true}});const r=await P.login({provider:'google',options:{}});const id=r&&r.result&&r.result.idToken;if(!id)throw new Error('Google не вернул подтверждение входа');return id}
const localEmpty=()=>!S.hist.length&&!S.meas.length&&!S.cx.length;
/* 5.55: вход на чистом телефоне. Разделы при первом показе сами создают настройки по умолчанию, и раньше они получали свежую отметку
   правки и при слиянии побеждали настройки аккаунта (пропадали «Цикл», «Близость», тема, напоминания). Пока своих записей нет,
   состояние аккаунта принимается целиком. Метка лежит в S.sync, чтобы пережить вход без связи и перезапуск */
const phoneEmpty=()=>localEmpty()&&!DBS.has(S)&&!(S.devices&&S.devices.length);
const syncTake=()=>S.sync.take==='server'||(S.sync.take==='fresh'&&phoneEmpty());
/* настройки, какими их создаёт само приложение */
function stockSettings(){const cur=S;try{S=hydrate(defaults());const k=S.settings;k.mode='auto';k.hgoals={};lifeMods();cycSet();remState();return clone(k)}finally{S=cur}}
/* объединение при входе: настройки, которые на этом телефоне не меняли, уступают настройкам аккаунта */
function yieldStock(){saveFlush();const D=stockSettings(),k=S.settings;['theme','accent','skin'].forEach(x=>D[x]=k[x]);
 for(const x in k)if(x in D&&JSON.stringify(k[x])===JSON.stringify(D[x])){if(S.fmt)delete S.fmt['s:'+x];if(RV_SET_LOCAL.includes(x))delete k[x]}}
async function googleLogin(){if(!syncUp)await syncGo;let id;try{id=await googleIdToken()}catch(e){const m=String(e&&e.message||e);toast(/cancel|отмен/i.test(m)?'Вход отменён':'Не получилось войти: '+m.slice(0,90));return false}
 let r;try{r=await netJson(SERVER+'/api/auth/google',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:id})},30000)}catch(e){toast('Нет связи с сервером, попробуй позже');return false}
 if(r.status!==200||!r.body||!r.body.token){toast('Сервер не принял вход'+(r.body&&r.body.reason?': '+r.body.reason:''));return false}
 /* 6.27: чьи данные лежат на телефоне. Пока человек не выбрал, что с ними делать, вход не записывается: закрытое окно = вход отменён */
 const b=r.body,was=syncOwner(),me=String((b.user&&b.user.email)||'').toLowerCase(),same=!!(was&&me&&was.email===me),other=!!(was&&me&&!same)&&!phoneEmpty();let how='';
 if(!same&&!phoneEmpty()&&(b.hasState||other)){how=await loginAsk(b,other?was:null);if(!how){try{netJson(SERVER+'/api/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+b.token}},8000).catch(()=>{})}catch(e){}toast('Вход отменён');return false}
  if(other&&how==='server')await phoneWipe();
  /* удаления прежнего человека относятся к его записям: в чужом аккаунте за те же дни лежат другие */
  if(other&&how==='merge'){saveFlush();S.tomb={};S.trash=[];if(S.life&&S.life.cycle)delete S.life.cycle.gone}}
 S.sync={url:SERVER,token:b.token,mcp:b.mcp,user:b.user,base:0,google:true};syncMsg='';if(!S.profile.name&&b.user&&b.user.name)S.profile.name=String(b.user.name).split(' ')[0];
 /* тот же человек вошёл заново: телефон помнит, до какого места дошёл, поэтому обычная синхронизация без вопросов */
 if(same&&!phoneEmpty()){S.sync.base=was.base||0;S.sync.at=was.at||0;if(!S.sync.base)S.dirty=true}persist();
 if(!b.hasState){/* первый вход: всё, что есть на телефоне, становится данными аккаунта; условно, на случай второго телефона */S.sync.base=0;await push();toast(how==='server'?'Вход выполнен, телефон чистый':'Вход выполнен, данные сохранены в аккаунт');if(!S.onb&&typeof onbStart==='function'&&!$('onb').classList.contains('on'))onbStart()}
 else if(same&&!phoneEmpty()){const k=await pull(true);toast(k?'Вход выполнен, данные синхронизированы':'Вход выполнен. '+(syncMsg||'Обновлю облако позже'))}
 else if(phoneEmpty()){S.sync.take='fresh';persist();await pull(true);toast('Вход выполнен, данные загружены из аккаунта')}
 else{if(how==='local')await push(true);else{if(how==='merge'){yieldStock();S.dirty=true}else S.sync.take='server';await pull(true);if(S.sync.take==='server')delete S.sync.take;fixSettings(S)}toast('Вход выполнен')}
 render();return true}
/* last: чьи данные остались на телефоне и до какого места они дошли; по нему вход под другим аккаунтом спрашивает, что делать */
const syncOwner=()=>{const s=S.sync||{},u=s.google&&s.token&&s.user&&s.user.email?{email:s.user.email,name:s.user.name,base:s.base,at:s.at}:s.last;return u&&u.email?Object.assign({},u,{email:String(u.email).toLowerCase()}):null};
async function googleLogout(wipe){if(wipe&&S.dirty&&!S.sync.out){await push();for(let i=0;i<100&&syncBusy;i++)await new Promise(r=>setTimeout(r,100))}
 if(wipe&&S.dirty&&!(await ask('Последние изменения не ушли в облако. Если стереть данные, они пропадут.','Стереть всё равно')))return;
 const last=syncOwner();try{await api('/api/auth/logout',{method:'POST',ms:8000})}catch(e){}clearTimeout(pushT);
 if(wipe)await phoneWipe();S.sync={url:'',token:'',base:0};if(last&&!wipe)S.sync.last=last;syncMsg='';persist();render();toast(wipe?'Ты вышел. Данные с телефона стёрты':'Ты вышел. Данные на телефоне остались');if(wipe&&!S.onb&&typeof onbStart==='function')onbStart()}
const apiUrl=p=>srvOrg(S.sync.url.replace(/\/+$/,''))+p;
/* 6.27: у каждого запроса есть предел ожидания: зависшая связь не держит синхронизацию (ms в opt; состояние до 2 МБ по медленной сети идёт дольше) */
async function netJson(url,opt,ms){const C=new AbortController(),t=setTimeout(()=>C.abort(),ms||60000);try{const r=await srvFetch(url,Object.assign({},opt,{signal:C.signal}));let b=null,text='';try{/* raw: нужен и сам текст ответа (delta.js) */if(opt&&opt.raw){text=await r.text();b=JSON.parse(text)}else b=await r.json()}catch(e){if(C.signal.aborted)throw e}return{status:r.status,body:b,text}}finally{clearTimeout(t)}}
async function api(path,opt={}){return netJson(apiUrl(path),{...opt,headers:{'Authorization':'Bearer '+S.sync.token,'Content-Type':'application/json',...(opt.headers||{})}},opt.ms||(path==='/api/ai'?240000:/^\/api\/(state|versions)/.test(path)?120000:60000))}
function forServer(){saveFlush();const o=clone(S);delete o.sync;delete o.active;delete o.dirty;delete o.photos;delete o._rv;delete o.rev;
 if(S.share.photos&&typeof PH!=='undefined'&&PH.list.length)o.photos=PH.list.slice(-12).map(p=>({id:p.id,date:p.date,pose:p.pose,data:p.small||p.data}));return o}
/* личные разделы и отладка: ИИ получает их только по этим галочкам; [ключ, название, пояснение, раздел должен быть включён, включено по умолчанию] */
const SHARE_X=[['ex','Свои упражнения','упражнения, которые добавил ты или ИИ','',1],['habits','Привычки','полезные и вредные привычки по дням за 30 дней','',1],['mood','Самочувствие','записи настроения и заметки; ИИ может добавлять','mood',0],['cycle','Цикл','периоды, симптомы, отметки по дням; ИИ может дописать историю месячных','cycle',0],['intimN','Близость: ИИ NookFit','дата, время, вид, счёт, оценка и длительность, без заметок; добавляет только с твоего согласия','intim',0],['intimW','Близость: свой ИИ по MCP','все записи раздела вместе с заметками; может добавлять по твоей просьбе','intim',0],['dbg','Журнал отладки','события и ошибки приложения, если ты отправил журнал в облако','',1]];
/* доступ ИИ по группам: у каждого пункта и у группы два тумблера, «Читать» и «Менять» (w_<ключ>); тумблер группы ставит или снимает всё в группе */
const SET_W=[['set_wo','тренировки'],['set_cam','камеры'],['set_voice','голоса'],['set_rem','напоминаний'],['set_look','внешнего вида'],['set_prof','профиля и целей'],['set_food','питания'],['set_life','личных разделов'],['set_dev','устройств']];
const SHARE_RO=['spo2','med','photos','dbg'];
const SHARE_G=[['Тренировки',['hist','plan','ex','inv','set_wo','set_cam','set_voice']],['Здоровье и тело',['meas','steps','sleep','hr','spo2','med','photos','set_dev']],['Питание',['food','set_food']],['Профиль',['profile','set_prof']],['Личное',['habits','mood','cycle','intimN','intimW','set_life']],['Приложение',['set_rem','set_look','dbg']]];
const shX=k=>SHARE_X.find(q=>q[0]===k);
/* строка личного раздела видна, пока раздел включён, и всегда, если доступ к нему почему-то остался: иначе его не снять */
const shVis=k=>{const x=shX(k);if(k==='intimN'&&+S.profile.age>0&&+S.profile.age<18)return false;/* до 18 лет закрыто всегда, norm.js снимает и галочку */return!x||!x[3]||!!(S.settings.mods&&S.settings.mods[x[3]])||!!S.share[k]||!!S.share['w_'+k]};
const shR=k=>{const x=shX(k);return x&&x[4]?S.share[k]!==false:!!S.share[k]};
const shCanW=k=>!SHARE_RO.includes(k);
const shW=k=>!!S.share['w_'+k];
function shSetR(k,v){const x=shX(k);S.share[k]=x&&x[4]?(v?true:false):!!v;if(!v&&shCanW(k))S.share['w_'+k]=false}
function shSetW(k,v){if(!shCanW(k))return;S.share['w_'+k]=!!v;if(v)shSetR(k,true)}
/* один раз: запись по пунктам берёт старое общее «Разрешить ИИ менять данные» (у личных разделов — их галочку) */
const shWd=k=>k.startsWith('set_')||k==='ex'?false:/* свои упражнения: «Менять» включает сам пользователь (Rufat, 23.12) */['mood','cycle','intimN','intimW'].includes(k)?shR(k):S.share.edit!==false;
function shMig(){let ch=0;SHARE_G.forEach(g=>g[1].forEach(k=>{if(shCanW(k)&&S.share['w_'+k]===undefined){S.share['w_'+k]=shWd(k);ch=1}}));if(ch)save()}
/* возврат копии: доступ, который сейчас снят, копия обратно не открывает; снятое в копии тоже остаётся снятым */
function shKeep(from){const o=Object.assign({},from);SHARE_G.forEach(g=>g[1].forEach(k=>{const w='w_'+k,r=shR(k);if(!r)o[k]=false;if(shCanW(k)&&!(r&&(S.share[w]===undefined?shWd(k):S.share[w])))o[w]=false}));if(S.share.edit===false)o.edit=false;return o}
function shareRows(){shMig();const tg=(on,attr,lbl,part)=>`<button class="tg tgs ${on?'on':part?'part':''}" ${attr} aria-label="${lbl}${part?': частично':''}"></button>`;
 const name=k=>SHARE[k]?SHARE[k]:shX(k)?[shX(k)[1],shX(k)[2]]:['⚙ Настройки '+(SET_W.find(q=>q[0]===k)||['',''])[1],''];
 return`<div class="row shcol"><span class="sp"></span><span>Читать</span><span>Менять</span></div>`+SHARE_G.map(([g,K],gi)=>{const L=K.filter(shVis);if(!L.length)return'';const W=L.filter(shCanW);
  return`<div class="row shg"><b class="sp">${g}</b>${tg(L.every(shR),`data-shg="${gi}" data-m="r"`,g+': читать',L.some(shR))}${W.length?tg(W.every(shW),`data-shg="${gi}" data-m="w"`,g+': менять',W.some(shW)):'<span class="tgs0"></span>'}</div>`+
  L.map(k=>{const [n,d]=name(k);return`<div class="srow"><div class="sp">${n}${d?`<div class="mut xs">${d}</div>`:''}</div>${tg(shR(k),`data-share="${k}"`,n+': читать')}${shCanW(k)?tg(shW(k),`data-sharew="${k}"`,n+': менять'):'<span class="tgs0"></span>'}</div>`}).join('')}).join('')+(()=>{const used=new Set(SHARE_G.flatMap(q=>q[1]).concat('edit'));return Object.keys(SHARE).filter(k=>!used.has(k)).map(k=>`<div class="srow"><div class="sp">${SHARE[k][0]}</div>${tg(shR(k),`data-share="${k}"`,SHARE[k][0])}<span class="tgs0"></span></div>`).join('')})()}
const SHARE={hist:['Тренировки и история','упражнения, подходы, веса, пульс на тренировке'],plan:['Комплексы и расписание','твой план на неделю и сообщения тренера'],meas:['Замеры и вес','вес, % жира, обхваты'],profile:['Профиль','возраст, рост, пол, цель'],inv:['Инвентарь и ограничения','оборудование, доступные веса, что беречь'],steps:['Шаги и расстояние','по дням за 2 недели'],sleep:['Сон','длительность и фазы по ночам'],hr:['Пульс','средний, мин., макс., в покое'],spo2:['Кислород в крови',''],food:['Питание','дневник еды: калории, белок, вода'],med:['Травмы и болезни','чувствительные данные; включи, чтобы ИИ учитывал их в плане'],photos:['Фото прогресса','последние 12, уменьшенные: с галочкой хранятся в аккаунте и видны ИИ; выключи, и они удалятся из аккаунта при следующей синхронизации'],edit:['Разрешить ИИ менять данные','создавать комплексы, менять расписание, записывать замеры']};
function keyH(h){return h.ts?String(h.ts):h.date+'|'+h.title}
/* цикл: настройки с телефона, периоды объединяются (ИИ по подключению может дописать историю), удалённые помнятся в gone */
/* 6.27: у периодов, параметров и отметок по дням есть отметки правки: побеждает свежая, удалённое не возвращается, отмеченное заново остаётся */
function cyMerge(sc,lc,sf,lf,tomb){if(!lc)return sc||{};if(!sc)return lc;tomb=tomb||{};const c=rvMergeFields('cy',rvCyc(sc),rvCyc(lc),sf,lf,tomb),gone=[...new Set((lc.gone||[]).concat(sc.gone||[]))],near=(a,b)=>Math.abs((new Date(a)-new Date(b))/864e5)<10;
 const live=p=>{if(!p||!p.s)return false;const t=tomb['cp:'+p.s];return t!=null?(p.mt||0)>t:!gone.includes(p.s)},P=(lc.periods||[]).filter(live);
 (sc.periods||[]).filter(live).forEach(p=>{const i=P.findIndex(q=>near(q.s,p.s));if(i<0){P.push(p);return}const q=P[i],w=(p.mt||0)>(q.mt||0)?p:q,o=w===p?q:p;/* конец берём у проигравшей, только если отметки не спорят: снятый позже конец не возвращаем */P[i]=!w.e&&o.e&&!(o.s===w.s&&(w.mt||0)>(o.mt||0))?Object.assign({},w,{e:o.e}):w});
 c.periods=P.sort((a,b)=>a.s<b.s?-1:1);const g=gone.filter(s=>!P.some(p=>p.s===s));if(g.length)c.gone=g.slice(-200);c.days=rvMergeFields('cd',sc.days,lc.days,sf,lf,tomb);return c}
/* слияние при конфликте: тренировки, еда, замеры и заметки по ключу и отметке правки (rv.js), удалённое не возвращается.
   since: время прошлой удачной синхронизации; conf: сюда попадают записи, изменённые на обоих телефонах */
function merge(server,local,since,conf){const m=clone(server);server=clone(server);local=clone(local);const tomb=rvTombs(server.tomb,local.tomb);m.tomb=tomb;
 /* 6.27: раздел, который есть только на телефоне, не теряется, даже если слияние о нём не знает */
 for(const k in local)if(!(k in m))m[k]=local[k];
 m.hist=rvMergeHist(server.hist,local.hist,tomb,since,conf);
 m.meas=rvMergeMeas(server.meas,local.meas,tomb,since,conf);
 m.fav=[...new Set((server.fav||[]).concat(local.fav||[]))];
 /* 5.29: профиль, настройки, доступ ИИ, расписание по полям; инвентарь и ограничения целиком; комплексы и свои упражнения по id — свежая правка побеждает */
 {const sf=server.fmt||{},lf=local.fmt||{};m.fmt=rvFmt(sf,lf);
  if(server.profile||local.profile)m.profile=rvMergeFields('p',server.profile,local.profile,sf,lf,tomb,since,conf);
  if(server.settings||local.settings)m.settings=rvMergeFields('s',server.settings,local.settings,sf,lf,tomb,since,null,RV_SET_LOCAL);
  if(server.share||local.share)m.share=rvMergeFields('sh',server.share,local.share,sf,lf,tomb,since,null);
  if(server.norms||local.norms)m.norms=rvMergeFields('nl',server.norms,local.norms,sf,lf,tomb,since,null);
  if(server.week||local.week)m.week=rvMergeFields('w',server.week,local.week,sf,lf,tomb,since,null);
  RV_WHOLE.forEach(k=>{if(local[k]!=null&&(lf['S:'+k]||0)>(sf['S:'+k]||0))m[k]=local[k]});
  /* 6.27: сохранённые планы по id, раскладка по страницам */
  {const a=(server.settings||{}).plans,b=(local.settings||{}).plans;if(Array.isArray(a)||Array.isArray(b))m.settings.plans=rvMergeObjs('pl',a,b,o=>o.id,tomb,since,null)}
  if(server.layout||local.layout)m.layout=rvMergeFields('ly',rvLay(server.layout),rvLay(local.layout),sf,lf,tomb,since,null);
  if(server.cx||local.cx)m.cx=rvMergeObjs('c',server.cx,local.cx,o=>o.id,tomb,since,conf)}
 /* питание: дни и записи объединяются, ничего не теряется */
 {const sf=server.food||{},lf=local.food||{};const days={},FI=rvMergeFood(sf.days,lf.days,tomb,since,conf);for(const d in FI)(days[d]=days[d]||{items:[],water:0}).items=FI[d];for(const src of [sf.days||{},lf.days||{}])for(const d in src){const x=src[d],y=days[d]||(days[d]={items:[],water:0});y.water=Math.max(y.water||0,x.water||0);if(x.wl){const del=new Set((y.wlx||[]).concat(x.wlx||[])),W=new Map();(y.wl||[]).concat(x.wl).forEach(q=>{if(!del.has(q.id))W.set(q.id,q)});y.wl=[...W.values()].sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);if(del.size)y.wlx=[...del].slice(-300);(y._w0=y._w0||[]).push(+x.w0||0)}
   if(x.skip)y.skip=[...new Set((y.skip||[]).concat(x.skip))];for(const k in x)if(!(k in y)&&!['wlx','w0'].includes(k))y[k]=x[k]}
  /* вода записями: старое количество без времени берём меньшее (его можно только уменьшить), итог = оно + записи */
  for(const d in days){const y=days[d];if(y.wl){y.w0=Math.min(...(y._w0||[0]));y.water=Math.round(y.w0+y.wl.reduce((s,q)=>s+(+q.ml||0),0))}delete y._w0}
  /* снимок еды: убранный человеком не возвращается, иначе побеждает более поздняя отметка сервера (посчитан, расчёт отменён), без отметок — посчитанный */
  const sn=new Map(),rk={wait:1,done:2,del:3};for(const q of (sf.snaps||[]).concat(lf.snaps||[])){const o=sn.get(q.id);if(!o||(o.st!=='del'&&(q.st==='del'||((q.mt||0)-(o.mt||0)||(rk[q.st]||0)-(rk[o.st]||0))>0)))sn.set(q.id,q)}
  if(server.food||local.food)m.food={days,goals:rvMergeFields('fg',sf.goals,lf.goals,server.fmt,local.fmt,tomb,since,null),fav:(lf.fav&&lf.fav.length?lf.fav:sf.fav)||[],star:rvMergeObjs('fs',(sf.star||[]).filter(x=>!(x&&x.ai&&(lf.aiSeen||[]).includes(x.id)&&!(lf.star||[]).some(q=>q&&q.id===x.id)))/* добавленное ИИ и уже убранное здесь не возвращаем */,lf.star,o=>o.n&&(o.t||'')+'|'+rvLow(o.n),tomb,since,null),meals:rvMergeObjs('fm',sf.meals,lf.meals,o=>o.id,tomb,since,null),snaps:[...sn.values()]};
  if(sf.favHide||lf.favHide)m.food.favHide=[...new Set((sf.favHide||[]).concat(lf.favHide||[]))];
  /* остальное из «Питания»; _sf2 (разовая правка старых записей) не переносим: пусть пройдёт и по записям с другого телефона */
  for(const src of [sf,lf])for(const k in src)if(!(k in m.food)&&k!=='_sf2')m.food[k]=src[k]}
 /* устройства, добавленные на разных телефонах, складываются (раньше оставался только список с сервера) */
 if(Array.isArray(server.devices)||Array.isArray(local.devices))m.devices=rvMergeObjs('dv',server.devices,local.devices,o=>o.id,tomb,since,null);
 m.custom=rvMergeObjs('x',server.custom,local.custom,o=>o.id,tomb,since,conf);
 if(Array.isArray(server.dated)||Array.isArray(local.dated))m.dated=rvMergeObjs('dp',server.dated,local.dated,o=>o.id,tomb,since,null);
 {const sl=server.life||{},ll=local.life||{};if(server.life||local.life){const un=(a,b,t)=>{return rvMergeObjs(t,a,b,o=>o.id,tomb,since,null).sort((p,q)=>((p.d||'')+(p.t||''))<((q.d||'')+(q.t||''))?-1:1)};m.life=Object.assign({},ll,sl,{mood:un(sl.mood,ll.mood,'lm'),intim:un(sl.intim,ll.intim,'li'),cycle:cyMerge(sl.cycle,ll.cycle,server.fmt,local.fmt,tomb)})}}
 {const N=rvMergeNotes(server,local,tomb);m.notes=N.notes;m.nmt=N.nmt}
 /* корзина: удалённое за 30 дней с обоих телефонов; очищенное на одном (trashCl) со второго не возвращается */
 {const cl=Math.max(server.trashCl||0,local.trashCl||0);if(cl)m.trashCl=cl}
 if(server.trash||local.trash){const M=new Map();(server.trash||[]).concat(local.trash||[]).forEach(x=>{if(x&&x.id){const o=M.get(x.id);if(!o||(x.at||0)>(o.at||0))M.set(x.id,x)}});m.trash=[...M.values()].filter(x=>x.at>Math.max(Date.now()-30*864e5,m.trashCl||0)).sort((a,b)=>b.at-a.at).slice(0,200)}
 if(server.woFix||local.woFix)m.woFix={...(server.woFix||{}),...(local.woFix||{})};
 /* удалённые замеры из сторонних данных помнятся на всех телефонах */
 if(server.measX||local.measX)m.measX={...(server.measX||{}),...(local.measX||{})};
 /* журнал отладки: берём более свежий, иначе при слиянии только что отправленный терялся */
 if(local.dbgLog&&(local.dbgLog.ts||0)>((server.dbgLog||{}).ts||0))m.dbgLog=local.dbgLog;
 /* 6.27: названия удалённых своих упражнений нужны истории; «отмечено как свежая» — по мышцам, позднее побеждает */
 if(server.gone||local.gone)m.gone={...(local.gone||{}),...(server.gone||{})};
 {const a=server.recOv||{},b=local.recOv||{},o=m.recOv=Object.assign({},a);for(const k in b)if(!(o[k]>=b[k]))o[k]=b[k]}
 m.flags={...(local.flags||{}),...(server.flags||{})};{const a=(server.flags||{}).ach,b=(local.flags||{}).ach;if(a||b)m.flags.ach=[...new Set((a||[]).concat(b||[]))]}
 if(server.health||local.health)m.health=rvHealth2(server.health,local.health);
 return m}
/* dirty: принятое состояние ещё не отправлено (слияние с правками телефона) — признак и новый номер правки пишутся сразу, до записи на диск (отчёт 5.26, п. 1) */
/* take: облако принимается целиком по выбору при входе ('server') или на чистый телефон ('fresh') */
function adopt(st,updated,dirty,take){storeBack();const h0=S.health,own=S.settings||{},of=S.fmt||{},cf=st.fmt||{},first=!S.sync.base,D=take==='server'?stockSettings():null,keep={sync:S.sync,active:S.active,_rv:S._rv,rev:S.rev};S=Object.assign(defaults(),st,keep);
 /* прямые замеры, ещё не ушедшие в облако, и поминутный пульс (он только на телефоне) остаются */
 if(!take)S.health=rvHealth(S.health,h0);srcKeep(h0);S.onb=true;fixSettings(S);if(take!=='fresh')setKeep(own,of,cf,D,first);
 if(hlGap){hlGap=false;if(!take&&!S.health.on&&!S.health.last&&typeof hrOwnApply==='function')setTimeout(()=>hrOwnApply(true),0)}
 normMark();try{rvTrack(S,'base')}catch(e){}S.sync.base=updated;S.updated=updated;
 if(dirty){S.dirty=true;S.rev=(S.rev||0)+1}else{S.dirty=false;S.sync.at=Date.now()}
 try{persist()}catch(e){}}
/* 6.27: настройки этого телефона (браслет, камера, окно; RV_SET_LOCAL) облако не меняет. В облако они уходят (для копии и нового телефона),
   но другой телефон их не берёт. Исключение: значение, которое поменял ИИ, у него свежая отметка правки.
   D: стандартные настройки (при «Взять из аккаунта» своё остаётся, только если его здесь меняли); first: самая первая синхронизация */
function setKeep(own,of,cf,D,first){const k=S.settings;RV_SET_LOCAL.forEach(x=>{if((cf['s:'+x]||0)>(of['s:'+x]||0))return;
 if(x in own&&!(D&&JSON.stringify(own[x])===JSON.stringify(D[x])))k[x]=own[x];else if(!first&&!D)delete k[x]})}
/* Пока открыта форма или редактор комплекса, состояние из облака не подменяется: форма держит ссылки на записи, и правка ушла бы
   в старую копию или в соседнюю запись (отчёт 5.44, R1 и R2). Облако применяется сразу после закрытия, обычным слиянием */
let pullWait=false;
function syncHold(){return $('sheet').classList.contains('on')&&!$('sheetIn').querySelector('[data-nohold]')/* окно без полей (отправка фото): терять в нём нечего */||$('cxe').classList.contains('on')}
function syncSoon(){if(pullWait)setTimeout(()=>{if(pullWait&&!syncHold())pull()},400)}
let pushT=null,syncBusy=false,syncMsg='',pushAgain=false,syncConf=[];
/* 6.27: первая синхронизация только после загрузки всех скриптов (слияние дополняют поздние файлы) и чтения IndexedDB.
   Кто пришёл раньше (возврат на экран, правка, вход), ждёт. syncStart зовёт последний скрипт в index.html */
let syncUp=false,syncGoR;const syncGo=new Promise(r=>syncGoR=r);
function syncStart(){const go=()=>{if(syncUp)return;normMark();try{if(!localStorage.getItem('nf-rv27')){if(S.dirty){rvFirst(S);persist()}localStorage.setItem('nf-rv27','1')}}catch(e){}syncUp=true;syncGoR();pull()};storeReady.then(go,go)}
/* облако не принимает вход (401) или данные не помещаются (413): повторять отправку после каждой правки незачем. Почему стоим, видно на «Сводке» и в «Облако и ИИ» (sync.js).
   Вход проверяем одним чтением при открытии приложения; большую копию пробуем снова, когда она уменьшилась, через сутки или по кнопке */
const syncOutMsg=()=>S.sync.google?'Нужно войти заново':'Неверный токен',SYNC_BIG='Данных слишком много для облака';
function syncOut(){syncMsg=syncOutMsg();if(!S.sync.out){S.sync.out=Date.now();persist()}}
const syncBigNow=n=>{const b=S.sync.big;return!!b&&n>b.max&&Date.now()-b.at<864e5};
function schedulePush(){if(!syncOn())return;clearTimeout(pushT);pushT=setTimeout(()=>push(),2500)}
const hm=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
/* очередь отправки (5.21): у каждой правки номер S.rev. Сервер подтверждает именно отправленный номер;
   если за время отправки появилась новая правка, она уходит сразу следом. Запись на сервере условная (base), при 409 слияние и повтор */
async function push(force,tries){if(!syncUp)await syncGo;if(!syncOn())return;if(S.sync.out){syncOut();updSync();return}if(!force&&syncTake())return pull();if(syncBusy){pushAgain=true;return}syncBusy=true;pushAgain=false;const rev=S.rev||0;tries=tries||0;let again=false;
 const tk=S.sync.token;try{const j=JSON.stringify(forServer()),r=syncBigNow(j.length)?{status:413}:await dtPush(j,force);/* отличиями или целиком (delta.js) */
  /* пока ждали ответ, вошли под другим аккаунтом или вышли: этот ответ уже ни к чему */if(S.sync.token!==tk){setTimeout(()=>{if(S.dirty)push()},0);return}
  if(r.status===409&&syncHold()){pullWait=true;syncMsg='Обновлю облако, когда закроешь окно'}
  else if(r.status===409&&r.body&&r.body.state){adopt(mergeAll(r.body.state,forServer(),S.sync.at||0,syncConf),r.body.updated,true);dtKeep(r.body.updated,r.text);
   if(tries<4)again=true;else{syncMsg='Облако занято, повторю позже';clearTimeout(pushT);pushT=setTimeout(()=>{if(S.dirty)push()},20000)}}
  else if(r.status===200){S.sync.base=r.body.updated;dtKeep(r.body.updated,r.body.dt?j:'');S.sync.at=Date.now();delete S.sync.big;/* сколько места занято в облаке, % (acc.js) */S.sync.fill=+r.body.fill||0;
   if((S.rev||0)===rev){S.dirty=false;syncMsg='Синхронизировано '+hm(Date.now())}else{S.dirty=true;pushAgain=true;syncMsg='Сохраняю…'}persist()}
  else if(r.status===401)syncOut();
  else if(r.status===413){syncMsg=SYNC_BIG;if('body' in r){S.sync.big={max:Math.min(+(r.body||{}).max||j.length,j.length-1),at:Date.now()};persist()}}
  else syncMsg='Ошибка сервера '+r.status+(r.body&&r.body.message?': '+String(r.body.message).slice(0,80):'')}
 catch(e){syncMsg='Нет связи с сервером';try{if(typeof dbgLog==='function')dbgLog('сервер','push не вышел: '+String(e&&e.message||e).slice(0,120)+(navigator.onLine===false?' (телефон без сети)':''))}catch(x){}clearTimeout(pushT);pushT=setTimeout(()=>{if(S.dirty&&!document.hidden)push()},45000)}
 finally{syncBusy=false}
 updSync();
 if(again){render();return push(false,tries+1)}
 if(pushAgain&&S.dirty){pushAgain=false;return push()}
 if(syncConf.length)confSheet()}
/* одна и та же запись изменена на двух телефонах: выбрать, какую оставить (по умолчанию осталась более свежая) */
const CONF_T={h:'Тренировка',f:'Запись еды',m:'Замер',c:'Комплекс',x:'Своё упражнение',p:'Профиль'};
const PROF_N={name:'имя',age:'возраст',height:'рост',sex:'пол',goal:'цель',freq:'тренировок в неделю',equip:'оборудование',place:'место тренировок'};
function confDesc(t,x){if(!x)return'удалено';if(t==='p')return String(Array.isArray(x.v)?x.v.join(', '):x.v);if(t==='f')return(x.i.n||'Еда')+' · '+(x.i.kcal||0)+' ккал · '+dshort(x.d);
 if(t==='h')return Math.round((x.dur||0)/60)+' мин · '+(x.ex||[]).reduce((q,e)=>q+((e.sets||[]).length),0)+' подх.'+(x.kcal?' · '+x.kcal+' ккал':'');
 if(t==='m')return Object.entries(x).filter(([k])=>!['date','mt','src'].includes(k)).map(([k,v])=>k+' '+v).join(', ');
 if(t==='c')return(x.name||'')+' · упражнений '+((x.items||[]).length);if(t==='x')return x.n||'';return''}
function confApply(c,x){x=clone(x);const now=Date.now();
 if(c.t==='p'){S.profile[c.k]=x.v;S.fmt=S.fmt||{};S.fmt['p:'+c.k]=now;return}
 if(c.t==='f'){const D=(S.food&&S.food.days)||{};for(const d in D)if(D[d].items)D[d].items=D[d].items.filter(q=>q.id!==c.k);x.i.mt=now;const y=foodDay(x.d);y.items.push(x.i);y.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);return}
 x.mt=now;const L={h:S.hist,m:S.meas,c:S.cx,x:S.custom}[c.t]||[];const key={h:rvIdH,m:o=>o.date,c:o=>o.id,x:o=>o.id}[c.t];const i=L.findIndex(o=>key(o)===c.k);if(i>=0)L[i]=x;else L.push(x)}
function confSheet(){if(!syncConf.length||document.getElementById('sheet')&&document.getElementById('sheet').classList.contains('on'))return;const c=syncConf.shift();const T=CONF_T[c.t]||'Запись';
 const nm=c.t==='h'?(c.mine.title||'')+' · '+dshort(c.mine.date):c.t==='m'?dshort(c.k):c.t==='p'?(PROF_N[c.k]||c.k):'';
 const btn=(w,lbl,x)=>`<button class="btn ${c.win===w?'':'sec'}" data-cf="${w}" style="margin-top:10px;text-align:left"><b>${lbl}</b> · ${x&&x.mt?hm(x.mt):''}<div class="xs">${esc(confDesc(c.t,x))}</div></button>`;
 sheet(`<h2>${T}: правка на двух телефонах</h2><div class="mut sm">${esc(nm)} Выбери, что оставить.</div>${btn('mine','Моя',c.mine)}${btn('cloud','Облако',c.cloud)}`,el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-cf]');if(!b)return;closeSheet();
  if(b.dataset.cf!==c.win){confApply(c,b.dataset.cf==='mine'?c.mine:c.cloud);save();render();toast('Оставлено: '+(b.dataset.cf==='mine'?'моя':'облако'))}
  setTimeout(confSheet,300)}))}
/* состояние синхронизации — ошибка? (по последнему сообщению; нужно жесту «потянуть вниз», разбор 5.37 NF01) */
function syncBad(){return/Ошибка|Нет связи|Неверный|Нужно войти|занято|слишком много/i.test(syncMsg||'')}
/* pull отвечает true, если облако прочитано (и при необходимости записано), false при ошибке */
async function pull(now,n){if(!syncUp)await syncGo;if(!syncOn())return false;saveFlush();pullWait=false;
 const tk=S.sync.token;try{const r=await dtPull();if(S.sync.token!==tk)return false;if(r.status!==200){if(r.status===401)syncOut();else syncMsg='Ошибка сервера '+r.status;updSync();return false}
  if(S.sync.out){delete S.sync.out;persist()}const {state,updated}=r.body;if(syncBad()||/…$|закроешь окно$/.test(syncMsg||''))syncMsg='';
  /* пустой аккаунт: обычная условная запись с base=0; если другой телефон успел первым, придёт 409 и слияние (п. 4) */
  if(!state&&!r.body.same){S.sync.base=0;delete S.sync.take;await push();return!syncBad()}
  /* идёт отправка: ждём её итога и читаем заново, иначе «Обновлено» показывалось до ответа сервера (R5) */
  if(syncBusy){for(let i=0;i<150&&syncBusy;i++)await new Promise(r=>setTimeout(r,100));if(syncBusy||syncBad()||(n||0)>=2)return false;return pull(now,(n||0)+1)}
  if(!now&&updated>(S.sync.base||0)&&syncHold()){pullWait=true;syncMsg='Обновлю, когда закроешь окно';updSync();return false}
  if(updated>(S.sync.base||0)){const take=syncTake()&&S.sync.take;if(S.sync.take)delete S.sync.take;if(S.dirty&&!take){const m=mergeAll(state,forServer(),S.sync.at||0,syncConf);adopt(m,updated,true);dtKeep(updated,r.text);await push()}else{adopt(state,updated,false,take);dtKeep(updated,r.text)}applyTheme();render();if(take)setupRemind();
   if(S.coachNote&&S.coachNote.ts>(S.flags.noteSeen||0)){S.flags.noteSeen=S.coachNote.ts;persist();toast('✦ Новое сообщение от тренера')}}
  else if(S.dirty)await push();
  syncMsg=syncMsg||'Синхронизировано';updSync();return!syncBad()}catch(e){syncMsg='Нет связи с сервером';try{if(typeof dbgLog==='function')dbgLog('сервер','pull не вышел: '+String(e&&e.message||e).slice(0,120)+(navigator.onLine===false?' (телефон без сети)':''))}catch(x){}}updSync();return false}
function updSync(){const e=$('syncStatus');if(e)e.textContent=syncMsg||(syncOn()?'Подключено':'Не подключено');try{bkStatus();syncCards()}catch(x){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pull()});

function renderCloud(){const on=syncOn();try{bkStatus()}catch(e){}const box=$('cloudBox');if(!box)return;
 box.innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Облако и ИИ</h2><span class="pill ${on?'acc':''}" id="syncStatus">${esc(syncMsg||(on?'Подключено':'Не подключено'))}</span></div>
 <div class="mut sm" style="margin-top:6px">Аккаунт хранит на сервере копию всех твоих данных (кроме фото прогресса без галочки) и переносит их на новый телефон. Отдельно ты решаешь, что из этого видит твой ИИ по MCP. <button class="won" id="ppLink" style="color:var(--acc);text-decoration:underline">Конфиденциальность</button></div>
 ${S.sync.google?`<div class="row" style="margin-top:12px"><div style="width:40px;height:40px;border-radius:20px;background:var(--acc);color:#111;display:grid;place-items:center;font-weight:800">${esc(((S.sync.user&&(S.sync.user.name||S.sync.user.email))||'?')[0].toUpperCase())}</div><div class="sp"><b>${esc((S.sync.user&&S.sync.user.name)||'Аккаунт Google')}</b><div class="mut xs" id="accMail">${esc((S.sync.user&&S.sync.user.email)||'')}</div></div></div>
  <div class="grid2" style="margin-top:12px"><button class="btn" id="cNow">Синхр. сейчас</button><button class="btn sec" id="gOut">Выйти</button></div>`
 :`${on?'':`<button class="btn" id="gIn" style="margin-top:12px">Войти через Google</button>`}
  <details style="margin-top:12px" ${on?'open':''}><summary class="mut sm" style="cursor:pointer">Дополнительно: свой сервер</summary>
  <label class="f">Адрес сервера</label><input id="cUrl" placeholder="https://api.nookfit.app" value="${esc(S.sync.url?apiUrl(''):'')}" autocapitalize="off" autocorrect="off">
  <label class="f">Секретный токен</label><input id="cTok" type="password" value="${esc(S.sync.token)}" autocapitalize="off" autocorrect="off">
  <div class="grid2" style="margin-top:12px"><button class="btn sec" id="cSave">${on?'Сохранить':'Подключить'}</button><button class="btn sec" id="cNow" ${on?'':'disabled'}>Синхр. сейчас</button></div>${on?'<button class="btn out" id="gIn" style="margin-top:10px">Перейти на вход через Google</button>':''}</details>`}
 ${on?`<button class="btn sec" id="aiEdBtn" style="margin-top:12px">Правки ИИ</button>`:''}${on?`<h3 style="margin-top:16px">Доступ ИИ</h3><div class="mut xs">Выключенное не получит и не поменяет ни твой ИИ по MCP, ни ИИ NookFit. Сами эти доступы ИИ не меняет никогда. Копия в аккаунте при этом остаётся полной: убрать данные с сервера можно только удалением аккаунта.</div>${shareRows()}`:''}
 ${on?`<div class="tip" style="word-break:break-all">Адрес MCP для твоего ИИ-ассистента (в его настройках: добавить свой коннектор или MCP-сервер):<br><b>${esc(mcpUrl())}</b></div><button class="btn sec s" id="cCopy" style="margin-top:8px">Скопировать адрес MCP</button>${S.sync.google?`<div class="mut xs" style="margin-top:8px">Адрес MCP работает как пароль к твоим данным: не публикуй его. Если он куда-то утёк, смени.</div><button class="btn sec s" id="cRot" style="margin-top:8px">Сменить адрес MCP</button><div class="mut xs" style="margin-top:8px">Удалить аккаунт можно в «Аккаунт» → «Данные».</div>`:''}`:''}`;
 if($('gIn'))$('gIn').onclick=async()=>{if(await googleLogin())renderCloud()};
 if($('gOut'))$('gOut').onclick=logoutSheet;try{syncCards()}catch(e){}
 if($('cRot'))$('cRot').onclick=async()=>{if(!(await ask('Сменить адрес MCP? Старый перестанет работать, в настройках ИИ нужно будет вставить новый.','Сменить')))return;const r=await api('/api/mcp/rotate',{method:'POST'});if(r.status===200){S.sync.mcp=r.body.mcp;persist();renderCloud();toast('Адрес MCP сменён')}else toast('Не получилось, попробуй позже')};
 box.querySelectorAll('[data-share],[data-sharew],[data-shg]').forEach(b=>b.onclick=()=>{let msg;if(b.dataset.shg!=null){const [g,K]=SHARE_G[+b.dataset.shg],L=K.filter(shVis);if(b.dataset.m==='r'){/* группа видна как «частично», нажатие включает всё (правило 20.12) */const v=!L.every(shR);L.forEach(k=>shSetR(k,v));msg=g+': '+(v?'ИИ читает всё':'ИИ ничего не читает')}else{const W=L.filter(shCanW),v=!W.every(shW);W.forEach(k=>shSetW(k,v));msg=g+': '+(v?'ИИ может менять всё':'ИИ ничего не меняет')}}
  else if(b.dataset.sharew){const k=b.dataset.sharew,v=!shW(k);shSetW(k,v);msg=v?'ИИ может менять':'ИИ не меняет'}else{const k=b.dataset.share,v=!shR(k);shSetR(k,v);msg=v?'ИИ видит':'скрыто от ИИ'}save();renderCloud();toast(msg)});
 if($('cSave'))$('cSave').onclick=async()=>{S.sync.url=$('cUrl').value.trim();S.sync.token=$('cTok').value.trim();if(S.sync.url&&!/^https:\/\//.test(S.sync.url)){toast('Адрес должен начинаться с https://');return}
  S.sync.base=0;delete S.sync.out;delete S.sync.big;delete S.sync.mcp;if(phoneEmpty())S.sync.take='fresh';else yieldStock();persist();syncMsg='Подключаю…';renderCloud();await pull(true);renderCloud()};
 $('cNow').onclick=async()=>{delete S.sync.big;syncMsg='Синхронизирую…';updSync();await pull();if(S.dirty)await push();renderCloud()};
 if($('cCopy'))$('cCopy').onclick=async()=>{try{await navigator.clipboard.writeText(mcpUrl());toast('Скопировано')}catch(e){toast('Не получилось скопировать, выдели адрес вручную')}}}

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
/* 4.1.1: оформление по умолчанию «Песок мягкий» (один раз, потом выбор пользователя не трогаем) */
function skinOnce(){const k=S.settings;if(k.mode)return;k.mode=S.flags.skin48||S.flags.skin411?(k.theme==='dark'&&S.flags.skin48?'dark':'light'):'auto';S.flags.skin411=1;S.flags.skin48=1;persist()}
skinOnce();
/* после старта сверяемся с IndexedDB: если там данные новее (или localStorage пуст/переполнен), берём их */
const storeReady=DBS.ready.then(async ok=>{let idb=null,mark=null;try{mark=localStorage.getItem('podhod-idb')}catch(e){}
 const read=async()=>{try{idb=JSON.parse(await DBS.get('state'))}catch(e){}};if(ok)await read();
 /* 6.28: метка есть, значит, данные лежат только в базе, а она не прочиталась. Пустое состояние поверх не пишем: ещё одна попытка, потом вопрос человеку.
    Записи state в базе и правда нет (систему очистили) — беречь нечего, работаем как обычно */
 if(mark&&!idb){if(ok){await new Promise(r=>setTimeout(r,300));await read()}if(!idb){const ks=ok?await DBS.tx('readonly',s=>s.getAllKeys()):null;if(!Array.isArray(ks)||ks.includes('state')){storeLostShow(ok);return}}}
 if(ok){
  if(idb&&(BOOT_EMPTY||mark||(idb.updated||0)>(S.updated||0))){if(idb.onb==null)idb.onb=true;S=hydrate(idb);skinOnce();applyTheme();render()}}
 storeUp=true;persist()});
applyTheme();if(S.settings.remind.on)setupRemind(true);

render();
if(S.active&&S.active.date===today())openWorkout();

document.addEventListener('change',e=>{if(e.target&&e.target.id==='stWarmSel'){bkWarmSet(e.target.value);if(!bike.run&&!bike.paused)try{setBikeMode(bike.mode)}catch(x){}toast(+e.target.value?'Разминка и заминка по '+e.target.value+' мин':'Кардио без разминки и заминки')}});
