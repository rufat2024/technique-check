'use strict';
/* ================= ВЕСЫ XIAOMI ПО BLUETOOTH =================
   Mi Smart Scale 2 (сервис 181D) и Mi Body Composition Scale 2 (181B) передают вес
   в открытом виде в рекламных пакетах. Слушаем эфир, пока человек стоит на весах. */
const BLE=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BluetoothLe;
const hexBytes=h=>{const o=[];String(h||'').replace(/[^0-9a-f]/gi,'').replace(/../g,b=>o.push(parseInt(b,16)));return o};
/* -> {kg, stable, removed, imp} или null */
function parseMiScale(uuid,hex){const b=hexBytes(hex);const u=String(uuid).toLowerCase();
 if(u.includes('181d')&&b.length>=3){const c=b[0];const raw=b[1]|b[2]<<8;const kg=c&1?raw/100*.453592:c&16?raw/100/2:raw/200;return{kg,stable:!!(c&32),removed:!!(c&128),imp:null}}
 if(u.includes('181b')&&b.length>=13){const c0=b[0],c1=b[1];const raw=b[11]|b[12]<<8;const kg=c0&1?raw/100*.453592:c0&16?raw/100/2:raw/200;const imp=b[9]|b[10]<<8;
  return{kg,stable:!!(c1&32),removed:!!(c1&128),imp:c1&2&&imp>0&&imp<3000?imp:null}}
 return null}
/* оценка % жира по сопротивлению тела (формула семейства Mi Body Composition) */
function fatFromImp(kg,imp,height,age,sex){if(!imp||!height||!age)return null;let lbm=height*9.058/100*(height/100)+kg*.32+12.226-imp*.0068-age*.0542;
 const f=sex==='f';const c=f?(age<=49?9.25:7.25):.8;let k=1;if(!f&&kg<61)k=.98;else if(f&&kg>60){k=.96;if(height>160)k*=1.03}else if(f&&kg<50){k=1.02;if(height>160)k*=1.03}
 let fat=(1-(lbm-c)*k/kg)*100;if(fat>63)fat=75;return fat>3&&fat<70?Math.round(fat*10)/10:null}
/* onlyKg: модель передаёт только вес (сервис 181D), состава тела ждать незачем */
const SC={on:false,lis:null,t:null,seen:{},best:null};
async function scaleStop(){SC.on=false;clearTimeout(SC.t);try{const B=BLE();if(B)await B.stopLEScan()}catch(e){}try{if(SC.lis)await SC.lis.remove()}catch(e){}SC.lis=null}
function scaleSave(r){const p=S.profile;const d=today();let rec=S.meas.find(m=>m.date===d);if(!rec){rec={date:d};S.meas.push(rec)}
 if(SC.nm)S.settings.scaleName=SC.nm;if(typeof devList==='function'&&!devList().some(q=>q.type==='scale'))devList().push({id:uid(),type:'scale',brand:'',model:SC.nm||''});rec.weight=Math.round(r.kg*10)/10;rec.src=rec.src||{};rec.src.weight='ble';const fat=fatFromImp(r.kg,r.imp,p.height,p.age,p.sex);if(r.imp)rec.imp=r.imp;if(fat!=null){rec.fat=fat;rec.src.fat='ble'}
 S.meas.sort((a,b)=>a.date<b.date?-1:1);save();return{w:rec.weight,fat}}
function scaleOnResult(res){const sd=res.serviceData||{};const nm=res.localName||(res.device&&res.device.name)||'',id=(res.device&&res.device.deviceId)||'';if(nm)SC.seen[nm]=1;
 for(const u in sd){const r=parseMiScale(u,sd[u]);if(!r||!(r.kg>10&&r.kg<300))continue;
  /* имя берём только из пакета с весом: раньше весы назывались именем колонки или браслета рядом. На кого встали первым, того и слушаем до конца */
  if(SC.id&&id&&id!==SC.id)continue;if(id&&!r.removed)SC.id=id;if(nm)SC.nm=nm;SC.found=true;SC.onlyKg=u.toLowerCase().includes('181d');const el=$('scW');if(el){el.textContent=num(r.kg.toFixed(1));$('scSt').textContent=r.removed?'Встань на весы':r.stable?'Готово!':'Стой ровно, взвешиваю…'}
  {const k=[r.kg,r.stable?1:0,r.removed?1:0,r.imp||0].join('/');if(k!==SC.lk&&typeof dbgLog==='function'){SC.lk=k;/* сам вес в журнал не пишем */dbgLog('весы',(nm||'?')+' '+u.slice(4,8)+' вес пришёл'+(r.stable?', устоялся':'')+(r.removed?', сошёл с весов':'')+(r.imp?', сопротивление есть':''))}}
  if(r.stable&&!r.removed){if(r.imp){SC.best=r;clearTimeout(SC.fin);SC.fin=setTimeout(scaleFinish,300)}else if(SC.onlyKg){SC.best=r;if(!SC.fin0){SC.fin0=Date.now();clearTimeout(SC.fin);SC.fin=setTimeout(scaleFinish,600)}}else{if(!SC.best||!SC.best.imp)SC.best=r;if(!SC.fin0){SC.fin0=Date.now();const st=$('scSt');if(st)st.textContent='Вес есть. Жду состав тела: стой босиком, не сходи…'}clearTimeout(SC.fin);SC.fin=setTimeout(scaleFinish,Math.max(600,7000-(Date.now()-SC.fin0)))}}}}
async function scaleFinish(){if(!SC.best||!SC.on)return;const r=SC.best;await scaleStop();if(SC.gone)return;const p=S.profile,o={w:Math.round(r.kg*10)/10,fat:fatFromImp(r.kg,r.imp,p.height,p.age,p.sex)};beep(2,988);buzz(150);
 sheet(`<div style="text-align:center"><div class="mut">Весы показали</div><div style="font-size:54px;font-weight:800">${num(o.w)} <small style="font-size:22px">кг</small></div>${o.fat!=null?`<div style="font-size:20px">жир ≈ <b>${num(o.fat)}%</b></div>${(c=>c?`<div style="margin-top:6px">оценка тела <b>${c.score}</b> из 100 · мышцы ${num(c.muscle)} кг · вода ${num(c.water)}%</div>`:'')(bodyComp(o.w,o.fat,S.profile))}<div class="mut xs">полный разбор в «Замерах»: нажми на любой показатель</div>`:SC.onlyKg?'<div class="mut sm">Эта модель измеряет только вес. Процент жира можно вписать в замер вручную.</div>':'<div class="mut sm">Процент жира эти весы не передали (нужны весы с анализом состава тела, босые сухие ноги на всех четырёх пластинах; постой, пока цифра не перестанет мигать).</div>'}</div>${o.fat==null&&!SC.onlyKg?'<button class="btn out" id="scAgain" style="margin-top:14px">Взвеситься ещё раз</button>':''}<div class="grid2" style="margin-top:16px"><button class="btn sec" id="scNo">Отмена</button><button class="btn" id="scOk">Сохранить</button></div>`,el=>{{const a=el.querySelector('#scAgain');if(a)a.onclick=()=>{closeSheet();scaleStart()}}el.querySelector('#scNo').onclick=()=>{closeSheet();toast('Взвешивание не сохранено')};el.querySelector('#scOk').onclick=()=>{scaleSave(r);closeSheet();toast('Записано в замеры');render();if($('stg').classList.contains('on'))renderSet()}})}
async function scaleStart(){const B=BLE();if(!B){toast('Весы по Bluetooth работают в приложении на телефоне');return}
 try{await B.initialize({androidNeverForLocation:false});const en=await B.isEnabled();if(!en.value){toast('Включи Bluetooth на телефоне');return}
  await scaleStop();SC.on=true;SC.gone=false;const run=SC.run=(SC.run||0)+1;SC.seen={};SC.nm='';SC.id='';SC.onlyKg=false;SC.best=null;SC.found=false;SC.fin0=0;SC.lk='';
  SC.lis=await B.addListener('onScanResult',scaleOnResult);await B.requestLEScan({allowDuplicates:true,scanMode:2});
  sheet(`<div style="text-align:center"><h2>⚖ Встань на весы</h2><div class="mut sm">Босиком, на твёрдом полу. Приложение весов в это время лучше закрыть.</div><div style="font-size:64px;font-weight:800;margin:14px 0 0" id="scW">—</div><div class="mut" id="scSt">Ищу весы…</div></div><button class="btn sec" id="scX" style="margin-top:16px">Отмена</button>`,el=>el.querySelector('#scX').onclick=()=>closeSheet());
  /* окно ушло любым способом («Назад», касание фона, другое окно): поиск сразу остановлен, итог поверх другой формы не всплывёт */
  sheetOff(()=>{if(SC.run!==run)return;SC.gone=true;if(SC.on)scaleStop()});
  SC.t=setTimeout(async()=>{if(!SC.on)return;await scaleStop();if(SC.gone)return;const names=Object.keys(SC.seen).filter(n=>/mi|scale|xiaomi|xmtz|body/i.test(n));
   sheet(`<h2>${SC.found?'Вес не зафиксировался':'Весы не найдены'}</h2><div class="mut">${SC.found?'Постой на весах неподвижно, пока цифра не перестанет мигать, и попробуй снова.':'NookFit читает весы, которые передают вес по открытому стандарту Bluetooth. Некоторые модели шифруют данные, с ними напрямую не получится: вес придёт из «Сторонних данных» или впиши его вручную.'}${names.length?'<br><br>Рядом видны: '+esc(names.join(', ')):''}</div><button class="btn" id="scRe" style="margin-top:14px">Попробовать ещё раз</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>el.querySelector('#scRe').onclick=scaleStart)},45000)}
 catch(e){await scaleStop();toast('Bluetooth: '+String(e.message||e).slice(0,80))}}
document.addEventListener('click',e=>{if(e.target.closest('[data-scale]'))scaleStart()});
