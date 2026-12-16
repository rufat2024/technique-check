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
 box.innerHTML=L.length?L.map(x=>`<button class="srow dvit" data-dvid="${esc(x.id)}" style="width:100%;text-align:left;background:none;border:0;color:inherit;font:inherit"><span class="sgi" style="width:38px;height:38px;border-radius:12px;font-size:19px;flex:none">${x.kind?K[x.kind][0]:'📟'}</span><span class="sp"><b>${esc(x.name)}</b><div class="mut xs">${x.kind?K[x.kind][1]+' · ':''}${sig(x.rssi||-99)}</div></span><span class="mut">›</span></button>`).join(''):`<div class="mut sm" style="padding:10px 0">${DV.on?'Ищу устройства рядом…':'Ничего не найдено. Поднеси устройство ближе и проверь, что оно включено.'}</div>`;
 const st=$('dvSt');if(st)st.textContent=DV.on?'Идёт поиск…':'Поиск закончен'}
/* окно «Подключить устройство» */
function devFind(){const nat=!!BLE();
 sheet(`<h2>Подключить устройство</h2><div class="mut sm">Включи устройство и держи рядом с телефоном. Браслету или часам включи передачу пульса (в их приложении: «трансляция пульса» или похожий пункт).</div>
 <div class="row" style="margin-top:12px"><b class="sp">Рядом по Bluetooth</b><span class="mut xs" id="dvSt"></span></div><div class="list" id="dvList"><div class="mut sm" style="padding:10px 0">${nat?'Нажми «Искать».':'Поиск по Bluetooth работает в приложении на телефоне.'}</div></div>
 <button class="btn" id="dvScan" style="margin-top:10px">🔎 Искать</button>
 <button class="btn sec" id="dvHc" style="margin-top:10px">Браслет через общие данные здоровья</button>
 <button class="btn sec" id="dvMan" style="margin-top:10px">Ввести вручную</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  el.querySelector('#dvMan').onclick=()=>{dvScanStop();devManual()};
  el.querySelector('#dvHc').onclick=()=>{dvScanStop();closeSheet();if(typeof hcState==='function'&&hcState().on){hcSync(true);toast('Проверяю доступ и свежесть данных')}else{closeFull('stg');show('hl');if(typeof HC==='function'&&HC())hcConnect();else toast('Работает в приложении на телефоне')}};
  el.querySelector('#dvScan').onclick=dvScan;
  el.querySelector('#dvList').onclick=e=>{const b=e.target.closest('[data-dvid]');if(b)dvPick(DV.found[b.dataset.dvid])};
  if(nat)dvScan()})}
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
function dvSaveDev(type,x){const L=devList();let d=L.find(q=>q.bid===x.id)||L.find(q=>q.type===type&&!q.bid&&(!q.model||q.model===x.name));if(!d){d={id:uid(),type,brand:'',model:x.name};L.push(d)}d.bid=x.id;if(!d.model)d.model=x.name;d.seen=Date.now();save();return d}
function dvAfter(){if($('stg').classList.contains('on'))renderSet()}
/* подключение пульса с проверкой: ждём живое значение */
async function dvHr(x){const B=BLE();const type=/band|watch|часы|браслет|amazfit|fit/i.test(x.name)?'band':'hr';
 sheet(`<div style="text-align:center"><h2>❤ ${esc(x.name)}</h2><div style="font-size:64px;font-weight:800;margin:10px 0 0" id="dvBpm">—</div><div class="mut" id="dvHs">Подключаюсь…</div><div class="mut xs" id="dvBat" style="margin-top:6px"></div></div><button class="btn sec" id="dvX" style="margin-top:16px">Закрыть</button>`,el=>{el.querySelector('#dvX').onclick=()=>{clearInterval(dvHr.t);closeSheet();dvAfter()}});
 try{if(HR.id&&HR.id!==x.id)await hrDisconnect();S.settings.hrDevice=x.id;S.settings.hrName=x.name;const d=dvSaveDev(type,x);
  if(!HR.id)await hrConnect();
  if(!HR.id){const s=$('dvHs');if(s)s.textContent='Не удалось подключиться. Проверь, что устройство рядом и не занято другим приложением.';dvLog('пульс: нет подключения');return}
  const t0=Date.now();clearInterval(dvHr.t);dvHr.t=setInterval(()=>{const b=$('dvBpm'),s=$('dvHs');if(!b){clearInterval(dvHr.t);return}const v=hrLive();
   if(v&&Date.now()-HR.at<5000){b.textContent=v;s.textContent='Подключено, пульс идёт ✓';s.style.color='var(--ok)';if(!dvHr.ok){dvHr.ok=1;d.seen=Date.now();save();dvLog('пульс идёт: '+v)}}
   else if(Date.now()-t0>20000){s.textContent='Связь есть, но пульс не приходит. Включи на устройстве передачу пульса и попробуй снова.';s.style.color='var(--warn)';if(!dvHr.no){dvHr.no=1;dvLog('связь есть, пульса нет')}}
   else s.textContent='Связь есть, жду пульс…'},700);dvHr.ok=0;dvHr.no=0;
  try{const r=await B.read({deviceId:x.id,service:DV_BAT_S,characteristic:DV_BAT_C});const b=hexBytes(r.value)[0];if(b>=0&&b<=100){d.bat=b;save();const e=$('dvBat');if(e)e.textContent='Заряд '+b+'%';dvLog('заряд '+b+'%')}}catch(e){dvLog('заряд не читается: '+String(e&&e.message||e).slice(0,80))}}
 catch(e){const s=$('dvHs');if(s)s.textContent='Ошибка: '+String(e&&e.message||e).slice(0,80);dvLog('ошибка подключения: '+(e&&e.message||e))}}
/* строка статуса в списке устройств */
function dvStatus(x){const s=S.settings;const ago=typeof hcAgo==='function'?hcAgo:()=>'';
 if(x.type==='hr'||x.type==='band'){const mine=s.hrDevice&&(!x.bid||x.bid===s.hrDevice);const live=mine&&HR.id&&hrLive();let t=live?`<b style="color:var(--ok)">подключено · пульс ${live}</b>`:mine&&HR.id?'связь есть, пульса нет':mine?'не на связи'+(x.seen?' · была '+ago(x.seen):''):'пульс вживую не подключён';
  if(x.bat!=null)t+=' · заряд '+x.bat+'%';
  if(x.type==='band'){try{const h=hcState();t+=h.on?' · общие данные: обновлены '+ago(h.last):' · общие данные не подключены'}catch(e){}}return t}
 if(x.type==='scale'){const m=[...S.meas].reverse().find(q=>q.weight&&q.src&&q.src.weight==='ble');const any=[...S.meas].reverse().find(q=>q.weight);return m?'последнее взвешивание '+m.date.slice(8)+'.'+m.date.slice(5,7):any?'с весов ещё не взвешивались':'взвесься для проверки'}
 return''}
{const dr0=devRow;devRow=function(x){let h=dr0(x);const st=dvStatus(x);if(st)h=h.replace('</div></button>',`</div><div class="xs dvst" style="margin-top:2px">${st}</div></button>`);
  if((x.type==='hr'||x.type==='band')&&S.settings.hrDevice)h=h.replace('<button class="ib" data-devdel',`<button class="btn s sec" data-dvtest="${x.id}">Проверить</button><button class="ib" data-devdel`);return h}}
const devManual=devEdit;devEdit=function(id){if(id)return devManual(id);devFind()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-dvtest]');if(!b)return;e.stopPropagation();const x=devList().find(q=>q.id===b.dataset.dvtest);if(x)dvHr({id:x.bid||S.settings.hrDevice,name:devName(x)||S.settings.hrName||'устройство'})},true);
setInterval(()=>{if($('stg').classList.contains('on')&&$('devCard')&&$('devCard').open&&!document.querySelector('#stg input:focus'))document.querySelectorAll('#devCard .dvst').forEach((e,i)=>{const x=devList()[i];if(x)e.innerHTML=dvStatus(x)})},3000);
