/* ===== Подключение оборудования: поиск рядом по Bluetooth, подключение, проверка, статус ===== */
const DV={on:false,found:{},lis:null,t:null};
const DV_BAT_S='0000180f-0000-1000-8000-00805f9b34fb',DV_BAT_C='00002a19-0000-1000-8000-00805f9b34fb';
const dvLog=m=>{if(typeof dbgLog==='function')dbgLog('устройства',m)};
function dvKind(r){const u=(r.uuids||[]).map(x=>String(x).toLowerCase());const n=String(r.name||'').toLowerCase();
 if(u.some(x=>x.includes('180d')))return'hr';
 for(const k in (r.sd||{})){try{if(parseMiScale(k,r.sd[k]))return'scale'}catch(e){}}
 if(/scale|mibfs|xmtz|bfs|весы|body comp/.test(n))return'scale';
 if(/band|watch|hr|heart|polar|garmin|amazfit|fit|coros|suunto|wahoo|tickr|h10|oh1|verity|часы|браслет/.test(n))return'hr';return''}
async function dvScanStop(){DV.on=false;clearTimeout(DV.t);try{const B=BLE();if(B)await B.stopLEScan()}catch(e){}try{if(DV.lis)await DV.lis.remove()}catch(e){}DV.lis=null}
function dvOnResult(res){const id=res&&res.device&&res.device.deviceId;if(!id)return;const name=res.localName||res.device.name||'';const o=DV.found[id]=DV.found[id]||{id,first:Date.now()};
 if(name)o.name=name;o.rssi=res.rssi;o.uuids=res.uuids||o.uuids;o.sd=res.serviceData||o.sd;o.kind=dvKind(o)||o.kind||'';dvPaint()}
function dvPaint(){const box=$('dvList');if(!box)return;const L=Object.values(DV.found).filter(x=>x.name).sort((a,b)=>(b.kind?1:0)-(a.kind?1:0)||(b.rssi||-99)-(a.rssi||-99)).slice(0,14);
 const sig=r=>r>-60?'рядом':r>-78?'близко':'далеко';const K={hr:['❤','пульс'],scale:['⚖','весы']};
 box.innerHTML=L.length?L.map(x=>`<button class="srow dvit" data-dvid="${esc(x.id)}" style="width:100%;text-align:left;background:none;border:0;color:inherit;font:inherit"><span class="sgi" style="width:38px;height:38px;border-radius:12px;font-size:19px;flex:none">${x.kind?K[x.kind][0]:'🔧'}</span><span class="sp"><b>${esc(x.name)}</b><div class="mut xs">${x.kind?K[x.kind][1]+' · ':''}${sig(x.rssi||-99)}</div></span><span class="mut">›</span></button>`).join(''):'';
 const st=$('dvSt');if(st)st.textContent=DV.on?'Ищу рядом…':L.length?'Нажми на своё устройство':'Рядом ничего не нашлось';const sp=$('dvSpin');if(sp)sp.classList.toggle('on',DV.on);const sc=$('dvScan');if(sc)sc.style.visibility=DV.on?'hidden':''}
const devFind=()=>daStart();/* окно «Добавить устройство» живёт в devadd.js */
async function dvScan(){const B=BLE();if(!B){toast('Поиск по Bluetooth работает в приложении на телефоне');return}
 try{await B.initialize({androidNeverForLocation:false});if(!(await B.isEnabled()).value){toast('Включи Bluetooth на телефоне');dvLog('bluetooth выключен');return}
  await dvScanStop();if(typeof scaleStop==='function')await scaleStop();DV.found={};DV.on=true;dvPaint();dvLog('поиск начат');
  DV.lis=await B.addListener('onScanResult',dvOnResult);await B.requestLEScan({allowDuplicates:true,scanMode:2});
  DV.t=setTimeout(async()=>{await dvScanStop();dvPaint();dvLog('поиск закончен: '+Object.values(DV.found).filter(x=>x.name).map(x=>x.name+(x.kind?'('+x.kind+')':'')).join(', ').slice(0,240))},12000)}
 catch(e){await dvScanStop();dvPaint();dvLog('ошибка поиска: '+(e&&e.message||e));toast('Bluetooth: '+String(e&&e.message||e).slice(0,80))}}
async function dvPick(x){if(!x)return;await dvScanStop();dvLog('выбрано: '+x.name+' вид '+(x.kind||'?'));
 if(x.kind==='scale'){dvSaveDev('scale',x);S.settings.scaleName=x.name;save();
  sheet(`<h2>⚖ ${esc(x.name)}</h2><div class="tip up">Весы добавлены. Проверим: встань на них, вес запишется в замеры.</div><button class="btn" id="dvW" style="margin-top:12px">Взвеситься для проверки</button><button class="btn sec" data-close style="margin-top:10px">Позже</button>`,el=>{el.querySelector('#dvW').onclick=()=>{closeSheet();scaleStart()}});dvAfter();return}
 if(x.kind==='hr'){dvHr(x);return}
 sheet(`<h2>${esc(x.name)}</h2><div class="mut">Что это за устройство?</div><div class="grid2" style="margin-top:12px"><button class="btn" id="dvA">❤ Пульс (браслет, часы, датчик)</button><button class="btn sec" id="dvB2">⚖ Весы</button></div><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  el.querySelector('#dvA').onclick=()=>{x.kind='hr';dvHr(x)};el.querySelector('#dvB2').onclick=()=>{x.kind='scale';dvPick(x)}})}
/* x.dev: запись, которую подключают из мастера; если это устройство уже есть в списке, пустая новая запись не нужна */
function dvSaveDev(type,x){const L=devList(),t=x.dev&&L.find(q=>q.id===x.dev),own=L.find(q=>q.bid===x.id);if(t&&own&&own!==t)S.devices.splice(L.indexOf(t),1);let d=own||t||L.find(q=>q.type===type&&!q.bid&&(!q.model||q.model===x.name));if(!d){d={id:uid(),type,brand:'',model:x.name,k:type};L.push(d)}d.bid=x.id;if(!d.model)d.model=x.name;d.seen=Date.now();save();return d}
function dvAfter(){if($('stg').classList.contains('on'))renderSet();if($('onb').classList.contains('on')&&ONB_STEPS[OB.i]==='dev')onbDraw()}
/* подключение пульса с проверкой: ждём живое значение */
async function dvHr(x){const B=BLE();
 /* прежний датчик не теряем: если новый не дал пульс, возвращаем его */
 const old={id:S.settings.hrDevice||'',name:S.settings.hrName||''};let back=async()=>{back=()=>{};if(!old.id||old.id===x.id||S.settings.hrDevice!==x.id)return;if(HR.id===x.id)await hrDisconnect();S.settings.hrDevice=old.id;S.settings.hrName=old.name;save();dvLog('возвращён прежний датчик');hbgDev();dvAfter()};
 const type=/band|watch|часы|браслет|amazfit|fit/i.test(x.name)?'band':'hr';
 sheet(`<div style="text-align:center"><h2>❤ ${esc(x.name)}</h2><div style="font-size:64px;font-weight:800;margin:10px 0 0" id="dvBpm">—</div><div class="mut" id="dvHs">Подключаюсь…</div><div class="mut xs" id="dvBat" style="margin-top:6px"></div></div><button class="btn sec" id="dvX" style="margin-top:16px">Закрыть</button>`,el=>{el.querySelector('#dvX').onclick=()=>{clearInterval(dvHr.t);const no=!dvHr.ok&&HR.id;closeSheet();dvAfter();if(no)back()}});
 try{if(HR.id&&HR.id!==x.id)await hrDisconnect();S.settings.hrDevice=x.id;S.settings.hrName=x.name;const d=dvSaveDev(type,x);
  if(!HR.id)await hrConnect(false,true);
  if(!HR.id){back();const s=$('dvHs');if(s)s.textContent='Не удалось подключиться. Проверь, что устройство рядом и не занято другим приложением.';dvLog('пульс: нет подключения');return}
  const t0=Date.now();clearInterval(dvHr.t);dvHr.ok=0;dvHr.no=0;dvHr.t=setInterval(()=>{const b=$('dvBpm'),s=$('dvHs');if(!b){clearInterval(dvHr.t);if(!dvHr.ok)back();return}const v=hrLive();
   if(v&&Date.now()-HR.at<5000){b.textContent=v;s.textContent='Подключено, пульс идёт ✓';s.style.color='var(--ok)';if(!dvHr.ok){dvHr.ok=1;d.seen=Date.now();save();hbgDev();dvLog('пульс идёт: '+v)}}
   else if(Date.now()-t0>20000){s.textContent='Связь есть, но пульс не приходит. Включи на устройстве передачу пульса и попробуй снова.';s.style.color='var(--warn)';if(!dvHr.no){dvHr.no=1;dvLog('связь есть, пульса нет')}}
   else s.textContent='Связь есть, жду пульс…'},700);
  try{const r=await B.read({deviceId:x.id,service:DV_BAT_S,characteristic:DV_BAT_C});const b=hexBytes(r.value)[0];if(b>=0&&b<=100){d.bat=b;save();const e=$('dvBat');if(e)e.textContent='Заряд '+b+'%';dvLog('заряд '+b+'%')}}catch(e){dvLog('заряд не читается: '+String(e&&e.message||e).slice(0,80))}}
 catch(e){back();const s=$('dvHs');if(s)s.textContent='Ошибка: '+String(e&&e.message||e).slice(0,80);dvLog('ошибка подключения: '+(e&&e.message||e))}}
/* одно устройство = одна карточка: дубли (тот же браслет как датчик пульса и как браслет) склеиваются */
const DV_BAND=/band|watch|часы|браслет|amazfit/i;
function devTidy(){const L=devList();let ch=false;const nm=x=>(x.model||'').trim().toLowerCase();
 for(let i=0;i<L.length;i++){const a=L[i];if(a.type!=='hr'&&a.type!=='band')continue;
  for(let j=L.length-1;j>i;j--){const b=L[j];if(b.type!=='hr'&&b.type!=='band')continue;const same=(a.bid&&b.bid&&a.bid===b.bid)||(nm(a)&&nm(a)===nm(b)&&(a.brand||'')===(b.brand||'')&&!(a.bid&&b.bid))||(!nm(a)||!nm(b))&&!(a.brand&&b.brand)&&!(a.k&&b.k)&&!(a.bid&&b.bid)&&DV_BAND.test((a.model||'')+(b.model||''));if(!same)continue;
   if(b.type==='band'||DV_BAND.test(b.model||''))a.type='band';a.bid=a.bid||b.bid;a.model=a.model||b.model;a.brand=a.brand||b.brand;a.seen=Math.max(a.seen||0,b.seen||0)||undefined;if(a.bat==null)a.bat=b.bat;L.splice(j,1);ch=true}
  if(a.type==='hr'&&DV_BAND.test(a.model||'')){a.type='band';ch=true}}
 /* весы, записанные под именем браслета: имя ошибочное, убираем его */
 L.forEach(x=>{if(x.type==='scale'&&x.model&&DV_BAND.test(x.model)&&L.some(q=>(q.type==='band'||q.type==='hr')&&nm(q)===nm(x))){x.model='';x.brand='';delete x.bid;ch=true;if(DV_BAND.test(S.settings.scaleName||''))S.settings.scaleName=''}});
 if(ch)save();return L}
const DV_GRP=[['band','Браслеты и часы','#35c26b'],['hr','Датчики пульса','#ef5d7a'],['scale','Весы','#5b6cf0'],['bike','Тренажёры','#f5a623'],['other','Другое','#8b93a1']];
/* без адреса «своим» считаем только то, что не из мастера и когда адрес больше ничей (записи до 5.53) */
function dvMine(x){const s=S.settings;return !!s.hrDevice&&(x.bid?x.bid===s.hrDevice:!x.k&&!devList().some(q=>q.bid===s.hrDevice))}
const dvNoDir=x=>x.dir==='n'||x.dir==='x';
/* три строки карточки: синхронизация, состояние (текст и цвет точки) */
function dvInfo(x){const ago=typeof hcAgo==='function'?hcAgo:()=>'';let sync='ещё не было',st='',dot='off';
 if(x.dir==='x')return{sync:'недоступна',st:'Не работает с Android',dot};
 if(dvNoDir(x)&&(x.type==='band'||x.type==='scale')){let t=0;try{const h=hcState();if(h.on)t=h.last}catch(e){}return{sync:t?ago(t):sync,st:t?'Через сторонние данные':'Нужен источник данных',dot:t?'ok':'warn'}}
 if(x.type==='hr'||x.type==='band'){const mine=dvMine(x);const live=mine&&HR.id&&hrLive();let t=live?Date.now():(x.seen||0);if(x.type==='band'){try{const h=hcState();if(h.on&&h.last>t)t=h.last}catch(e){}}
  if(t)sync=live?'только что':ago(t);
  if(live){st='На связи · пульс '+live;dot='ok'}else if(mine&&HR.id){st='Связь есть, пульса нет';dot='warn'}else if(mine){st='Не на связи';dot='warn'}else st='Не подключён';
  if(x.bat!=null)st+=' · заряд '+x.bat+'%'}
 else if(x.type==='scale'){const m=[...S.meas].reverse().find(q=>q.weight&&q.src&&q.src.weight==='ble');if(m){sync=m.date.slice(8)+'.'+m.date.slice(5,7);st='Готовы';dot='ok'}else st='Ещё не взвешивались'}
 else{sync='не нужна';st=x.type==='bike'&&(!x.k||x.model==='Велотренажёр')?'В инвентаре':'В списке';dot='ok'}
 return{sync,st,dot}}
/* значок: по типу из мастера, у старых записей браслет узнаём по названию */
const devIc=x=>x.k&&DA_T[x.k]?DA_T[x.k].ic:x.type==='band'&&/band|браслет/i.test(x.model||'')?DA_T.band.ic:(DEV_T[x.type]||DEV_T.other)[0];
function dvStatus(x){return dvInfo(x).st}
devRow=function(x){const T=DEV_T[x.type]||DEV_T.other,I=dvInfo(x),c=(DV_GRP.find(g=>g[0]===x.type)||DV_GRP[4])[2];let b='';
 const src='<button class="dvbt go" data-dvsrc>📊 Источник</button>';
 if(x.dir==='x')b='';else if(x.type==='scale'&&dvNoDir(x))b=src+'<button class="dvbt" data-dvw>⚖ Записать</button>';
 else if(x.type==='band'&&dvNoDir(x))b=src;
 else if(x.type==='scale')b='<button class="dvbt go" data-dev="scale">⚖ Взвеситься</button>';
 else if(x.type==='hr'||x.type==='band'){if(dvMine(x))b=`<button class="dvbt" data-dvtest="${esc(x.id)}">✓ Проверить</button><button class="dvbt" data-dev="hrDel">⏻ Отключить</button>`;else b=x.bid?`<button class="dvbt go" data-dvtest="${esc(x.id)}">⚡ Подключить</button>`:x.k?`<button class="dvbt go" data-dvlink="${esc(x.id)}">⚡ Подключить</button>`:'<button class="dvbt go" data-dev="hr">⚡ Подключить</button>'}
 else b=`<button class="dvbt" data-devedit="${esc(x.id)}">✎ Изменить</button>`;
 return`<div class="dvc" data-dvc="${esc(x.id)}" style="--c:${c}"><button class="dvh" data-devedit="${esc(x.id)}"><span class="sgi">${devIc(x)}</span><b class="dvn">${esc(devName(x))}</b><span class="dvdot ${I.dot}"></span></button>
 <div class="dvl"><span>Синхронизация</span><b class="dvsy">${I.sync}</b></div><div class="dvl"><span>Состояние</span><b class="dvst">${I.st}</b></div>
 <div class="dvb">${b}<button class="dvbt del" data-devdel="${esc(x.id)}">✕ Удалить</button></div></div>`};
devRows=function(){const L=devTidy();return DV_GRP.map(g=>{const A=L.filter(x=>(DEV_T[x.type]?x.type:'other')===g[0]);return A.length?`<div class="dvg">${g[1]}</div>`+A.map(devRow).join(''):''}).join('')};
const devManual=devEdit;devEdit=function(id){if(id)return devManual(id);devFind()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-dvtest]');if(!b)return;e.stopPropagation();const x=devList().find(q=>q.id===b.dataset.dvtest);if(x)dvHr({id:x.bid||S.settings.hrDevice,name:devName(x)||S.settings.hrName||'устройство'})},true);
setInterval(()=>{if(!$('stg').classList.contains('on')||!$('devCard')||!$('devCard').open||document.querySelector('#stg input:focus'))return;document.querySelectorAll('#devCard .dvc').forEach(e=>{const x=devList().find(q=>q.id===e.dataset.dvc);if(!x)return;const I=dvInfo(x);e.querySelector('.dvsy').textContent=I.sync;e.querySelector('.dvst').textContent=I.st;e.querySelector('.dvdot').className='dvdot '+I.dot})},3000);
