'use strict';
/* ================= ЖИВОЙ ПУЛЬС С БРАСЛЕТА =================
   Mi Band в режиме «Трансляция пульса» работает как обычный Bluetooth-пульсометр
   (стандартный сервис Heart Rate 180D / 2A37). Подходит и любой нагрудный датчик. */
const HRS='0000180d-0000-1000-8000-00805f9b34fb',HRC='00002a37-0000-1000-8000-00805f9b34fb';
const HR={id:null,bpm:0,at:0,log:[],busy:false,lis:[],n:0,rt:0};/* n — неудач подряд, rt — таймер повтора */
function parseHrm(hex){const b=hexBytes(hex);if(b.length<2)return null;const v=b[0]&1?(b[1]|b[2]<<8):b[1];return v>25&&v<250?v:null}
const hrMax=()=>220-(S.profile.age||35);
function hrZone(v){const p=v/hrMax();return p<.6?['разминка','#7cc4ff']:p<.7?['жиросжигание','#22c55e']:p<.8?['кардио','#c8f04a']:p<.9?['анаэробная','#f59e0b']:['максимум','#ef4444']}
function hrOnValue(hex){const v=parseHrm(hex);if(!v)return;HR.n=0;HR.bpm=v;HR.at=Date.now();HR.log.push([HR.at,v]);if(HR.log.length%10===0&&typeof hrKeep==='function')hrKeep();if(HR.log.length>20000)HR.log.splice(0,5000);hrPaint()}
function hrLive(){return HR.id&&Date.now()-HR.at<15000?HR.bpm:0}
function hrPaint(){const v=hrLive();const z=v?hrZone(v):null;{const l=$('woHrL');if(l){const t=hrLine();l.textContent=t?(z?z[0]+' · ':'')+t:''}}document.querySelectorAll('.hrp').forEach(p=>{p.style.color=z?z[1]:'';const b=p.querySelector('b');if(b)b.textContent=v||(HR.busy||HR.rt?'ищу…':p.classList.contains('big')?'—':p.classList.contains('wot')?'подключить':'пульс')});
 const e=$('bkHr');if(e)e.innerHTML=v?`<span style="color:${z[1]}">❤ <b style="font-size:26px">${v}</b> · ${z[0]}</span>`:'<button class="pill" data-hr>❤ Подключить пульс</button>'}
const HR_ZN=['Разминка','Жиросжигание','Кардио (аэробная)','Анаэробная','Максимум'],HR_ZF=[0,.6,.7,.8,.9,1.2],HR_ZC=['#7cc4ff','#22c55e','#c8f04a','#f59e0b','#ef4444'];
function hrSummary(from,to){to=to||Date.now();let L=HR.log.filter(x=>x[0]>=from&&x[0]<=to),cap=10;
 /* живой пульс идёт только при открытом экране: дыры (приложение свёрнуто) закрываем минутными замерами фоновой службы */
 try{const o=(hcState().own||[]).filter(x=>x[0]*1000>=from-30000&&x[0]*1000<=to).map(x=>[x[0]*1000,x[1]]);
  if(L.length<5){if(o.length>=3){L=o;cap=90}}else{const add=o.filter(x=>!L.some(y=>Math.abs(y[0]-x[0])<45000));if(add.length){L=L.concat(add).sort((p,q)=>p[0]-q[0]);cap=90}}}catch(e){}
 if(L.length<(cap>10?3:5))return{};const mx=hrMax(),z=[0,0,0,0,0];
 L.forEach((x,i)=>{const dt=i?Math.min(cap,(x[0]-L[i-1][0])/1000):(cap>10?60:1),p=x[1]/mx;z[p<.6?0:p<.7?1:p<.8?2:p<.9?3:4]+=dt});
 const n=Math.min(48,L.length),st=L.length/n,s=[];for(let i=0;i<n;i++){const a=L.slice(Math.floor(i*st),Math.max(Math.floor(i*st)+1,Math.floor((i+1)*st)));s.push(Math.round(a.reduce((q,x)=>q+x[1],0)/a.length))}
 return{hrAvg:Math.round(L.reduce((a,x)=>a+x[1],0)/L.length),hrMax:Math.max(...L.map(x=>x[1])),hrMin:Math.min(...L.map(x=>x[1])),hrZ:z.map(Math.round),hrS:s}}
function hrLine(){const a=S.active;if(!a)return'';const h=hrSummary(a.start);return h.hrAvg?`средний ${h.hrAvg} · мин ${h.hrMin} · макс ${h.hrMax}`:''}
function hrBlock(h){if(!h.hrAvg)return'';const T=(h.hrZ||[]).reduce((a,b)=>a+b,0),S2=h.hrS||[];let sp='';
 if(S2.length>3){const lo=Math.min(...S2)-3,hi=Math.max(...S2)+3,W=300,H=70,pt=S2.map((v,i)=>[(i/(S2.length-1)*W).toFixed(1),(H-(v-lo)/(hi-lo)*H).toFixed(1)]);
  sp=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:70px;margin-top:8px" preserveAspectRatio="none"><path d="M0 ${H} L${pt.map(p=>p.join(' ')).join(' L')} L${W} ${H}Z" fill="#ef444422"/><path d="M${pt.map(p=>p.join(' ')).join(' L')}" fill="none" stroke="#ef4444" stroke-width="2.5" stroke-linejoin="round"/></svg>`}
 const mx=hrMax(),ft=v=>v>=60?Math.floor(v/60)+' мин'+(v%60&&v<600?' '+v%60+' с':''):v+' с';
 const zb=T>0&&typeof hrZoneTiles==='function'?hrZoneTiles(h.hrZ,HR_ZN,false,HR_ZC,'Время в зонах пульса'):T>0?`<h3 style="margin-top:12px;font-size:14px">Время в зонах пульса</h3><div style="display:flex;height:12px;border-radius:6px;overflow:hidden;margin-top:8px">${h.hrZ.map((v,i)=>v?`<i style="flex:${v};background:${HR_ZC[i]}"></i>`:'').join('')}</div><div class="hrzt">${h.hrZ.map((v,i)=>`<div class="hrzr${v?'':' off'}"><i style="background:${HR_ZC[i]}"></i><span class="sp">${HR_ZN[i]}<em>${i?Math.round(mx*HR_ZF[i]):'до '+Math.round(mx*.6)}${i&&i<4?'–'+Math.round(mx*HR_ZF[i+1]):i?'+':''}</em></span><b>${v?ft(v):'—'}</b><u>${Math.round(v/T*100)}%</u></div>`).join('')}</div>`:'';
 return`<div class="card hrblk" style="text-align:left"><div class="row"><h3 class="sp">❤ Пульс</h3></div><div class="wotr" style="margin-top:6px"><div class="wot"><span class="mut xs">средний</span><b>${h.hrAvg}</b></div><div class="wot"><span class="mut xs">мин</span><b>${h.hrMin||'—'}</b></div><div class="wot"><span class="mut xs">макс</span><b>${h.hrMax||'—'}</b></div></div>${sp}${zb}</div>`}
/* подписки прежней связи снимаются перед новой: иначе каждый удар приходил бы по нескольку раз */
async function hrUnlis(){const L=HR.lis;HR.lis=[];for(const l of L){try{await l.remove()}catch(e){}}}
/* связь пропала сама: в тренировке ищем датчик дальше, с нарастающей паузой и без окон поверх тренировки. Статус виден в плашке пульса */
const HR_WAIT=[4,8,15,30,60,120];
function hrLost(){HR.id=null;HR.bpm=0;hrUnlis();hrPaint();hrRetry()}
function hrRetry(){clearTimeout(HR.rt);HR.rt=0;if(!S.active||!S.settings.hrDevice||HR.id||typeof pmNo==='function'&&pmNo('bt')){hrPaint();return}
 const s=HR_WAIT[Math.min(HR.n++,HR_WAIT.length-1)];HR.rt=setTimeout(()=>{HR.rt=0;if(HR.busy||typeof HRD==='object'&&HRD.busy)return hrRetry();if(S.active&&!HR.id)hrConnect(false,true).catch(()=>{});else hrPaint()},s*1000);hrPaint()}
async function hrDisconnect(){clearTimeout(HR.rt);HR.rt=0;HR.n=0;const B=BLE();await hrUnlis();if(B&&HR.id){try{await B.stopNotifications({deviceId:HR.id,service:HRS,characteristic:HRC})}catch(e){}try{await B.disconnect({deviceId:HR.id})}catch(e){}}HR.id=null;HR.bpm=0;hrPaint()}
async function hrConnect(pick,quiet){/* quiet: подключаемся сами или из окна подключения, ошибку покажет плашка или то окно */const B=BLE();if(!B){if(!quiet)toast('Живой пульс работает в приложении на телефоне');return}if(HR.busy)return;clearTimeout(HR.rt);HR.rt=0;HR.busy=true;hrPaint();let id='',again=false;
 try{await B.initialize({androidNeverForLocation:false});if(!(await B.isEnabled()).value){if(quiet)again=true;else toast('Включи Bluetooth на телефоне');return}
  id=!pick&&S.settings.hrDevice;if(!id){const d=await B.requestDevice({services:[HRS]});id=d.deviceId;S.settings.hrDevice=id;S.settings.hrName=d.name||'пульсометр';if(typeof devList==='function'&&!devList().some(q=>q.type==='hr'||q.type==='band'))devList().push({id:uid(),type:'hr',brand:'',model:d.name||''});save();hbgDev()}
  await B.connect({deviceId:id,timeout:12000});await hrUnlis();HR.id=id;
  HR.lis.push(await B.addListener(`notification|${id}|${HRS}|${HRC}`,ev=>hrOnValue(ev&&ev.value)));
  HR.lis.push(await B.addListener(`disconnected|${id}`,hrLost));
  await B.startNotifications({deviceId:id,service:HRS,characteristic:HRC});if(!quiet||!HR.n)toast('Пульс подключён: '+(S.settings.hrName||''))}
 catch(e){HR.id=null;await hrUnlis();/* связь могла остаться открытой, когда не удалось включить передачу */if(id)try{await B.disconnect({deviceId:id})}catch(x){}if(quiet){again=true;/* 't': подсказка раз за тренировку, дальше ищем молча */const t=S.active&&S.active.start;if(quiet==='t'&&t&&HR.told!==t){HR.told=t;toast('Пульсометр не отвечает. Подключить: нажми ❤')}return}if(!pick&&S.settings.hrDevice){HR.busy=false;again=true;hrHelp('Не удалось подключиться к «'+(S.settings.hrName||'устройству')+'».');return}
  const m=String(e.message||e);if(!/cancel/i.test(m))hrHelp('Устройство не найдено.')}
 finally{HR.busy=false;hrPaint();if(again)hrRetry()}}
function hrHelp(head){sheet(`<div class="row hlpH" style="margin-bottom:10px"><span class="sgi" style="--c:#ef5b6b">❤️</span><h2 class="sp" style="margin:0">Пульс вживую</h2></div>${head?`<div class="tip" style="margin:0 0 10px">${esc(head)}</div>`:''}
 <div class="sm" style="margin-bottom:12px">Чтобы NookFit видел пульс вживую, устройство должно передавать его по Bluetooth.</div>
 ${typeof guideSteps==='function'?guideSteps(['<b>Нагрудный датчик:</b> надень, он включится сам.','<b>Часы или браслет:</b> в настройках устройства найди и включи «Трансляция пульса» (Heart rate broadcast).','Нажми «Найти устройство» и выбери своё в списке.'],'#ef5b6b'):''}
 <div class="mut xs" style="margin-top:12px">Сон, шаги и история пульса приходят отдельно, через «Сторонние данные».</div>
 <button class="btn" id="hrGo" style="margin-top:14px">Найти устройство</button>${HR.id?'<button class="btn sec" id="hrOff" style="margin-top:10px">Отключить</button>':''}<button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  el.querySelector('#hrGo').onclick=()=>{closeSheet();hrConnect(true)};const o=el.querySelector('#hrOff');if(o)o.onclick=()=>{closeSheet();hrDisconnect()}})}
document.addEventListener('click',e=>{if(!e.target.closest('[data-hr]'))return;if(hrLive()){const v=hrLive(),z=hrZone(v),mx=hrMax();
  sheet(`<div style="text-align:center"><div class="mut">Пульс сейчас</div><div style="font-size:64px;font-weight:800;color:${z[1]}">${v}</div><div>${z[0]} · ${Math.round(v/mx*100)}% от максимума</div></div>
  <div class="mut sm" style="margin-top:12px">Зоны для тебя: жиросжигание ${Math.round(mx*.6)}–${Math.round(mx*.7)}, кардио ${Math.round(mx*.7)}–${Math.round(mx*.8)}, анаэробная от ${Math.round(mx*.8)}.</div>
  <div class="grid2" style="margin-top:14px"><button class="btn sec" id="hrOff2">Отключить</button><button class="btn" data-close>Закрыть</button></div>`,el=>el.querySelector('#hrOff2').onclick=()=>{closeSheet();hrDisconnect()});return}
 if(S.settings.hrDevice)hrConnect();else hrHelp()});
try{const L=JSON.parse(localStorage.getItem('podhod-chk-hr')||'[]').filter(x=>Date.now()-x[0]<3*3600e3);if(L.length)HR.log=L}catch(e){}
function hrKeep(){try{if(HR.log.length)localStorage.setItem('podhod-chk-hr',JSON.stringify(HR.log.slice(-3000)))}catch(e){}}
setInterval(()=>{if(HR.id||document.querySelector('.hrp'))hrPaint()},5000);
