'use strict';
/* ================= ЖИВОЙ ПУЛЬС С БРАСЛЕТА =================
   Mi Band в режиме «Трансляция пульса» работает как обычный Bluetooth-пульсометр
   (стандартный сервис Heart Rate 180D / 2A37). Подходит и любой нагрудный датчик. */
const HRS='0000180d-0000-1000-8000-00805f9b34fb',HRC='00002a37-0000-1000-8000-00805f9b34fb';
const HR={id:null,bpm:0,at:0,log:[],busy:false,lis:[]};
function parseHrm(hex){const b=hexBytes(hex);if(b.length<2)return null;const v=b[0]&1?(b[1]|b[2]<<8):b[1];return v>25&&v<250?v:null}
const hrMax=()=>220-(S.profile.age||35);
function hrZone(v){const p=v/hrMax();return p<.6?['разминка','#7cc4ff']:p<.7?['жиросжигание','#22c55e']:p<.8?['кардио','#c8f04a']:p<.9?['тяжело','#f59e0b']:['предел','#ef4444']}
function hrOnValue(hex){const v=parseHrm(hex);if(!v)return;HR.bpm=v;HR.at=Date.now();HR.log.push([HR.at,v]);if(HR.log.length>20000)HR.log.splice(0,5000);hrPaint()}
function hrLive(){return HR.id&&Date.now()-HR.at<15000?HR.bpm:0}
function hrPill(){const v=hrLive();const z=v?hrZone(v):null;return`<button class="pill hrp" data-hr style="${z?'color:'+z[1]:''}">❤ <b id="hrV">${v||(HR.busy?'…':'пульс')}</b></button>`}
function hrPaint(){const v=hrLive();const z=v?hrZone(v):null;document.querySelectorAll('.hrp').forEach(p=>{p.style.color=z?z[1]:'';const b=p.querySelector('b');if(b)b.textContent=v||(HR.busy?'…':p.classList.contains('wot')?'подключить':'пульс')});
 const e=$('bkHr');if(e)e.innerHTML=v?`<span style="color:${z[1]}">❤ <b style="font-size:26px">${v}</b> · ${z[0]}</span>`:'<button class="pill" data-hr>❤ Подключить пульс с браслета</button>'}
function hrSummary(from){const L=HR.log.filter(x=>x[0]>=from);if(L.length<5)return{};return{hrAvg:Math.round(L.reduce((a,x)=>a+x[1],0)/L.length),hrMax:Math.max(...L.map(x=>x[1]))}}
async function hrDisconnect(){const B=BLE();for(const l of HR.lis){try{await l.remove()}catch(e){}}HR.lis=[];if(B&&HR.id){try{await B.stopNotifications({deviceId:HR.id,service:HRS,characteristic:HRC})}catch(e){}try{await B.disconnect({deviceId:HR.id})}catch(e){}}HR.id=null;HR.bpm=0;hrPaint()}
async function hrConnect(pick){const B=BLE();if(!B){toast('Пульс с браслета работает в приложении на телефоне');return}if(HR.busy)return;HR.busy=true;hrPaint();
 try{await B.initialize({androidNeverForLocation:false});if(!(await B.isEnabled()).value){toast('Включи Bluetooth на телефоне');return}
  let id=!pick&&S.settings.hrDevice;if(!id){const d=await B.requestDevice({services:[HRS]});id=d.deviceId;S.settings.hrDevice=id;S.settings.hrName=d.name||'пульсометр';if(typeof devList==='function'&&!devList().some(q=>q.type==='hr'||q.type==='band'))devList().push({id:uid(),type:'hr',brand:'',model:d.name||''});save()}
  await B.connect({deviceId:id,timeout:12000});HR.id=id;
  HR.lis.push(await B.addListener(`notification|${id}|${HRS}|${HRC}`,ev=>hrOnValue(ev&&ev.value)));
  HR.lis.push(await B.addListener(`disconnected|${id}`,()=>{HR.id=null;HR.bpm=0;hrPaint();if(S.active)setTimeout(()=>hrConnect().catch(()=>{}),4000)}));
  await B.startNotifications({deviceId:id,service:HRS,characteristic:HRC});toast('Пульс подключён: '+(S.settings.hrName||''))}
 catch(e){HR.id=null;if(!pick&&S.settings.hrDevice){HR.busy=false;hrHelp('Не удалось подключиться к «'+(S.settings.hrName||'браслету')+'».');return}
  const m=String(e.message||e);if(!/cancel/i.test(m))hrHelp('Браслет не найден.')}
 finally{HR.busy=false;hrPaint()}}
function hrHelp(head){sheet(`<h2>❤ Пульс вживую</h2>${head?`<div class="tip" style="margin:0 0 10px">${esc(head)}</div>`:''}
 <div class="mut">Чтобы Подход видел пульс вживую, включи на браслете или часах трансляцию пульса:</div>
 <ol style="padding-left:20px;margin:10px 0"><li style="margin:6px 0">На браслете открой <b>Настройки</b>.</li><li style="margin:6px 0">Найди <b>«Трансляция пульса»</b> (Heart rate broadcast) и включи.</li><li style="margin:6px 0">Оставь этот экран на браслете открытым и нажми кнопку ниже.</li></ol>
 <div class="mut sm">Подойдёт и любой нагрудный Bluetooth-пульсометр. Сон, шаги и история пульса приходят отдельно, через Health Connect.</div>
 <button class="btn" id="hrGo" style="margin-top:14px">Найти устройство</button>${HR.id?'<button class="btn sec" id="hrOff" style="margin-top:10px">Отключить</button>':''}<button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  el.querySelector('#hrGo').onclick=()=>{closeSheet();hrConnect(true)};const o=el.querySelector('#hrOff');if(o)o.onclick=()=>{closeSheet();hrDisconnect()}})}
document.addEventListener('click',e=>{if(!e.target.closest('[data-hr]'))return;if(hrLive()){const v=hrLive(),z=hrZone(v),mx=hrMax();
  sheet(`<div style="text-align:center"><div class="mut">Пульс сейчас</div><div style="font-size:64px;font-weight:800;color:${z[1]}">${v}</div><div>${z[0]} · ${Math.round(v/mx*100)}% от максимума</div></div>
  <div class="mut sm" style="margin-top:12px">Зоны для тебя: жиросжигание ${Math.round(mx*.6)}–${Math.round(mx*.7)}, кардио ${Math.round(mx*.7)}–${Math.round(mx*.8)}, тяжело от ${Math.round(mx*.8)}.</div>
  <div class="grid2" style="margin-top:14px"><button class="btn sec" id="hrOff2">Отключить</button><button class="btn" data-close>Закрыть</button></div>`,el=>el.querySelector('#hrOff2').onclick=()=>{closeSheet();hrDisconnect()});return}
 if(S.settings.hrDevice)hrConnect();else hrHelp()});
try{const L=JSON.parse(localStorage.getItem('podhod-chk-hr')||'[]').filter(x=>Date.now()-x[0]<3*3600e3);if(L.length)HR.log=L}catch(e){}
function hrKeep(){try{if(HR.log.length)localStorage.setItem('podhod-chk-hr',JSON.stringify(HR.log.slice(-3000)))}catch(e){}}
setInterval(()=>{if(HR.id||document.querySelector('.hrp'))hrPaint()},5000);
