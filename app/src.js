'use strict';
/* ================= СТОРОННИЕ ДАННЫЕ: список источников (5.52) =================
   Rufat 22.12: пользователь сам выбирает приложение и настраивает его; Health Connect не навязываем.
   Новый источник = ещё одна запись в SRC, экраны менять не нужно.
   Выбор и настройка относятся к этому телефону и из облака не приходят (srcKeep). */
const SRC_K=[['hr','Пульс','❤','#ef5d7a',['heartRate','restingHeartRate']],['steps','Шаги','👟','#58b947',['steps','distance']],['sleep','Сон','🛏','#8b7cf6',['sleep']],['kcal','Калории','🔥','#f5683c',['calories','totalCalories']],
 ['weight','Вес','⚖','#35c26b',['weight','bodyFat']],['spo2','Кислород','🩸','#ef6a5b',['oxygenSaturation']],['wo','Тренировки','🏋','#5b6cf0',['workouts']]];
const SRC=[{id:'hc',n:'Health Connect',i:'📊',c:'#3a9be8',sub:'есть на Android',d:'Общее хранилище здоровья на Android. Приложения браслетов, часов и весов складывают туда данные, NookFit их только читает.',
 hint:'В приложении своего браслета или часов включи передачу в Health Connect.',kinds:SRC_K.map(k=>k[0]),
 nat:()=>!!HC(),on:()=>!!hcState().on,noAcc:()=>hcNoAcc(),connect:()=>hcConnect(),sync:()=>hcSync(true),
 off:()=>{hcState().on=false;save()},
 at:()=>{const h=hcState();return h.read||(h.noAcc?0:h.last)||0},
 /* состояние показателя: [текст, цвет, нет доступа] */
 st:k=>{const h=hcState(),d=h.diag;if(!d)return['ещё не читали','var(--mut)'];const A=d.auth||{},T=SRC_K.find(q=>q[0]===k)[4],den=A.readDenied||[],x=(d.types||{})[T[0]]||{n:0};
  if(den.includes(T[0]))return['нет доступа','var(--bad)',1];if(x.off)return['ещё не читали','var(--mut)'];if(x.err)return['ошибка','var(--bad)'];if(!x.n)return['записей нет','var(--warn)'];
  return[x.last?hcAgo(x.last):'за '+x.n+' дн.',k==='hr'&&x.last&&Date.now()-Date.parse(x.last)>6*36e5?'var(--warn)':'var(--ok)']},
 more:[['hcHist','За период'],['hcDiag','Подробно'],['hcSet','Доступы']]}];
const srcGet=id=>SRC.find(s=>s.id===id);
const srcOn=()=>SRC.find(s=>s.on());
const srcCfg=id=>{const h=hcState();h.src=h.src||{};return h.src[id]=h.src[id]||{off:[]}};
const srcTake=(id,k)=>!((((hcState().src||{})[id]||{}).off)||[]).includes(k);
const srcKinds=s=>SRC_K.filter(k=>s.kinds.includes(k[0]));
const srcNames=L=>L.map(k=>k[1].toLowerCase()).join(', ');
/* показатели, которые включены, но источник их не отдаёт */
const srcDenied=s=>srcKinds(s).filter(k=>srcTake(s.id,k[0])&&s.st(k[0])[2]);
/* типы записей Health Connect, которые пользователь выключил */
const hcOffT=t=>SRC_K.some(k=>k[4].includes(t)&&!srcTake('hc',k[0]));
const hcNeed=()=>HC_READ.filter(t=>!hcOffT(t));
/* состояние пришло из облака или из копии: источник остаётся таким, каким его выбрали на этом телефоне */
function srcKeep(h0){const h=S.health=S.health||{};h.on=!!(h0&&h0.on);if(h0&&h0.src)h.src=h0.src;else delete h.src}

/* ---------- раздел «Сторонние данные» ---------- */
function srcCard(){const L=SRC.filter(s=>s.on());
 if(!L.length)return`<div class="mut sm" style="margin-top:8px">Сон, шаги, пульс и вес можно брать из другого приложения. Выбери, из какого.</div><button class="btn" data-dev="srcAdd" style="margin-top:12px">+ Добавить</button>`;
 return L.map(srcRow).join('')+(L.length<SRC.length?'<button class="btn out" data-dev="srcAdd">+ Добавить</button>':'')}
function srcRow(s){const no=s.noAcc(),den=srcDenied(s),K=srcKinds(s).filter(k=>srcTake(s.id,k[0]));
 return`<div class="dvc" data-srcc="${s.id}" style="--c:${s.c};margin-top:10px"><button class="dvh" data-srcset="${s.id}"><span class="sgi">${s.i}</span><b class="dvn">${s.n}</b><span class="dvdot ${no||den.length?'warn':'ok'}"></span></button>
 <div class="dvl"><span>Синхронизация</span><b>${s.at()?hcAgo(s.at()):'ещё не было'}</b></div><div class="dvl"><span>Состояние</span><b>${no?'Нет доступа':den.length?'Доступ неполный':'Подключено'}</b></div>
 <div class="dvb">${den.length?`<button class="dvbt go" data-dev="hcAcc">Дать доступ</button>`:`<button class="dvbt go" data-dev="hcSync">↻ Обновить</button>`}<button class="dvbt" data-srcset="${s.id}">⚙ Настроить</button></div></div>
 ${den.length&&den.length<K.length?`<div class="tip" id="hcNo" style="margin-top:10px">NookFit не видит: ${srcNames(den)}. Дай доступ или выключи лишнее в «Настроить».</div>`:''}
 <div class="mtl" id="hcSt">${K.map(k=>{const t=s.st(k[0]);return`<button class="mtc" style="--c:${k[3]}" ${t[2]?'data-dev="hcAcc"':`data-srcset="${s.id}"`}><span class="nm">${k[2]} ${k[1]}</span><span class="sm" style="display:block;margin-top:4px;font-weight:600;color:${t[1]}">${t[0]}</span></button>`}).join('')}</div>${srcTip(s)}`}
function srcTip(s){if(s.id!=='hc'||!srcTake('hc','hr')||srcDenied(s).length)return'';const d=hcState().diag,x=d&&(d.types||{}).heartRate;if(!x)return'';
 const t=!x.n?'Пульса пока нет. Открой приложение браслета, включи в нём передачу данных и синхронизируй браслет.':x.last&&Date.now()-Date.parse(x.last)>6*36e5?'Приложение браслета давно не передавало пульс. Открой его, потяни экран вниз и нажми «Обновить» здесь.':'';
 return t?`<div class="tip" style="margin-top:10px">${t}</div>`:''}
function openSrc(id){closeSheet();if(!$('stg').classList.contains('on'))openFull('stg');if(typeof stgWinClose==='function')stgWinClose();STG_OPEN['Сторонние данные']=true;renderSet();$('stg').scrollTop=0;if(id)srcSheet(id)}
const srcPaint=()=>{if($('stg').classList.contains('on')&&STG_OPEN['Сторонние данные'])renderSet()};

/* ---------- выбор приложения и его настройка ---------- */
/* after — что сделать после подключения (мастер, другой экран) */
function srcPick(after){const L=SRC.filter(s=>!s.on());if(!L.length){openSrc();return}
 sheet(`<h2>Откуда брать данные</h2><div class="mut sm">Выбери приложение. Дальше решишь, что из него брать.</div><div class="mtl">${L.map(s=>`<button class="mtc" data-srcp="${s.id}" style="--c:${s.c}"><span class="sgi">${s.i}</span><span class="nm" style="display:block;margin-top:10px">${s.n}</span><span class="mut xs">${s.sub}</span></button>`).join('')}</div>${SRC.length<2?'<div class="mut xs" style="margin-top:10px">Пока доступно одно приложение.</div>':''}<button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`,el=>el.querySelector('.mtl').onclick=e=>{const b=e.target.closest('[data-srcp]');if(b)srcSheet(b.dataset.srcp,after)})}
function srcSheet(id,after){const s=srcGet(id);if(!s)return;const on=s.on(),den=on&&srcDenied(s).length;
 sheet(`<h2>${s.n}</h2><div class="mut sm">${s.d}</div><h3 style="margin-top:14px">Что брать</h3><div>${srcKinds(s).map(k=>{const t=srcTake(id,k[0]),x=on&&t?s.st(k[0]):null;
   return`<div class="srow"><span class="sgi" style="--c:${k[3]};margin-right:0">${k[2]}</span><div class="sp">${k[1]}${x?`<div class="xs" style="color:${x[1]}">${x[0]}</div>`:''}</div><button class="tg ${t?'on':''}" data-srck="${k[0]}" aria-label="${k[1]}"></button></div>`}).join('')}</div>
  ${on?`${den?'<button class="btn" id="srcAcc" style="margin-top:12px">Дать доступ</button>':''}<div class="grid3" style="margin-top:12px">${s.more.map(m=>`<button class="btn sec s" id="${m[0]}">${m[1]}</button>`).join('')}</div><div class="grid2" style="margin-top:10px"><button class="btn sec" id="hcOff" style="color:var(--bad)">Отключить</button><button class="btn ${den?'sec':''}" data-close>Готово</button></div>`
  :`<div class="tip" style="margin-top:12px">${s.hint}</div><button class="btn" id="srcGo" style="margin-top:12px">Подключить</button><button class="btn sec" id="srcBack" style="margin-top:10px">Назад</button>`}`,el=>{
  const q=i=>el.querySelector('#'+i),on1=(i,f)=>{const b=q(i);if(b)b.onclick=f};
  el.querySelectorAll('[data-srck]').forEach(b=>b.onclick=()=>{const c=srcCfg(id),k=b.dataset.srck,was=srcTake(id,k);
   if(was&&srcKinds(s).filter(x=>srcTake(id,x[0])).length<2){toast(on?'Осталось одно. Чтобы убрать всё, нажми «Отключить»':'Оставь хотя бы одно');return}
   c.off=was?c.off.concat(k):c.off.filter(x=>x!==k);save();const y=el.scrollTop;srcSheet(id,after);$('sheetIn').scrollTop=y;srcPaint();
   if(on&&!was)Promise.resolve(s.sync()).then(()=>{srcPaint();if($('sheet').classList.contains('on')&&$('sheetIn').querySelector('[data-srck]')){const z=$('sheetIn').scrollTop;srcSheet(id,after);$('sheetIn').scrollTop=z}})});
  const link=async()=>{if(!s.nat()){toast('Работает в приложении на телефоне');return}closeSheet();await s.connect();srcPaint();if(after)after()};
  on1('srcGo',link);on1('srcAcc',link);on1('srcBack',()=>srcPick(after));
  /* #hcHist открывает общий обработчик в health.js */
  on1('hcDiag',()=>hcDiagSheet());on1('hcSet',()=>{closeSheet();hcOpenPerm()});
  on1('hcOff',async()=>{if(await ask('Отключить '+s.n+'? Уже полученные данные останутся.','Отключить')){s.off();srcPaint();renderHealth();toast('Отключено')}})})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-srcset]');if(b)srcSheet(b.dataset.srcset)});
