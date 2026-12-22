/* ===== Пульс за день: сами снимаем с браслета, пока приложение открыто, и загружаем историю из архива данных ===== */
const HRD={busy:false,last:0,fail:0,auto:false,lastOwn:0,lastApply:0};
const hrdOn=()=>!!S.settings.hrDevice&&S.settings.hrDay!==false;
function hrdLog(m){if(typeof dbgLog==='function')dbgLog('пульс',m)}
function hrOwn(){const h=hcState();if(!Array.isArray(h.own))h.own=[];return h.own}
function hrOwnAdd(ts,v){const o=hrOwn();o.push([Math.round(ts/1000),v]);const lim=Date.now()/1000-14*86400;if(o.length>6000||(o.length&&o[0][0]<lim)){const f=o.filter(x=>x[0]>=lim).slice(-6000);hcState().own=f}}
const hrOwnSamples=()=>hrOwn().map(x=>({startDate:new Date(x[0]*1000).toISOString(),value:x[1],sourceName:'браслет напрямую'}));
/* пересчёт дневного пульса: вместе со сторонними данными, а без них только по своим замерам */
function hrOwnApply(force){const h=hcState();if(!force&&Date.now()-HRD.lastApply<10*6e4)return;HRD.lastApply=Date.now();
 if(typeof HC==='function'&&HC()&&h.on){if(document.hidden){HRD.lastApply=0;HRD.pend=true;return}if(typeof hcBusy!=='undefined'&&hcBusy){HRD.lastApply=0;setTimeout(()=>hrOwnApply(true),3000);return}HRD.pend=false;hcSync(false,!!force).catch(()=>{});return}
 try{h.hr=hcParseHr(hrOwnSamples(),h.sleep||[],S.profile.age,hrWoSpans()).map(x=>Object.assign(x,{rest:x.calc||null}));hcArc();save();if(typeof render==='function')render()}catch(e){hrdLog('пересчёт: '+(e&&e.message||e))}}
{const ov=hrOnValue;hrOnValue=function(hex){ov(hex);try{if(HR.bpm&&HR.at-HRD.lastOwn>=60000){HRD.lastOwn=HR.at;hrOwnAdd(HR.at,HR.bpm);hrOwnApply()}}catch(e){}}}
/* короткое подключение: взять пульс и отключиться, чтобы не сажать браслет */
async function hrSample(){const B=BLE(),id=S.settings.hrDevice;if(!B||!id||HR.id||HR.busy||HRD.busy)return false;/* при включённом фоне пульс снимает служба: второе подключение сбивало ей передачу */if(typeof hbgOn==='function'&&hbgOn()&&HBG())return false;HRD.busy=true;HRD.last=Date.now();
 try{await B.initialize({androidNeverForLocation:false});if(!(await B.isEnabled()).value)throw new Error('Bluetooth выключен');
  await B.connect({deviceId:id,timeout:8000});HR.id=id;
  HR.lis.push(await B.addListener(`notification|${id}|${HRS}|${HRC}`,ev=>hrOnValue(ev&&ev.value)));
  HR.lis.push(await B.addListener(`disconnected|${id}`,()=>{HR.id=null;HR.bpm=0;hrPaint()}));
  await B.startNotifications({deviceId:id,service:HRS,characteristic:HRC});HRD.auto=true;HRD.fail=0;hrdLog('замер за день: подключился');
  setTimeout(()=>{const keep=S.active||$('wo').classList.contains('on')||$('dvBpm');hrdLog('замер за день: '+(Date.now()-HR.at<30000?HR.bpm:'значение не пришло')+(keep?', связь оставлена':''));if(HRD.auto&&!keep)hrDisconnect();HRD.auto=false;hrOwnApply(true)},25000);return true}
 catch(e){HR.id=null;HRD.fail++;try{await B.disconnect({deviceId:id})}catch(x){}hrdLog('замер за день не вышел: '+String(e&&e.message||e).slice(0,100));return false}
 finally{HRD.busy=false;hrPaint()}}
setInterval(()=>{try{if(!hrdOn()||document.hidden||!BLE())return;const gap=(HRD.fail>=3?30:5)*6e4;if(Date.now()-HRD.last>=gap)hrSample()}catch(e){}},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&hrdOn()&&BLE()&&Date.now()-HRD.last>=2*6e4)setTimeout(hrSample,2500)});
setTimeout(()=>{if(hrdOn()&&BLE()&&!document.hidden)hrSample()},6000);

/* ---------- загрузка архива ---------- */
function csvRow(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(q){if(c==='"'){if(line[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}else if(c==='"')q=true;else if(c===','||c===';'||c==='\t'){out.push(cur);cur=''}else cur+=c}out.push(cur);return out}
const hrdTs=v=>{if(v==null||v==='')return 0;if(/^\d+(\.\d+)?$/.test(String(v))){const n=+v;return n>1e11?n:n*1000}const t=Date.parse(String(v).replace(' ','T'));return isNaN(t)?0:t};
/* разбор файла: формат «ключ, время, значение-JSON» или обычная таблица с колонками времени и пульса */
function hrdParse(text){const lines=text.split(/\r?\n/).filter(x=>x.trim());if(lines.length<2)return{samples:[],head:lines[0]||'',keys:{}};const head=csvRow(lines[0]).map(x=>x.trim().toLowerCase());
 const ci=re=>head.findIndex(x=>re.test(x));const iK=ci(/^key$|^type$|ключ|тип/),iV=ci(/^value$|значение/),iT=ci(/^time$|timestamp|^date|время|дата/),iB=ci(/bpm|heart|пульс|^hr$/);const keys={},S2=[];
 for(let n=1;n<lines.length;n++){const r=csvRow(lines[n]);let t=0,v=0;
  if(iK>=0&&iV>=0){const k=String(r[iK]||'').toLowerCase();keys[k]=(keys[k]||0)+1;if(!/heart|hr|пульс/.test(k)||/rest|покой|variab|hrv/.test(k))continue;const raw=r[iV]||'';
   try{const o=JSON.parse(raw);v=+(o.bpm||o.value||o.rate||o.hr||o.avg||0);t=hrdTs(o.time||o.timestamp||o.date)||hrdTs(r[iT])}catch(e){v=+raw;t=hrdTs(r[iT])}}
  else if(iB>=0&&iT>=0){v=+String(r[iB]).replace(',','.');t=hrdTs(r[iT])}
  if(v>25&&v<240&&t>1e12&&t<Date.now()+864e5)S2.push([t,Math.round(v)])}
 return{samples:S2,head:lines[0].slice(0,200),keys}}
function hrdImport(samples){samples.sort((a,b)=>a[0]-b[0]);const h=hcState();const lim=Date.parse(isoDay(dAgo(13)));let pm=0,recent=0;const mins=[];
 samples.forEach(x=>{const m=Math.floor(x[0]/6e4);if(m===pm)return;pm=m;mins.push(x)});
 /* свежие 14 дней: в свои замеры (не чаще раза в 5 минут), старше: сразу в многолетний архив по дням */
 const have=new Set(hrOwn().map(x=>Math.floor(x[0]/300)));mins.forEach(x=>{if(x[0]<lim)return;const b=Math.floor(x[0]/3e5);if(have.has(b))return;have.add(b);hrOwn().push([Math.round(x[0]/1000),x[1]]);recent++});
 h.own=hrOwn().sort((a,b)=>a[0]-b[0]).slice(-6000);
 const days=hcParseHr(mins.map(x=>({startDate:new Date(x[0]).toISOString(),value:x[1]})),h.sleep||[],S.profile.age,hrWoSpans());const a=hcArc();let nd=0;
 days.forEach(x=>{if(x.d>=dAgo(13))return;nd++;a.hn[x.d]=x.min;a.hx[x.d]=x.max;a.ha[x.d]=x.avg;if(x.calc)a.rh[x.d]=x.calc});
 save();hrOwnApply(true);return{n:samples.length,days:days.length,old:nd,recent,from:days.length?days[0].d:'',to:days.length?days[days.length-1].d:''}}
function hrdSheet(){sheet(`<h2>История пульса из архива</h2><div class="mut sm">Производитель часов или браслета даёт скачать все твои данные одним архивом. Так пульс за прошлые дни и ночи попадёт сюда, даже если его приложение им не делится.</div>
 <div class="list" style="margin-top:10px"><div><b>1.</b> В аккаунте производителя открой раздел конфиденциальности и запроси выгрузку данных о здоровье.</div><div><b>2.</b> На почту придёт ссылка на архив и пароль к нему. Распакуй архив на телефоне.</div><div><b>3.</b> Нажми кнопку ниже и выбери файлы таблиц (.csv). Можно сразу несколько: лишние я пропущу.</div></div>
 <input type="file" id="hrdFile" accept=".csv,.txt,text/csv,text/plain" multiple style="display:none"><button class="btn" id="hrdPick" style="margin-top:12px">Выбрать файлы</button><div class="mut sm" id="hrdRes" style="margin-top:10px"></div><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  const f=el.querySelector('#hrdFile'),res=el.querySelector('#hrdRes');el.querySelector('#hrdPick').onclick=()=>f.click();
  f.onchange=async()=>{res.textContent='Читаю…';let all=[];const info=[];for(const file of f.files){try{const p=hrdParse(await file.text());all=all.concat(p.samples);info.push(file.name+': '+p.samples.length);hrdLog('архив '+file.name+' замеров '+p.samples.length+' шапка: '+p.head+' ключи: '+JSON.stringify(p.keys).slice(0,160))}catch(e){info.push(file.name+': не прочитан');hrdLog('архив '+file.name+' ошибка '+(e&&e.message||e))}}
   if(!all.length){res.innerHTML='В этих файлах пульс не найден.<div class="xs">'+esc(info.join(' · '))+'</div><div class="xs">Включи отладку, повтори и пришли журнал: по нему подстрою разбор под твой архив.</div>';return}
   const r=hrdImport(all);res.innerHTML=`<div class="tip up">Загружено замеров: ${r.n.toLocaleString('ru-RU')}. Дней: ${r.days} (${r.from.slice(8)}.${r.from.slice(5,7)}.${r.from.slice(0,4)} – ${r.to.slice(8)}.${r.to.slice(5,7)}.${r.to.slice(0,4)}).</div>`;toast('Пульс из архива загружен')}})}
/* строка в «Моих устройствах» */
{const rs=renderSet;renderSet=function(){rs();try{const c=$('devCard'),add=$('devAdd');if(!c||!add||c.querySelector('#hrdRow'))return;/* 5.53: без браслета, часов или датчика переключать нечего */if(!S.settings.hrDevice&&!hrOwn().length&&!devList().some(x=>x.type==='band'||x.type==='hr'))return;const d=document.createElement('div');d.id='hrdRow';
  d.innerHTML=`<div class="srow"><span class="sgi" style="width:32px;height:32px;border-radius:10px;font-size:16px;flex:none;margin-right:2px">❤</span><div class="sp">Пульс в течение дня<div class="mut xs">${S.settings.hrDevice?'пока приложение открыто, раз в 5 минут беру пульс с устройства. На нём должна быть включена передача пульса.':'сначала подключи устройство с пульсом'}${hrOwn().length?' Своих замеров: '+hrOwn().length+'.':''}</div></div><button class="tg ${hrdOn()?'on':''}" data-hd="tg" aria-label="переключить"></button></div>
  <button class="btn s sec" data-hd="imp" style="margin-top:8px">Загрузить историю пульса из архива</button>`;c.insertBefore(d,add.nextSibling);if(typeof artPass==='function')artPass()}catch(e){}}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-hd]');if(!b)return;if(b.dataset.hd==='imp'){hrdSheet();return}
 if(!S.settings.hrDevice){toast('Сначала подключи устройство с пульсом');return}S.settings.hrDay=!hrdOn();save();renderSet();if(hrdOn()){toast('Пульс за день включён');HRD.fail=0;hrSample()}else toast('Пульс за день выключен')});

/* ---------- пульс в фоне: служба на телефоне держит связь с браслетом и пишет пульс раз в минуту ---------- */
const HBG=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.HrBg;
const hbgOn=()=>!!S.settings.hrBg&&!!S.settings.hrDevice;
const HBGS={st:null,last:0};
/* один вызов за раз: таймер и возврат на экран не забирают один пакет дважды */
async function hbgSync(){const P=HBG();if(!P)return 0;if(HBGS.busy)return HBGS.busy;let done;HBGS.busy=new Promise(r=>done=r);let n0=0;try{n0=await hbgSync0(P)}finally{const b=HBGS.busy;HBGS.busy=null;done(n0)}return n0}
async function hbgSync0(P){try{
  if(hbgOn()){const st=await P.status();if(!st.running)await P.start({deviceId:S.settings.hrDevice})}else{const st=await P.status();if(st.running)await P.stop()}
  /* 5.21: пакетами с подтверждением. Служба удаляет замеры из файла только после ack, то есть после того, как они сохранены здесь */
  let n=0,tot=0;for(let pass=0;pass<20;pass++){const r=await P.take({max:5000});const A=(r&&r.samples)||[];if(r&&r.full&&pass===0){hrdLog('фон: память службы заполнена, забираю');}
   if(A.length){const o=hrOwn();const have=new Set(o.map(x=>Math.floor(x[0]/60)));A.forEach(x=>{const s=+x[0],v=+x[1];if(!(s>0)||!(v>=25&&v<=240))return;const k=Math.floor(s/60);if(have.has(k))return;have.add(k);hrOwnAdd(s*1000,v);n++});
    hcState().own=hrOwn().sort((a,b)=>a[0]-b[0]);tot+=A.length;save();if(typeof saveFlush==='function')saveFlush();/* ack только после того, как запись точно легла на диск (п. 5) */if(!(await lastSaved))break}
   if(r&&r.upto>0&&P.ack)await P.ack({upto:r.upto});if(!(r&&r.more))break}
  if(tot){hrdLog('фон: забрал замеров '+n+' из '+tot);if(n)hrOwnApply(true)}
  HBGS.st=await P.status();HBGS.last=Date.now();if(HBGS.st.err)hrdLog('фон: '+HBGS.st.err);return n}catch(e){hrdLog('фон не вышел: '+String(e&&e.message||e).slice(0,100));return 0}}
function hbgText(){const s=HBGS.st;if(!HBG())return'работает в приложении на телефоне';if(!hbgOn())return'служба держит связь с устройством и пишет пульс раз в минуту, даже когда приложение свёрнуто. В шторке будет постоянное уведомление.';
 if(!s||!s.running)return'запускаю…';if(s.err)return'не получается: '+s.err;return s.connected?('на связи'+(s.bpm&&Date.now()-s.at<3*6e4?', сейчас '+s.bpm+' уд/мин':', жду значения: включи передачу пульса на устройстве')):'жду устройство рядом'}
{const rs=renderSet;renderSet=function(){rs();try{const row=$('hrdRow');if(!row||row.querySelector('#hbgRow'))return;const d=document.createElement('div');d.id='hbgRow';
  d.innerHTML=`<div class="srow" style="margin-top:8px"><span class="sgi" style="width:32px;height:32px;border-radius:10px;font-size:16px;flex:none;margin-right:2px">🌙</span><div class="sp">Пульс в фоне<div class="mut xs" id="hbgTx">${hbgText()}</div></div><button class="tg ${hbgOn()?'on':''}" data-hbg="tg" aria-label="переключить"></button></div>`;row.insertBefore(d,row.querySelector('[data-hd=imp]'));if(typeof artPass==='function')artPass()}catch(e){}}}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-hbg]');if(!b)return;if(!S.settings.hrDevice){toast('Сначала подключи устройство с пульсом');return}if(!HBG()){toast('Работает в приложении на телефоне');return}
 S.settings.hrBg=!S.settings.hrBg;save();if(S.settings.hrBg){try{const L=Capacitor.Plugins.LocalNotifications;if(L)await L.requestPermissions()}catch(x){}}await hbgSync();renderSet();toast(hbgOn()?'Пульс в фоне включён':'Пульс в фоне выключен');if(hbgOn())setTimeout(async()=>{await hbgSync();const t=$('hbgTx');if(t)t.textContent=hbgText()},8000)});
setInterval(()=>{if(HBG()&&!document.hidden&&(hbgOn()||(HBGS.st&&HBGS.st.running)))hbgSync().then(()=>{const t=$('hbgTx');if(t)t.textContent=hbgText()})},2*6e4);
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(HBG()&&hbgOn())hbgSync().then(n=>{if(!n&&HRD.pend)hrOwnApply(true)});else if(HRD.pend)hrOwnApply(true)});
setTimeout(()=>{if(HBG()&&(hbgOn()||S.settings.hrBg===false))hbgSync()},4000);
