/* ===== Мастер первого запуска: за руку по шагам ===== */
const ONB_STEPS=['hi','prof','inv','med','dev','meas','sect','plan','done'];
let OB={i:0,d:null};
/* 6.28: на каком шаге остановились. Лежит только на телефоне: прерванный мастер продолжается с того же места, а не с начала */
const ONB_KEY='nf-onb';
function onbAt(){if(S.onb||!(S.profile.age&&S.profile.height))return 0;try{return Math.max(0,Math.min(ONB_STEPS.indexOf('plan'),+localStorage.getItem(ONB_KEY)||0))}catch(e){return 0}}
function onbStart(){const at=onbAt(),ok=S.onb||at>1,D=planDefaults();OB={i:at,d:{name:S.profile.name||'',sex:ok?S.profile.sex||'':'',age:S.profile.age||'',height:S.profile.height||'',weight:curWeight()||'',goal:ok?S.profile.goal||'':'',equip:new Set(S.profile.equip&&S.profile.equip.length?S.profile.equip:['none']),limits:new Set(S.med.limits||[]),waist:'',goalW:S.settings.goalWeight||'',/* план: ответы прошлой сборки, а не всегда «Новичок, 3 дня, 45 минут» */freq:D.freq,dur:D.dur,lv:D.lv,days:D.days?new Set(D.days.map(String)):null,daysFor:D.days?D.freq:0,sect:null,place:placeNow()}};$('onb').classList.add('on');onbDraw()}
/* выход из мастера без прохождения: уже сохранённые данные не трогаются */
async function onbClose(){if(!S.onb&&!(await ask('Выйти из настройки? Её можно пройти позже: Настройки, «Профиль и цели».','Выйти','Продолжить настройку')))return;S.onb=true;save();$('onb').classList.remove('on');render()}
function onbEnd(){S.onb=true;save();$('onb').classList.remove('on');show('sum');render()}
/* поля каждого шага: сохраняем только подтверждённый «Дальше» шаг, черновик остальных живёт в OB.d */
const ONB_KEYS={prof:['name','sex','age','height','weight','goal'],inv:['equip'],med:['limits'],meas:['weight','waist','goalW']};
const onbNum=v=>{const x=parseFloat(String(v).replace(',','.'));return x>0?x:null};
/* черновик шага из сохранённого профиля: так «Пропустить шаг» ничего не меняет */
function onbFrom(k){const d=OB.d;if(k==='inv')d.place=placeNow();if(k==='inv')d.equip=new Set(S.profile.equip&&S.profile.equip.length?S.profile.equip:['none']);if(k==='med')d.limits=new Set(S.med.limits||[]);
 if(k==='meas'){d.weight=curWeight()||'';d.waist='';d.goalW=S.settings.goalWeight||''}if(k==='sect')d.sect=null}
function onbSave(k){const d=OB.d,p=S.profile,n=onbNum,K=ONB_KEYS[k];
 /* разделы: записываем только выбор, сделанный кнопкой «Дальше»; пропуск шага оставляет всё показанным */if(k==='sect'&&d.sect){S.settings.sect=Object.fromEntries(SECTS.map(q=>[q[0],d.sect.has(q[0])]));save();sectApply();return}
 if(!K)return;
 if(k==='prof'){p.name=String(d.name).trim()||p.name||'';if(d.sex)p.sex=d.sex;if(n(d.age))p.age=Math.round(n(d.age));if(n(d.height))p.height=Math.round(n(d.height));
  if(d.goal&&d.goal!==p.goal){goalSet(d.goal);/* цель сменила направление: старый целевой вес с ней не сходится, иначе «цель достигнута» без повода */
   const G=S.settings.goalWeight,cw=n(d.weight)||curWeight();if(G&&cw&&((d.goal==='muscle'&&G<=cw)||(d.goal==='lose'&&G>=cw))){delete S.settings.goalWeight;d.goalW=''}}}
 if(k==='inv'){if(d.place&&d.place!==placeNow())placeSet(d.place);p.equip=[...d.equip];if(!p.equip.length)p.equip=['none'];/* набор второго места, отмеченный в мастере, тоже сохраняется */if(d.eqBy&&d.place)Object.keys(d.eqBy).forEach(o=>{if(o===d.place||!d.eqBy[o].size)return;S.inv.sets=S.inv.sets||{};const old=S.inv.sets[o]||{};S.inv.sets[o]={eq:[...d.eqBy[o]],mach:Array.isArray(old.mach)?old.mach:null}})}
 if(k==='med')S.med.limits=[...d.limits];
 if(K.includes('weight')){const w=n(d.weight),ws=k==='meas'?n(d.waist):null;if(w||ws){let r=S.meas.find(m=>m.date===today());if(!r){r={date:today()};S.meas.push(r)}if(w&&!(r.src&&r.src.weight==='ble')){const v=Math.round(w*10)/10;/* вписанное рукой больше не считается данными Health Connect, иначе следующее чтение вернёт прежнее */if(r.weight!==v){r.weight=v;if(r.src)delete r.src.weight}}if(ws)r.waist=ws}}
 if(k==='meas'&&n(d.goalW))S.settings.goalWeight=n(d.goalW);save()}
/* все ошибки шага сразу, у своих полей */
function onbErrs(k){const d=OB.d,n=onbNum,E={};
 if(k==='prof'){if(!d.sex)E.sex='Выбери пол: от него зависят калории и обращение к тебе';if(!(n(d.age)>=10&&n(d.age)<=100))E.age=d.age?'Возраст от 10 до 100 лет':'Укажи возраст';
  if(!(n(d.height)>=100&&n(d.height)<=250))E.height=d.height?'Рост от 100 до 250 см':'Укажи рост';if(d.weight&&!kgOk(n(d.weight)))E.weight=kgText();if(!d.goal)E.goal='Выбери цель: от неё зависят калории и план'}
 if(k==='meas'){const gw=n(d.goalW),cw=n(d.weight)||curWeight();if(d.weight&&!kgOk(n(d.weight)))E.weight=kgText();if(d.waist&&!(n(d.waist)>=40&&n(d.waist)<=200))E.waist='Талия от 40 до 200 см';
  if(d.goalW&&!kgOk(gw))E.goalW=kgText('Целевой вес');else if(gw&&cw&&d.goal==='lose'&&gw>=cw)E.goalW='Цель «Похудеть»: целевой вес должен быть меньше текущего ('+num(cw)+' кг)';else if(gw&&cw&&d.goal==='muscle'&&gw<=cw)E.goalW='Цель «Набрать»: целевой вес должен быть больше текущего ('+num(cw)+' кг)';else if(gw&&goalWLow(gw,n(d.height)))E.goalW=goalWLow(gw,n(d.height))}
 if(k==='plan'&&d.days&&!d.days.size)E.days='Отметь хотя бы один день для тренировок';return E}
function onbDraw(){if(!S.onb)try{localStorage.setItem(ONB_KEY,OB.i)}catch(e){}const k=ONB_STEPS[OB.i],d=OB.d,N=ONB_STEPS.length-2;
 const chips=(id,opts,has)=>`<div class="row wrapf" style="gap:8px" id="${id}">${Object.entries(opts).map(([a,n])=>`<button class="chip ${has(a)?'on':''}" data-v="${a}">${Array.isArray(n)?n[0]:n}</button>`).join('')}</div>`;
 const ER=OB.err||{};const er=key=>ER[key]?`<div class="oberr" role="alert" data-er="${key}">${esc(ER[key])}</div>`:'';
 const inp=(key,label,ph,type)=>`<div><label class="f" for="ob-${key}">${label}</label><input id="ob-${key}" data-ob="${key}" ${type==='text'?'maxlength="30"':'type="number" inputmode="decimal"'} ${ER[key]?'aria-invalid="true" style="border-color:var(--bad)"':''} value="${esc(String(d[key]??''))}" placeholder="${ph||''}">${er(key)}</div>`;
 let h='',next='Дальше',skip=k!=='prof';
 if(k==='hi'){skip=false;next='Начать';h=`<div style="text-align:center;padding:30px 0 10px"><div style="font-size:64px">💪</div><h1 style="margin:10px 0 6px">NookFit</h1><div class="mut">Настроим приложение под тебя за пару минут: профиль, инвентарь, первые замеры и план на неделю. Все шаги, кроме первого (о себе), можно пропустить и вернуться к ним позже.</div></div>
  ${syncOn()&&S.sync.google?`<div class="tip" style="margin-top:16px">✓ Ты вошёл как ${esc((S.sync.user&&S.sync.user.email)||'аккаунт Google')}</div>`:`<button class="btn out" id="obG" style="margin-top:16px">Войти через Google</button><div class="mut xs" style="margin-top:6px;text-align:center">Данные сохранятся в аккаунте и перенесутся на новый телефон. Можно и без входа, позже.</div>`}
  <button class="btn sec" id="obImp" style="margin-top:12px">У меня есть сохранённая копия</button>`}
 if(k==='prof')h=`<h2>Расскажи о себе</h2><div class="mut sm">От этого зависят расчёт калорий, пульсовые зоны и состав тела. Обязательно: пол, возраст, рост и цель.</div>${inp('name','Как тебя зовут','Имя','text')}
  <label class="f">Пол</label>${chips('obSex',{m:'Мужской',f:'Женский'},a=>d.sex===a)}${er('sex')}
  <div class="grid3">${inp('age','Возраст','лет')}${inp('height','Рост, см','см')}${inp('weight','Вес, кг','кг')}</div>
  <label class="f">Главная цель</label>${chips('obGoal',GOALS,a=>d.goal===a)}${er('goal')}`;
 if(k==='inv')h=`<h2>Где ты тренируешься</h2><div class="mut sm">Покажу только те упражнения и программы, которые можно сделать там, где ты занимаешься.</div><div style="margin-top:12px">${chips('obPl',PLACES,a=>d.place===a)}</div>
  ${d.place==='gym'?`<div class="tip" style="margin-top:14px">Программы соберу для зала: тренажёры, блоки, штанга и гантели. Сейчас отмечено всё, что обычно есть в зале.</div><button class="btn out" id="obInv" style="margin-top:14px">Указать, какие тренажёры есть</button><div class="mut xs" style="margin-top:8px">Если какого-то тренажёра в твоём зале нет, сними его: упражнения на нём не попадут в план.</div>`
  :`<label class="f">Что у меня есть</label><div class="eqg" id="obEq">${EQ_SIMPLE.concat('none','bike').map(a=>eqTile(a,d.equip.has(a),`data-v="${a}"`)).join('')}</div>
  <button class="btn out" id="obInv" style="margin-top:14px">Блины, тренажёры и кардио подробно</button><div class="mut xs" style="margin-top:8px">Если есть разборные гантели или штанга, укажи блины: приложение будет предлагать только те веса, которые реально собрать.</div>`}`;
 if(k==='med')h=`<h2>Есть травмы или болезни?</h2><div class="mut sm">Отметь, что нужно беречь. Опасные упражнения получат пометку ⚠ и не попадут в план.</div><div style="margin-top:12px">${chips('obMed',LIMITS,a=>d.limits.has(a))}</div>
  <div class="tip" style="margin-top:14px">Это не медицинская рекомендация. При травмах и хронических болезнях согласуй нагрузку с врачом. Эти данные хранятся у тебя и никуда не отправляются без твоей галочки.</div>`;
 if(k==='dev'){const L=devList();h=`<h2>Устройства</h2><div class="mut sm">Необязательно. Добавить и убрать можно в любой момент в «Аккаунте».</div>
  ${L.length?L.map(x=>`<div class="dvc" style="margin-top:10px;--c:${(DV_GRP.find(g=>g[0]===x.type)||DV_GRP[4])[2]}"><div class="dvh" style="margin:0"><span class="sgi">${devIc(x)}</span><b class="dvn">${esc(devName(x))}</b><span class="mut xs">${dvStatus(x)}</span></div></div>`).join(''):''}
  <button class="btn out" id="obDev" style="margin-top:12px">+ Добавить</button>${L.some(x=>x.type==='scale'&&!dvNoDir(x))?'<button class="btn sec" id="obScale" style="margin-top:8px">⚖ Взвеситься сейчас</button>':''}
  <div class="card" style="margin-top:14px"><b>📊 Сторонние данные</b><div class="mut sm">Сон, шаги и калории из другого приложения здоровья.</div><button class="btn out" id="obHc" style="margin-top:10px">${hcState().on?'✓ Подключено':'Подключить'}</button></div>`}
 if(k==='meas')h=`<h2>Первые замеры</h2><div class="mut sm">Точка отсчёта, с которой будем сравнивать прогресс. Талию меряй на уровне пупка.</div>
  <div class="grid2">${inp('weight','Вес, кг','кг')}${inp('waist','Талия, см','необязательно')}</div>${inp('goalW','Целевой вес, кг','необязательно')}
  <div class="mut xs" style="margin-top:10px">Фото «до» можно добавить позже: Здоровье → Фото прогресса.</div>`;
 if(k==='sect'){if(!d.sect)d.sect=S.settings.sect||S.onb/* мастер проходят заново: показываем, что включено сейчас, а не набор новичка */?new Set(SECTS.map(q=>q[0]).filter(sectOn)):sectStart(S.profile.goal);h=`<h2>Что показывать</h2><div class="mut sm">Начни с малого. Остальное включишь, когда понадобится: Настройки, «Разделы».</div><div class="card" style="margin-top:12px" id="obSect">${SECT_FIX}${sectRows(a=>d.sect.has(a))}</div><button class="btn out" id="obAll" style="margin-top:12px">Показать всё сразу</button><div class="mut xs" style="margin-top:8px;text-align:center">Выключенный раздел только скрыт, данные не удаляются.</div>`}
 if(k==='plan'){next='Собрать план';h=`<h2>План на неделю</h2><div class="mut sm">Соберу комплексы под твою цель, инвентарь и ограничения. Потом любое упражнение меняется в один тап.</div>
  <label class="f">Сколько тренировок в неделю</label>${chips('obFr',{2:'2',3:'3',4:'4',5:'5',6:'6'},a=>String(d.freq)===a)}
  <label class="f">В какие дни</label>${(()=>{if(!d.days||d.daysFor!==d.freq){d.days=new Set(PLAN_DAYS[d.freq].map(String));d.daysFor=d.freq}return chips('obDays',Object.fromEntries(DAYN.map((n,i)=>[i,n])),a=>d.days.has(a))})()}${er('days')}<div class="mut xs" style="margin-top:4px">Дни можно поменять. Сколько дней отмечено, столько и будет тренировок.</div>
  <label class="f">Опыт</label>${chips('obLv',{1:'Новичок',2:'Средний',3:'Опытный'},a=>String(d.lv)===a)}
  <label class="f">Сколько длится тренировка</label>${chips('obDu',{20:'20 мин',30:'30 мин',45:'45 мин',60:'60 мин',75:'75 мин'},a=>String(d.dur)===a)}<div class="mut xs" style="margin-top:4px">Время примерное, вместе с разминкой и отдыхом. Сам план покажу на следующем шаге, его можно править.</div>`}
 if(k==='done'){skip=false;next='Начать';const isC=x=>{const c=S.cx.find(q=>q.id===S.week[x]);return!!c&&c.items.length>0&&c.items.every(i=>kindOf(EX(i.ex))==='cardio')},dk=Object.keys(S.week).filter(x=>S.week[x]),days=dk.filter(x=>!isC(x)).map(x=>DAYN[x]),cds=dk.filter(isC).map(x=>DAYN[x]);if(!days.length)days.push(...cds.splice(0));h=`<div style="text-align:center;padding:30px 0 10px"><div style="font-size:64px">🎉</div><h1 style="margin:10px 0 6px">${S.profile.name?esc(S.profile.name)+', твой':'Твой'} план готов</h1>
  <div class="mut">${days.length?'План на неделю собран: '+days.join(', ')+'.'+(cds.length?' Лёгкое кардио по желанию: '+cds.join(', ')+'.':''):'План можно собрать позже: Комплексы → «Собрать план на неделю».'}</div></div>${onbResHtml()}${days.length?`<div class="card" id="obPlan" style="margin-top:14px"><b>Твой план</b>${Object.keys(S.week).filter(x=>S.week[x]).map(x=>{const c=S.cx.find(q=>q.id===S.week[x]);return c?`<div style="margin-top:8px"><b>${DAYN[x]}: ${esc(c.name)}</b><div class="mut sm">${c.items.map(i=>esc(EX(i.ex).n)+invLimMark(EX(i.ex))).join(', ')}</div></div>`:''}).join('')}<div class="mut xs" style="margin-top:8px">Любое упражнение можно заменить: Тренировки → Комплексы.</div></div>`:''}
  <div class="card" style="margin-top:14px"><b>С чего начать</b><ul style="margin:8px 0 0;padding-left:18px"><li>Вкладка «Тренировки»: в день по плану там кнопка «Начать тренировку».</li><li>В карточке упражнения есть анимация и проверка техники камерой.</li><li>Все настройки мастера лежат в «Аккаунте», их можно менять.</li></ul></div>`}
 $('onb').innerHTML=`<div class="wrap" style="padding-bottom:calc(130px + var(--sab))">${k!=='done'?`<div style="text-align:right"><button class="pill" id="obClose">✕ Закрыть</button></div>`:''}${OB.i>0&&k!=='done'?`<div class="row" style="margin:6px 0 14px"><button class="ib" id="obBack" aria-label="Назад" style="background:var(--card)">←</button><div class="sp" style="display:flex;gap:4px">${ONB_STEPS.slice(1,-1).map((_,j)=>`<i style="flex:1;height:4px;border-radius:2px;background:${j<OB.i?'var(--acc)':'rgba(128,128,128,.3)'}"></i>`).join('')}</div><span class="mut xs">${OB.i} из ${N}</span></div>`:''}${h}</div>
 <div style="position:fixed;left:0;right:0;bottom:0;padding:12px 16px calc(18px + max(var(--sab),28px));background:var(--bg,#0e1013)"><button class="btn" id="obNext">${next}</button>${skip?'<button class="btn sec" id="obSkip" style="margin-top:8px">Пропустить шаг</button>':''}</div>`;
 const el=$('onb');el.scrollTop=0;const q=s=>el.querySelector(s);
 /* ошибка у поля уходит, как только его поправили */const clr=key=>{if(!OB.err||!OB.err[key]||onbErrs(k)[key])return;delete OB.err[key];const m=q(`[data-er="${key}"]`);if(m)m.remove();const i=q('#ob-'+key);if(i){i.style.borderColor='';i.removeAttribute('aria-invalid')}};
 el.querySelectorAll('[data-ob]').forEach(i=>i.oninput=()=>{d[i.dataset.ob]=i.value;clr(i.dataset.ob)});
 const one=(id,key,num)=>{const b=q('#'+id);if(b)b.onclick=e=>{const c=e.target.closest('[data-v]');if(!c)return;d[key]=num?+c.dataset.v:c.dataset.v;if(OB.err&&!onbErrs(k)[key])delete OB.err[key];onbDraw()}};
 const many=(id,set)=>{const b=q('#'+id);if(b)b.onclick=e=>{const c=e.target.closest('[data-v]');if(!c)return;set.has(c.dataset.v)?set.delete(c.dataset.v):set.add(c.dataset.v);c.classList.toggle('on');/* число тренировок следует за отмеченными днями */if(id==='obDays'){d.freq=d.daysFor=set.size;el.querySelectorAll('#obFr [data-v]').forEach(b=>b.classList.toggle('on',+b.dataset.v===set.size));if(set.size){if(OB.err)delete OB.err.days;const m=q('[data-er=days]');if(m)m.remove()}}}};
 one('obSex','sex');one('obGoal','goal');one('obFr','freq',1);one('obDu','dur',1);one('obLv','lv',1);many('obEq',d.equip);many('obMed',d.limits);if(d.days)many('obDays',d.days);
 const go=n=>{OB.i=Math.max(0,Math.min(ONB_STEPS.length-1,OB.i+n));/* план собран или пропущен: настройка пройдена, даже если приложение закроют на итоговом экране */if(ONB_STEPS[OB.i]==='done'&&!S.onb){S.onb=true;save()}onbDraw()};
 if(q('#obClose'))q('#obClose').onclick=onbClose;
 /* «Назад» ничего не сохраняет: черновик остаётся до «Дальше» */if(q('#obBack'))q('#obBack').onclick=()=>{OB.err=null;go(-1)};
 /* пропуск: выбранное на этом шаге откатывается к сохранённому, в профиль не попадает */if(q('#obSkip'))q('#obSkip').onclick=()=>{OB.err=null;onbFrom(k);go(1)};
 if(q('#obG'))q('#obG').onclick=async()=>{const had=localEmpty(),s0=S;if(!(await googleLogin()))return;/* 6.28: данные заменились данными аккаунта (S теперь другой объект): черновик со старыми ответами затёр бы их кнопкой «Дальше» */if(S!==s0&&(!S.onb||phoneEmpty())){onbStart();return}if(S!==s0||had&&!phoneEmpty()){/* в аккаунте уже были данные: мастер не нужен */onbEnd();return}OB.d.name=OB.d.name||S.profile.name||'';onbDraw()};
 if(q('#obImp'))q('#obImp').onclick=()=>{/* мастер закрывается только после удачной загрузки копии */$('impFile').click()};
 if(q('#obPl'))q('#obPl').onclick=e=>{const c=e.target.closest('[data-v]');if(!c||c.dataset.v===d.place)return;const v=c.dataset.v;/* отмеченное для прежнего места держим в черновике: переключение туда и обратно ничего не стирает */d.eqBy=d.eqBy||{};if(d.place)d.eqBy[d.place]=new Set(d.equip);d.place=v;/* у каждого места свой набор: черновик, сохранённый или обычный для этого места */d.equip=d.eqBy[v]?new Set(d.eqBy[v]):new Set(v===placeNow()?S.profile.equip:((S.inv.sets||{})[v]||placeDef(v)).eq);onbDraw()};
 if(q('#obInv'))q('#obInv').onclick=()=>{onbSave('inv');editInv()};
 if(q('#obHc'))q('#obHc').onclick=daSrc;
 if(q('#obDev'))q('#obDev').onclick=devFind;
 if(q('#obScale'))q('#obScale').onclick=()=>scaleStart();
 if(q('#obSect'))q('#obSect').onclick=e=>{const b=e.target.closest('[data-sct]');if(!b)return;const a=b.dataset.sct;d.sect.has(a)?d.sect.delete(a):d.sect.add(a);b.classList.toggle('on',d.sect.has(a));b.setAttribute('aria-checked',d.sect.has(a))};
 if(q('#obAll'))q('#obAll').onclick=()=>{d.sect=new Set(SECTS.map(x=>x[0]));onbDraw()};
 const n2=v=>{const x=parseFloat(String(v).replace(',','.'));return x>0?x:0};
 q('#obNext').onclick=async()=>{if(k==='done'){onbEnd();return}
  /* сначала проверка всего шага, потом запись: отклонённое не сохраняется */
  const E=onbErrs(k),ks=Object.keys(E);if(ks.length){OB.err=E;onbDraw();const f=el.querySelector('#ob-'+ks[0])||el.querySelector('[data-er="'+ks[0]+'"]');if(f){f.scrollIntoView({block:'center'});if(f.focus)f.focus()}toast(E[ks[0]]);return}
  /* расписание уже есть: заменяем только после вопроса, как мастер плана */if(k==='plan'&&S.onb&&Object.values(S.week).some(Boolean)&&!(await ask('Заменить расписание недели новым планом? Прежний план сохранится в «Мои планы». Не хочешь менять, нажми «Пропустить шаг».','Заменить')))return;
  OB.err=null;onbSave(k);
  if(k==='plan'){const a=planDefaults();a.goal=S.profile.goal;a.freq=d.days&&d.days.size?d.days.size:d.freq;a.days=d.days&&d.days.size?[...d.days].map(Number).sort():null;a.dur=d.dur;a.lv=d.lv||1;a.plan=planBuild(a);if(a.plan.some(p=>p.c.items.length))planApply(a);else toast('Под такой инвентарь упражнений не нашлось, план соберёшь позже')}
  go(1)}}
/* после «Изменить инвентарь» из мастера: подтянуть выбранное обратно */
document.addEventListener('click',e=>{if(e.target&&e.target.id==='ivOk'&&$('onb').classList.contains('on'))setTimeout(()=>{OB.d.equip=new Set(S.profile.equip);onbDraw()},50)});
storeReady.then(()=>{try{if(typeof sleepFix==='function')sleepFix();if(typeof kcalFix==='function')kcalFix();if(typeof hcArc==='function'&&S.health&&S.health.last)hcArc()}catch(e){}if(!S.onb&&!storeLost)onbStart()});

render();
