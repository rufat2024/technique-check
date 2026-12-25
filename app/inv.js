/* ===== Инвентарь: что есть, какие веса можно собрать, ограничения ===== */
const INV_DEF={dbHandle:2,dbCount:2,bbBar:5,plates:[{w:5,n:4},{w:2.5,n:4},{w:1.25,n:4}],dbFixed:[],kb:[],incline:true,note:''};
/* травмы и болезни: что помечать и не ставить в автоплан */
const LIMITS={knee:['Колени',/выпрыг|присед|выпад|прыж|прыг|зашагив|пистолет|разгибание (одной )?ног|б[её]рпи|скалолаз/i],back:['Поясница',/станов(ая|ой|ую)|наклон.*(штанг|гантел)|гудмор|в наклоне|гиперэкст|мах.*гир|скручивани.*с весом|тяга штанги обратным|т-тяга|мельниц|турецк|гир.*над головой/i],hernia:['Грыжа позвоночника',/станов(ая|ой|ую)|присед.*(штанг|плеч)|жим.*стоя|гудмор|в наклоне|прыж|прыг|мах.*гир|подъ[её]м.*ног|скручив/i],shoulder:['Плечи',/отжиман|боков.*планк|планк.*боков|жим.*(сто|сид|над голов|арнольд|вверх)|из-за головы|отжимания на брус|протяжк(?!.*между ног)|подтягивани[ея](?! колен)|разведени.*сто|махи.*(сторон|впер[её]д)|к подбородку|кубинск|выкат/i],elbow:['Локти',/французск|разгибани.*(рук|из-за)|отжимания на брус|узким хват/i],wrist:['Запястья',/отжиман|планк|стойка на рук|сгибани.*запяст/i],neck:['Шея',/шраг|из-за головы|мост/i],bp:['Высокое давление',/прыж|прыг|выпрыг|б[её]рпи|вниз головой|ног.*на (возвышени|скамь)|(?<!по)станов|спринт|интервал|планк|стульчик|удержани|скалолаз|паук|супермен|дворник|скакалк|сжатие ладоней/i],heart:['Сердце',/берпи|выпрыг|прыж|прыг|спринт|интервал|скалолаз/i],joints:['Суставы, большой вес тела',/выпрыг|прыж|прыг|б[её]рпи|бег(?!ов)|скакал/i]};
function fixMed(s){s.med=Object.assign({limits:[],note:''},s.med||{});if(s.inv&&s.inv.limits){if(!s.med.limits.length)s.med.limits=s.inv.limits;delete s.inv.limits}return s.med}
/* новый пользователь: ничего не приписываем, блины и гантели он указывает сам */
const INV_NEW={dbHandle:0,dbCount:2,bbBar:0,plates:[],dbFixed:[],kb:[],incline:false,note:''};
function fixInv(s){s.inv=Object.assign({},JSON.parse(JSON.stringify(s.inv?INV_DEF:INV_NEW)),s.inv||{});if(!Array.isArray(s.inv.plates))s.inv.plates=JSON.parse(JSON.stringify(INV_DEF.plates));fixMed(s);return s.inv}
/* все веса, которые собираются из грифа и блинов; per = на сколько снарядов делим блины */
function invCombos(base,per){const set=new Set([base]);S.inv.plates.forEach(p=>{const k=Math.floor((p.n||0)/(2*per));if(!k||!(p.w>0))return;[...set].forEach(v=>{for(let i=1;i<=k;i++)set.add(+(v+2*i*p.w).toFixed(2))})});return[...set].sort((a,b)=>a-b)}
function invOptions(E){const o=invOptions0(E);/* инвентарь не описан (ни блинов, ни готовых весов): считаем, что вариантов не знаем */return o&&o.some(v=>v>0)?o:null}
function invOptions0(E){const eq=S.profile.equip,I=S.inv;if(!E||!E.eq)return null;/* в зале веса любые: домашние блины не ограничивают */if(placeNow()==='gym')return null;
 if(E.eq.includes('bb')||E.eq.includes('ez'))return eq.includes('bb')||eq.includes('ez')?invCombos(I.bbBar||0,1):null;
 if(E.eq.includes('db')){if(!eq.includes('db'))return null;const hasPl=(I.plates||[]).some(p=>p.w>0&&p.n>0);/* блинов нет, есть цельные гантели: пустой гриф весом не считаем */const a=(hasPl||!(I.dbFixed||[]).length?invCombos(I.dbHandle||0,/* одна гантель: все блины на неё */(E.one?1:I.dbCount)||1):[]).concat(I.dbFixed||[]);return[...new Set(a)].sort((x,y)=>x-y)}
 if(E.eq.includes('kb'))return(I.kb||[]).length?I.kb.slice().sort((x,y)=>x-y):null;return null}
/* стартовый вес для упражнения со снарядом, которого ещё нет в истории. 6.28: ориентир от человека (доля веса тела по опыту, у женщин меньше), а из инвентаря берётся ближайший не тяжелее.
   Раньше бралась доля от списка весов: у новичка с большим набором блинов жим начинался с 42,5 кг. Штанга целиком, гантель и гиря по одной */
const BIG_M=['quads','hams','glutes','lats','chest','lowback'];
function invRef(E,lv){const q=E.eq||[],big=BIG_M.includes(E.m[0]),bb=q.includes('bb')||q.includes('ez'),f=S.profile.sex==='f',w=Math.min(100,Math.max(45,curWeight()||(f?60:75))),l=Math.min(3,Math.max(1,lv||1))-1;
 return w*(bb?(big?[.25,.4,.55]:[.12,.2,.27]):(big?[.09,.15,.2]:[.045,.08,.11]))[l]*(f?.7:1)*(bb?1:q.includes('kb')?1.6:E.one&&!perSide(E)?1.5:1)}
function invStart(E,lv){if(E&&E.asst)return asstStart();const q=(E&&E.eq)||[];if(q.includes('none')&&q.includes('db')&&!S.profile.equip.includes('db'))return 0;/* можно и без гантелей */
 const o=(invOptions(E)||[]).filter(v=>v>0);if(o.length){const r=invRef(E,lv),lo=o.filter(v=>v<=r*1.1);return lo.length?lo[lo.length-1]:o[0]}
 /* веса не описаны: осторожный старт, человек поправит под свои снаряды */if(E.w0!=null)return E.w0;const big=BIG_M.includes(E.m[0]),bb=q.includes('bb')||q.includes('ez'),b=bb?(big?20:10):q.includes('db')?(big?6:3):q.includes('kb')?8:0;if(!b||!big||(lv||1)<2)return b;const st=bb?2.5:q.includes('kb')?4:1;return Math.max(b,Math.round(invRef(E,lv)/st)*st)}
function invNext(E,w,dir){const o=invOptions(E);if(!o||o.length<2)return null;if(dir>0){const n=o.find(v=>v>w+.01);return n==null?{max:true,v:o[o.length-1]}:{v:n}}const r=o.filter(v=>v<w-.01);return{v:r.length?r[r.length-1]:0}}
/* вес из готовой программы подгоняем под то, что реально собрать из инвентаря (ближайший не тяжелее) */
function invSnap(E,w){if(!(w>0))return w;const o=(invOptions(E)||[]).filter(v=>v>0);/* один вес в инвентаре (пара гантелей по 3 кг) тоже ограничение: 16 кг из программы с ними не собрать */if(!o.length)return w;const lo=o.filter(v=>v<=w+.01);return lo.length?lo[lo.length-1]:o[0]}
function invMissing(items){const eq=S.profile.equip;const miss=new Set();items.forEach(i=>{const E=EX(i.ex);eqNeed(E).forEach(x=>{if(!eq.includes(x))miss.add(EQUIP[x])});if(E.mc&&eq.includes('mach')&&!machOk(E))miss.add(MACH[E.mc])});return[...miss]}
/* 6.28: упражнения с той же нагрузкой, которых по названию и мышцам не узнать.
   back (и грыжа): вес на плечах или над головой, наклон, рывок или поворот со снарядом; hernia: подъёмы корпуса с полным сгибанием спины; elbow: вес на согнутый локоть за головой, у лица или весь свой вес */
const LIM_ID={back:new Set(['standpress','x_barbell_shoulder_press','x_seated_barbell_military_press','x_two_arm_kettlebell_military_press','x_push_press','x_one_arm_kettlebell_push_press','x_double_kettlebell_push_press','x_one_arm_kettlebell_clean_and_jerk','x_standing_front_barbell_raise_over_head',
  'x_barbell_lunge','x_barbell_walking_lunge','x_elevated_back_lunge','x_barbell_step_ups','x_front_squat_clean_grip','x_zercher_squats','x_barbell_hack_squat','x_smith_single_leg_split_squat','x_front_squats_with_two_kettlebells','x_kettlebell_thruster','x_lunge_pass_through','x_kettlebell_sumo_high_pull','x_kettlebell_figure_8',
  'x_vertical_swing','x_seated_barbell_twist','x_weighted_ball_side_bend','x_standing_cable_wood_chop']),
 hernia:new Set(['x_sit_up','x_3_4_sit_up','x_jackknife_sit_up','x_frog_sit_ups','x_side_jackknife','x_elbow_to_knee']),
 elbow:new Set(['triceps','x_jm_press','x_tate_press','dips','x_weighted_bench_dip','x_dip_machine','x_muscle_up'])};
/* ограничение срабатывает по названию упражнения, а для поясницы и грыжи ещё и по нагруженным мышцам; «Грыжа» включает всё, что опасно пояснице */
/* 6.33: новые упражнения и занятия, которые по названию не узнать */
Object.entries({knee:'n_wall_sit n_sled s_split a_football a_basket a_volley a_tennis a_badminton a_padel a_alpine a_hockey a_skate a_roller a_aerobics n_thruster_bb x_kettlebell_thruster a_hike',back:'s_bridge_gym n_torso_mach n_pullover_bar n_sled a_snow a_garden a_horse a_alpine a_martial n_thruster_bb',hernia:'n_lsit n_knee_raise_hang a_football a_basket a_volley a_hockey a_aerobics',
 shoulder:'n_hang n_handstand n_pulldown_neck n_pullover_bar n_bear n_plate_raise s_down_dog s_bridge_gym a_swim a_volley a_tennis a_badminton a_padel a_climb a_boxing n_thruster_bb x_kettlebell_thruster n_knee_raise_hang',elbow:'n_hang n_pullover_bar a_tennis a_padel a_climb n_knee_raise_hang n_pull_negative',wrist:'n_bear n_bird_dog n_lsit n_gripper s_down_dog s_cobra s_bridge_gym a_volley a_tennis a_climb a_boxing',neck:'n_pulldown_neck n_handstand a_martial a_alpine s_neck',
 bp:'n_hang n_lsit n_handstand n_sled s_down_dog s_vacuum s_bridge_gym a_football a_basket a_hockey a_boxing a_martial a_climb a_snow n_thruster_bb n_pike_push n_knee_raise_hang n_pull_negative a_aerobics',heart:'n_sled n_airbike s_vacuum a_football a_basket a_hockey a_boxing a_martial a_aerobics a_snow a_ski a_climb a_tennis a_badminton a_padel a_hike',joints:'a_football a_basket a_volley a_tennis a_badminton a_padel a_aerobics a_hockey a_alpine a_roller'}).forEach(([k,v])=>{LIM_ID[k]=new Set([...(LIM_ID[k]||[]),...v.split(' ')])});
function invLimit(E){const mm=(E.m||[]).concat(E.m2||[]);return(S.med.limits||[]).filter(k=>LIMITS[k]&&(LIMITS[k][1].test(E.n)&&!(k==='shoulder'&&/ног(ами|ой)/i.test(E.n)&&!mm.includes('shoulders'))||!!LIM_ID[k]&&LIM_ID[k].has(E.id)||k==='hernia'&&(LIMITS.back[1].test(E.n)||LIM_ID.back.has(E.id))||/* любой жим, где главная мышца плечи (жим нейтральным хватом, жим одной рукой): это жим над головой */k==='shoulder'&&/жим/i.test(E.n||'')&&(E.m||[])[0]==='shoulders'||(k==='back'||k==='hernia')&&E.t!=='stretch'&&E.id!=='n_bird_dog'/* мягкая мобильность и устойчивость при больной спине как раз нужны */&&((E.m||[]).includes('lowback')||(E.m2||[]).includes('lowback')&&!(E.eq||[]).every(q=>q==='none'||q==='bench')))).map(k=>LIMITS[k][0])}
function invLimMark(E){const L=invLimit(E);return L.length?` <span class="xs limk" style="color:var(--warn);white-space:nowrap">⚠ ${L.join(', ').toLowerCase()}</span>`:''}
function invLine(E){const o=invOptions(E);if(!o||o.length<2)return'';return`Из твоего инвентаря собираются: ${o.slice(0,14).map(num).join(', ')}${o.length>14?' … до '+num(o[o.length-1]):''} кг`}
/* сколько тренажёров отмечено из справочника */
function machCount(){const eq=S.profile.equip||[];return EQ_MACH.filter(a=>eq.includes(a)).length+(eq.includes('mach')?machList().length:0)}
function invSummary(){const I=S.inv,eq=S.profile.equip,gym=placeNow()==='gym';const a=[];if(eq.includes('db')){const o=gym?[]:invCombos(I.dbHandle,I.dbCount||1).concat(I.dbFixed||[]);const m=Math.max(0,...o);a.push(m>0?`гантели до ${num(m)} кг`:'гантели')}if(eq.includes('bb')){const o=invCombos(I.bbBar,1);a.push(gym||!(o[o.length-1]>0)?'штанга':`штанга до ${num(o[o.length-1])} кг`)}
 eq.filter(x=>EQ_SIMPLE.includes(x)&&x!=='db'&&x!=='bb').forEach(x=>a.push(EQUIP[x].toLowerCase()));const mN=machCount();if(mN)a.push(mN===MACH_REF.length?'все тренажёры':'тренажёров: '+mN+' из '+MACH_REF.length);eq.filter(x=>EQ_CARDIO.includes(x)).forEach(x=>a.push(EQUIP[x].toLowerCase()));return(gym?'Зал: ':'')+(a.join(' · ')||'только свой вес')}
function renderInv(){const b=$('invBox');if(!b)return;b.innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Инвентарь</h2><button class="pill acc" id="invEdit">Настроить</button></div><div class="mut sm" style="margin-top:8px">${esc(invSummary())}</div>`;$('invEdit').onclick=editInv;
 const m=$('medBox');if(m){const L=S.med.limits;m.innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Травмы и болезни</h2><button class="pill acc" id="medEdit">Указать</button></div><div class="mut sm" style="margin-top:8px">${L.length||S.settings.noJump?esc(L.map(k=>LIMITS[k][0]).concat(S.settings.noJump?['Без прыжков']:[]).join(', ')):'Не указано'}${S.med.note?'<br>'+esc(S.med.note):''}</div>`;$('medEdit').onclick=editMed}}
function editMed(){const M=clone(S.med);sheet(`<h2>Травмы и болезни</h2><div class="mut sm">Опасные для тебя упражнения получат пометку ⚠ и не попадут в автоплан, вместо них подберутся щадящие.</div>
 <div class="row wrapf" style="gap:6px;margin-top:12px" id="mdL">${Object.entries(LIMITS).map(([a,[n]])=>`<button class="chip ${M.limits.includes(a)?'on':''}" data-l="${a}">${n}</button>`).join('')}</div>
 <div class="srow" style="margin-top:10px"><div class="sp"><b>Без прыжков</b><div class="mut xs">беречь суставы: без прыжков, бега на месте и отжиманий от пола</div></div><button class="tg ${S.settings.noJump?'on':''}" id="mdNj" aria-label="переключить"></button></div>
 <label class="f">Подробнее (диагноз, что запретил врач)</label><input id="mdN" value="${esc(M.note||'')}" placeholder="например: мениск справа, не приседать глубоко">
 <div class="tip" style="margin-top:12px">Это не медицинская рекомендация. При травмах и хронических болезнях согласуй нагрузку с врачом. Данные хранятся у тебя; ИИ увидит их, только если включить галочку в «Облако и ИИ».</div>
 <button class="btn" id="mdOk" style="margin-top:12px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  el.querySelector('#mdL').onclick=e=>{const b=e.target.closest('[data-l]');if(!b)return;const k=b.dataset.l;M.limits=M.limits.includes(k)?M.limits.filter(x=>x!==k):M.limits.concat(k);b.classList.toggle('on')};
  el.querySelector('#mdNj').onclick=e=>e.currentTarget.classList.toggle('on');
  el.querySelector('#mdOk').onclick=()=>{M.note=el.querySelector('#mdN').value.trim();S.med=M;const nj=el.querySelector('#mdNj').classList.contains('on'),was=!!S.settings.noJump;S.settings.noJump=nj;save();closeSheet();render();if(nj&&!was&&typeof careNjReview==='function')careNjReview();else toast('Сохранено')}})}
/* ===== Место тренировок (6.05): дома или в зале. У каждого места свой набор оборудования (S.inv.sets), активный лежит в S.profile.equip ===== */
const PLACES={home:'🏠 Дома',gym:'🏋 В зале'};
function placeNow(){const p=S.profile||{};return p.place==='gym'||p.place==='home'?p.place:(p.equip||[]).some(x=>x==='mach'||x==='cable'||x==='smith')?'gym':'home'}
/* какие тренажёры есть: нет списка = все (так было до 6.05 и так у «Тренажёры» дома) */
function machList(){const m=S.inv&&S.inv.mach;return Array.isArray(m)?m.filter(k=>MACH[k]):Object.keys(MACH)}
function machOk(E){return!E||!E.mc||!Array.isArray(S.inv&&S.inv.mach)||S.inv.mach.includes(E.mc)}
/* упражнение можно сделать с тем, что есть: оборудование и конкретный тренажёр */
/* «гантели, свой вес» значит «можно и без гантелей» (подъёмы на носки): раньше требовались гантели, и без снарядов на икры не было ни одного упражнения */
function eqNeed(E){const q=E.eq||[];return q.includes('none')?q.filter(x=>x!=='db'):q}
function eqOk(E){return eqNeed(E).every(x=>S.profile.equip.includes(x))&&machOk(E)&&!kbTwo(E)}
/* упражнение на две гири, а дома описана одна */
function kbTwo(E){return placeNow()!=='gym'&&(S.inv.kb||[]).length===1&&(E.eq||[]).includes('kb')&&/дв(ух|умя) гир|с гирями|жим гирь|тяга гирь/i.test(E.n||'')}
/* как назвать оборудование упражнения: вместо общего «Тренажёры» конкретный тренажёр */
function eqNames(E){return(E.eq||[]).map(x=>x==='mach'&&E.mc&&MACH[E.mc]?MACH[E.mc]:EQUIP[x])}
/* набор оборудования места по умолчанию */
function placeDef(p){return p==='gym'?{eq:EQ_GYM.concat('none'),mach:null}:{eq:['none'],mach:null}}
/* сменить место: прежний набор запоминается, набор нового места возвращается */
function placeSet(p){if(p!=='gym'&&p!=='home')return;const cur=placeNow();S.inv.sets=S.inv.sets||{};if(p!==cur){S.inv.sets[cur]={eq:S.profile.equip.slice(),mach:Array.isArray(S.inv.mach)?S.inv.mach.slice():null};const n=S.inv.sets[p]||placeDef(p);S.profile.equip=n.eq.slice();S.inv.mach=Array.isArray(n.mach)?n.mach.slice():null}S.profile.place=p}
/* в зале в план первыми идут тренажёры и блоки (и базовые упражнения из GYM_TOP), потом штанга и гантели, свой вес в конце.
   Числа крупнее прочих слагаемых planScore, чтобы место решало раньше уровня и анимации */
const GYM_TOP=new Set(['x_m_legpress','x_m_hack','x_m_legext','x_m_legcurl','x_m_calf','x_m_chest','x_m_fly','x_m_latpull','x_m_cablerow','x_m_row','x_m_shoulder','x_m_revfly','x_m_pushdown','x_m_cablecurl','x_m_hyper','x_m_abmach','x_m_cablecrunch','x_m_smsquat','x_m_smbench']),GYM_LOW=new Set(['x_m_abd','x_m_add','x_m_kickback']);
function gymPref(E){if(placeNow()!=='gym')return 0;const q=E.eq||[],lv=(typeof planScore==='function'&&planScore.lv)||1,has=(...a)=>q.some(x=>a.includes(x));
 const base=has('mach','cable','smith','grav')?16:has('bb','ez')?(lv>=2?14:8):has('db','dipbar','bar')?(lv>=2?10:8):has('kb')?2:E.t==='core'?4:0;return base+(GYM_TOP.has(E.id)?8:0)-(GYM_LOW.has(E.id)?8:0)-(E.asst&&lv>=2?6:0)}
/* плитка оборудования с фото: attr — чем её узнаёт обработчик (data-e, data-m, data-o…) */
function eqTile(id,on,attr){return`<button class="eqt ${on?'on':''}" ${attr}>${EQ_PH[id]?`<img src="${EQ_PH[id]}" loading="lazy" alt="">`:''}<span>${esc(EQUIP[id]||MACH[id]||id)}</span></button>`}
/* тренажёры по подкатегориям справочника; tile(m) рисует одну плитку */
function machGroups(tile){return Object.entries(MACH_GRP).map(([gk,gn])=>{const L=MACH_REF.filter(m=>m.g===gk);return L.length?`<div class="mut xs" style="margin:10px 0 6px">${gn}</div><div class="eqg">${L.map(tile).join('')}</div>`:''}).join('')}
function editInv(){const I=clone(S.inv);let pl=placeNow();const sets=clone(S.inv.sets||{});let eq=new Set(S.profile.equip),mc=new Set(machList());
 const nums=s=>String(s||'').split(/[;\s]+|,(?=\s)/).map(x=>parseFloat(x.replace(',','.'))).filter(x=>x>0);
 const draw=el=>{el.querySelector('#ivPl').innerHTML=I.plates.map((p,k)=>`<div class="row" style="gap:8px;margin-top:6px"><input data-pw="${k}" type="number" inputmode="decimal" step="0.25" value="${p.w}" aria-label="Вес блина"><span class="mut">кг ×</span><input data-pn="${k}" type="number" inputmode="numeric" value="${p.n}" aria-label="Количество"><span class="mut">шт</span><button class="pill" data-pd="${k}">✕</button></div>`).join('')};
 const chip=a=>eqTile(a,eq.has(a),`data-e="${a}"`);
 /* тренажёры и кардио отделены: сначала «есть», потом «какие» */
 const mCnt=()=>EQ_MACH.filter(a=>eq.has(a)).length+(eq.has('mach')?mc.size:0),cCnt=()=>EQ_CARDIO.filter(a=>eq.has(a)).length;let mOn=mCnt()>0,cOn=cCnt()>0;
 const mTxt=()=>{const n=mCnt();return!mOn?'нет':n===MACH_REF.length?'все '+n:n?'выбрано '+n+' из '+MACH_REF.length:'выбери, какие есть'};
 const mAll=on=>{EQ_MACH.forEach(a=>on?eq.add(a):eq.delete(a));on?eq.add('mach'):eq.delete('mach');mc=new Set(on?Object.keys(MACH):[])};
 const drawEq=el=>{const g=pl==='gym';el.querySelectorAll('#ivP [data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===pl));el.querySelector('#ivW').style.display=g?'none':'';el.querySelector('#ivGymT').style.display=g?'':'none';
  el.querySelector('#ivE').innerHTML=`${g?'<div class="mut sm" style="margin-top:10px">Отмечено всё, что обычно есть в зале. Сними то, чего в твоём зале нет: такие упражнения не попадут в программы.</div>':''}
   <label class="f">Инвентарь</label><div class="eqg">${EQ_SIMPLE.concat(g?[]:['none']).map(chip).join('')}</div>
   <div class="srow" style="margin-top:10px"><div class="sp"><b>Тренажёры</b><div class="mut xs" id="ivMc">${mTxt()}</div></div><button class="tg ${mOn?'on':''}" id="ivMT" aria-label="Есть тренажёры"></button></div>
   ${mOn?`<details id="ivMD" ${mCnt()===MACH_REF.length?'':'open'}><summary class="pill acc" style="display:inline-block;cursor:pointer;list-style:none;margin-top:4px">Выбрать, какие ›</summary>${machGroups(m=>m.eq?chip(m.id):eqTile(m.id,eq.has('mach')&&mc.has(m.id),`data-m="${m.id}"`))}</details>`:''}
   <div class="srow" style="margin-top:10px"><div class="sp"><b>Кардио</b><div class="mut xs" id="ivCc">${cOn?(cCnt()?'':'выбери, какие есть'):'нет'}</div></div><button class="tg ${cOn?'on':''}" id="ivCT" aria-label="Есть кардиотренажёры"></button></div>
   ${cOn?`<div class="eqg" style="margin-top:4px">${EQ_CARDIO.map(chip).join('')}</div>`:''}`};
 sheet(`<h2>Инвентарь</h2><div class="mut sm">По нему подбираются упражнения, программы и шаг прибавки веса.</div>
 <label class="f">Где тренируюсь</label><div class="row wrapf" style="gap:6px" id="ivP">${Object.entries(PLACES).map(([a,n])=>`<button class="chip" data-v="${a}">${n}</button>`).join('')}</div>
 <div id="ivE"></div>
 <div class="tip" id="ivGymT" style="margin-top:12px">В зале веса любые, блины и грифы указывать не нужно. Стартовый вес приложение предложит осторожный, дальше подстроится под твои подходы.</div>
 <div id="ivW"><label class="f">Блины (общие для гантелей и штанги)</label><div id="ivPl"></div><button class="btn s out" id="ivAdd" style="margin-top:8px">+ Добавить блин</button>
 <div class="grid2"><div><label class="f">Гриф гантели, кг</label><input id="ivH" type="number" inputmode="decimal" step="0.25" value="${I.dbHandle}"></div><div><label class="f">Сколько гантелей</label><select id="ivC"><option ${I.dbCount==1?'selected':''}>1</option><option ${I.dbCount!=1?'selected':''}>2</option></select></div></div>
 <label class="f">Гриф штанги, кг</label><input id="ivB" type="number" inputmode="decimal" step="0.25" value="${I.bbBar}">
 <label class="f">Цельные гантели, кг (через пробел, если есть)</label><input id="ivF" value="${(I.dbFixed||[]).join(' ')}" placeholder="например 3 5 8">
 <label class="f">Гири, кг (через пробел)</label><input id="ivK" value="${(I.kb||[]).join(' ')}" placeholder="например 16 24">
 <div class="srow"><div class="sp">Скамья с наклоном</div><button class="tg ${I.incline?'on':''}" id="ivI" aria-label="Скамья с наклоном"></button></div>
 <div class="tip" id="ivOut" style="margin-top:12px"></div></div>
 <label class="f">Заметка (место, шум, соседи)</label><input id="ivN" value="${esc(I.note||'')}" placeholder="например: низкий потолок, нельзя прыгать">
 <button class="btn" id="ivOk" style="margin-top:12px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  const q=s=>el.querySelector(s);const read=()=>{el.querySelectorAll('[data-pw]').forEach(i=>I.plates[+i.dataset.pw].w=parseFloat(i.value)||0);el.querySelectorAll('[data-pn]').forEach(i=>I.plates[+i.dataset.pn].n=parseInt(i.value)||0);
   I.dbHandle=parseFloat(q('#ivH').value)||0;I.dbCount=+q('#ivC').value;I.bbBar=parseFloat(q('#ivB').value)||0;I.dbFixed=nums(q('#ivF').value);I.kb=nums(q('#ivK').value);I.note=q('#ivN').value.trim()};
  const out=()=>{if(pl==='gym')return;const keep=S.inv,ke=S.profile.equip,kp=S.profile.place;S.inv=I;S.profile.equip=[...eq];S.profile.place='home';const d=invOptions({eq:['db']}),b=invOptions({eq:['bb']});S.inv=keep;S.profile.equip=ke;if(kp===undefined)delete S.profile.place;else S.profile.place=kp;
   q('#ivOut').innerHTML=(d?`<b>Одна гантель:</b> ${d.map(num).join(', ')} кг<br>`:'')+(b?`<b>Штанга:</b> ${b.map(num).join(', ')} кг`:'')||'Отметь гантели или штангу, чтобы увидеть доступные веса.'};
  /* набор тренажёров для записи: в зале список, если отмечены не все; иначе «все» */
  const machOut=()=>eq.has('mach')&&mc.size<Object.keys(MACH).length?[...mc]:null;
  draw(el);drawEq(el);out();
  el.addEventListener('input',()=>{read();out()});
  el.addEventListener('click',e=>{const t=e.target;let b;
   if(b=t.closest('#ivP [data-v]')){const v=b.dataset.v;if(v===pl)return;sets[pl]={eq:[...eq],mach:machOut()};const n=sets[v]||placeDef(v);eq=new Set(n.eq);mc=new Set(Array.isArray(n.mach)?n.mach:Object.keys(MACH));pl=v;mOn=mCnt()>0;cOn=cCnt()>0;drawEq(el);out()}
   else if(t.id==='ivMT'){mOn=!mOn;/* в зале включение отмечает все, дома человек выбирает сам */mAll(mOn&&pl==='gym');drawEq(el)}
   else if(t.id==='ivCT'){cOn=!cOn;EQ_CARDIO.forEach(a=>cOn&&pl==='gym'?eq.add(a):eq.delete(a));drawEq(el)}
   else if(b=t.closest('[data-e]')){eq.has(b.dataset.e)?eq.delete(b.dataset.e):eq.add(b.dataset.e);b.classList.toggle('on');q('#ivMc').textContent=mTxt();q('#ivCc').textContent=cOn?(cCnt()?'':'выбери, какие есть'):'нет';out()}
   else if(b=t.closest('[data-m]')){const k=b.dataset.m;/* общий «Тренажёры» включён, пока отмечен хотя бы один */if(!eq.has('mach')){eq.add('mach');mc=new Set()}mc.has(k)?mc.delete(k):mc.add(k);if(!mc.size)eq.delete('mach');b.classList.toggle('on',eq.has('mach')&&mc.has(k));q('#ivMc').textContent=mTxt()}
   else if(b=t.closest('[data-pd]')){read();I.plates.splice(+b.dataset.pd,1);draw(el);out()}
   else if(t.id==='ivAdd'){read();I.plates.push({w:1,n:2});draw(el);out()}
   else if(t.id==='ivI'){I.incline=!I.incline;t.classList.toggle('on',I.incline)}
   else if(t.id==='ivOk'){{/* текстовые поля весов: ничего не выбрасываем молча */const bad=id=>String(el.querySelector(id).value||'').split(/[;\s]+/).filter(Boolean).some(x=>!(/^\d+([.,]\d+)?$/.test(x)&&parseFloat(x.replace(',','.'))>0&&parseFloat(x.replace(',','.'))<=200));if(bad('#ivF')){toast('Цельные гантели: только числа через пробел, например 3 5 8');return}if(bad('#ivK')){toast('Гири: только числа через пробел, например 16 24');return}}read();if(I.plates.some(p=>p.w>0&&!(p.n>0))){toast('У блина не указано количество. Впиши число или убери строку');return}I.plates=I.plates.filter(p=>p.w>0&&p.n>0).sort((a,b)=>b.w-a.w);
    const pl0=placeNow();if(pl==='gym')eq.add('none');I.mach=machOut();delete sets[pl];I.sets=sets;S.inv=I;S.profile.equip=[...eq];S.profile.place=pl;save();closeSheet();render();/* мастер первого запуска и мастер плана берут свежий инвентарь */if(typeof OB!=='undefined'&&OB.d&&$('onb')&&$('onb').classList.contains('on')){onbFrom('inv');onbDraw()}toast('Инвентарь сохранён');/* место сменилось, а план собран под прежнее: предлагаем пересобрать, сами не трогаем */if(pl!==pl0&&!($('onb')&&$('onb').classList.contains('on'))&&S.cx.some(c=>c.gen)&&typeof planWizard==='function')setTimeout(()=>{ask('Теперь ты занимаешься '+(pl==='gym'?'в зале':'дома')+'.<br><span class="mut sm" style="font-weight:400">План на неделю при этом не менялся. Пересобрать его под новое место? Свои комплексы останутся.</span>','Собрать план','Позже').then(y=>{if(y)planWizard()})},350)}})})}
