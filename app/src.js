'use strict';
/* ================= СТОРОННИЕ ДАННЫЕ: список источников (5.54) =================
   Rufat 22.12: пользователь сам выбирает приложение и настраивает его; Health Connect не навязываем.
   Новый источник = ещё одна запись в SRC, экраны менять не нужно.
   Выбор и настройка относятся к этому телефону и из облака не приходят (srcKeep). */
const SRC_K=[['hr','Пульс','❤','#ef5d7a',['heartRate','restingHeartRate']],['steps','Шаги','👟','#58b947',['steps','distance']],['sleep','Сон','🛏','#8b7cf6',['sleep']],['kcal','Калории','🔥','#f5683c',['calories','totalCalories']],
 ['weight','Вес','⚖','#35c26b',['weight','bodyFat']],['spo2','Кислород','🩸','#ef6a5b',['oxygenSaturation']],['wo','Тренировки','🏋','#5b6cf0',['workouts']]];
const SRC=[{id:'hc',n:'Health Connect',c:'#fff',i:'<svg viewBox="0 0 48 48" width="72%" height="72%" fill="none" stroke-width="4.6" stroke-linecap="round" aria-hidden="true"><path d="M22 34 11.6 23.6a7.6 7.6 0 0 1 10.8-10.8l1.6 1.6" stroke="#0b3444"/><rect x="16.2" y="14.5" width="25" height="15.2" rx="7.6" transform="rotate(-45 28.7 22.1)" stroke="#4285f4"/><circle cx="33.4" cy="17.4" r="2.6" fill="#4285f4"/></svg>',sub:'есть на Android',d:'Общее хранилище здоровья на Android. Приложения браслетов, часов и весов складывают туда данные, NookFit их только читает.',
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

/* ---------- раздел «Сторонние данные»: список приложений, нажатие открывает экран источника ---------- */
let SRC_CUR='',SRC_AFTER=null;
const srcTitle=()=>(srcGet(SRC_CUR)||{}).n||'';
const srcIco=(s,z)=>`<span class="sgi srci" style="--c:${s.c};width:${z}px;height:${z}px;border-radius:${Math.round(z*.3)}px;flex:none;margin-right:0">${s.i}</span>`;
function srcWhen(t){if(!t)return'';const d=new Date(t);return'Обновлено: '+(ds(d)===today()?'сегодня':d.toLocaleDateString('ru-RU',{day:'numeric',month:'long'}))+', '+hm(t)}
function srcState(s){const den=srcDenied(s);return s.noAcc()?['Нет доступа','warn']:den.length?['Нет доступа: '+srcNames(den),'warn']:[srcWhen(s.at())||'Подключено','ok']}
function srcCard(){const c=srcGet(SRC_CUR);if(c)return`<div id="srcPage">${srcBody(c)}</div>`;
 const row=s=>{const on=s.on(),st=on?srcState(s):['Не подключено','off'];return`<button class="dvc srcr" data-srcset="${s.id}" style="--c:${s.c}">${srcIco(s,46)}<span class="sp"><b>${s.n}</b><span class="mut xs" style="display:block;margin-top:2px">${st[0]}</span></span><span class="dvdot ${st[1]}"></span><span class="mut">›</span></button>`};
 const A=SRC.filter(s=>s.on()),B=SRC.filter(s=>!s.on());
 return(A.length?`<div class="dvg">Источник данных</div>${A.map(row).join('')}`:'')+(B.length?`<div class="dvg">Приложения</div>${B.map(row).join('')}`:'')+`<div class="mut xs">${A.length?'Нажми на приложение, чтобы выбрать, что из него брать.':'Нажми на приложение, из которого брать сон, шаги, пульс и вес.'}</div>`}
/* содержимое экрана источника; то же самое показывает шторка в мастере и в «Моих устройствах» */
function srcBody(s,sh){const on=s.on(),den=on?srcDenied(s):[],st=on?srcState(s):null;
 return`<div style="display:grid;justify-items:center;gap:8px;text-align:center;padding:10px 0 4px">${srcIco(s,84)}${sh?`<h2 style="margin:4px 0 0">${s.n}</h2>`:''}${on?`<div class="sm" style="font-weight:600;color:var(--${st[1]==='ok'?'ok':'bad'})">${s.noAcc()?'Нет доступа':den.length?'Доступ неполный':st[0]}</div>`:''}${den.length?`<button class="btn" data-srca="acc" data-s="${s.id}" style="margin:6px 0">Дать доступ</button>`:''}<div class="mut sm">${s.d}</div></div>
 <h3 style="margin-top:14px">Что брать</h3><div id="srcK">${srcKinds(s).map(k=>{const t=srcTake(s.id,k[0]),x=on&&t?s.st(k[0]):null;
  return`<div class="srow"><span class="sgi" style="--c:${k[3]};margin-right:0">${k[2]}</span><div class="sp">${k[1]}${x?`<div class="xs" style="color:${x[1]}">${x[0]}</div>`:''}</div><button class="tg ${t?'on':''}" data-srck="${k[0]}" data-s="${s.id}" aria-label="${k[1]}"></button></div>`}).join('')}</div>${on?srcTip(s):`<div class="tip" style="margin-top:12px">${s.hint}</div>`}
 ${on?`<button class="btn ${den.length?'sec':''}" data-srca="sync" data-s="${s.id}" style="margin-top:12px">Обновить</button><div class="grid3" style="margin-top:10px">${s.more.map(m=>`<button class="btn sec s" id="${m[0]}">${m[1]}</button>`).join('')}</div><button class="btn sec" data-srca="off" data-s="${s.id}" style="margin-top:10px">Отключить</button>`
 :`<button class="btn" data-srca="go" data-s="${s.id}" style="margin-top:12px">Подключить</button>`}${sh?`<button class="btn sec" data-srca="back" data-s="${s.id}" style="margin-top:10px">Назад</button>`:''}`}
function srcTip(s){if(s.id!=='hc'||!srcTake('hc','hr')||srcDenied(s).length)return'';const d=hcState().diag,x=d&&(d.types||{}).heartRate;if(!x)return'';
 const t=!x.n?'Пульса пока нет. Открой приложение своего устройства, включи в нём передачу данных и синхронизируй его.':x.last&&Date.now()-Date.parse(x.last)>6*36e5?'Приложение твоего устройства давно не передавало пульс. Открой его, потяни экран вниз и нажми «Обновить» здесь.':'';
 return t?`<div class="tip" style="margin-top:10px">${t}</div>`:''}
function openSrc(id){closeSheet();if(!$('stg').classList.contains('on'))openFull('stg');if(typeof stgWinClose==='function')stgWinClose();STG_OPEN['Сторонние данные']=true;SRC_CUR=id||'';renderSet();$('stg').scrollTop=0}
/* перерисовать то, что открыто, не сбивая прокрутку */
function srcPaint(){if($('stg').classList.contains('on')&&STG_OPEN['Сторонние данные']){const y=$('stg').scrollTop;renderSet();$('stg').scrollTop=y}
 const p=$('sheet').classList.contains('on')&&$('sheetIn').querySelector('#srcSh');if(p){const y=$('sheetIn').scrollTop;p.innerHTML=srcBody(srcGet(p.dataset.s),1);$('sheetIn').scrollTop=y}}
/* «Назад» с экрана источника ведёт к списку (раньше общего обработчика из pagetabs.js) */
document.addEventListener('click',e=>{if(!SRC_CUR||!e.target.closest||!e.target.closest('#stBack'))return;e.stopImmediatePropagation();e.preventDefault();SRC_CUR='';renderSet();$('stg').scrollTop=0},true);

/* ---------- выбор в шторке: для мастера и «Моих устройств»; after — что сделать после подключения ---------- */
function srcPick(after){SRC_AFTER=after||null;const L=SRC.filter(s=>!s.on());if(!L.length){openSrc();return}
 sheet(`<h2>Откуда брать данные</h2><div class="mut sm">Выбери приложение. Дальше решишь, что из него брать.</div><div class="mtl">${L.map(s=>`<button class="mtc" data-srcp="${s.id}" style="--c:#3a9be8">${srcIco(s,44)}<span class="nm" style="display:block;margin-top:10px">${s.n}</span><span class="mut xs">${s.sub}</span></button>`).join('')}</div><button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`)}
document.addEventListener('click',async e=>{const t=e.target;if(!t.closest)return;let b;
 if((b=t.closest('[data-srcset]'))){SRC_AFTER=null;openSrc(b.dataset.srcset);return}
 if((b=t.closest('[data-srcp]'))){sheet(`<div id="srcSh" data-s="${b.dataset.srcp}">${srcBody(srcGet(b.dataset.srcp),1)}</div>`);return}
 if(t.closest('#hcDiag')){hcDiagSheet();return}if(t.closest('#hcSet')){hcOpenPerm();return}/* #hcHist — общий обработчик в health.js */
 if((b=t.closest('[data-srck]'))){const id=b.dataset.s,s=srcGet(id),k=b.dataset.srck,c=srcCfg(id),was=srcTake(id,k),on=s.on();
  if(was&&srcKinds(s).filter(x=>srcTake(id,x[0])).length<2){toast(on?'Осталось одно. Чтобы убрать всё, нажми «Отключить»':'Оставь хотя бы одно');return}
  c.off=was?c.off.concat(k):c.off.filter(x=>x!==k);save();srcPaint();if(on&&!was){await s.sync();srcPaint()}return}
 if(!(b=t.closest('[data-srca]')))return;const s=srcGet(b.dataset.s),a=b.dataset.srca,sh=!!t.closest('#sheet');
 if(a==='back'){srcPick(SRC_AFTER);return}
 if(a==='off'){if(await ask('Отключить '+s.n+'? Уже полученные данные останутся.','Отключить')){s.off();srcPaint();renderHealth();toast('Отключено')}return}
 if(!s.nat()){toast('Работает в приложении на телефоне');return}
 if(a==='sync'){toast('Обновляю…');await s.sync();srcPaint();return}
 if(sh)closeSheet();await s.connect();srcPaint();const f=SRC_AFTER;if(sh&&f){SRC_AFTER=null;f()}});
