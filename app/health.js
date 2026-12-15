'use strict';
/* ================= ВЕСЫ И БРАСЛЕТ (Health Connect) =================
   Zepp Life (весы Xiaomi) и Mi Fitness (Mi Band) пишут данные в Health Connect,
   Подход их читает: вес, % жира, шаги, пульс, сон. Работает только в APK. */
const HC=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Health;
const HC_READ=['weight','bodyFat','steps','distance','heartRate','restingHeartRate','sleep','oxygenSaturation'];
let hcBusy=false,hcMsg='';
function hcState(){S.health=S.health||{on:false,last:0,today:null,steps7:[]};return S.health}
const isoDay=d=>new Date(d+'T00:00:00').toISOString();
async function hcConnect(){const H=HC();if(!H){toast('Это работает в приложении на телефоне');return}
 try{const a=await H.isAvailable();if(!a.available){sheet(`<h2>Нужен Health Connect</h2><div class="mut">На Android 14 и новее он встроен (Настройки → Безопасность и конфиденциальность → Health Connect). На старых версиях установи «Health Connect» из Google Play и вернись сюда.</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`);return}
  const st=await H.requestAuthorization({read:HC_READ,write:[]});const h=hcState();
  if(!st.readAuthorized||!st.readAuthorized.length){toast('Доступ не выдан');return}
  h.on=true;save();await hcSync(true)}catch(e){toast('Health Connect: '+(e.message||'ошибка'))}}
async function hcSync(loud){const H=HC();const h=hcState();if(!H||!h.on||hcBusy)return;hcBusy=true;hcMsg='Обновляю…';renderHealth();
 try{const now=new Date();const end=now.toISOString();const from=new Date(Date.now()-90*864e5).toISOString();
  const rd=async(t,start,limit)=>{try{return(await H.readSamples({dataType:t,startDate:start,endDate:end,limit:limit||500,ascending:true})).samples||[]}catch(e){return[]}};
  /* вес и жир -> замеры (не трогаем то, что записано вручную) */
  let added=0;const put=(t,key)=>s=>{const d=ds(new Date(s.startDate));let v=s.value;if(!(v>0))return;v=Math.round(v*10)/10;
   let r=S.meas.find(m=>m.date===d);if(!r){r={date:d};S.meas.push(r)}r.src=r.src||{};
   if(r[key]==null||r.src[key]==='hc'){if(r[key]!==v)added++;r[key]=v;r.src[key]='hc'}};
  (await rd('weight',from)).forEach(put('weight','weight'));(await rd('bodyFat',from)).forEach(put('bodyFat','fat'));
  S.meas.sort((a,b)=>a.date<b.date?-1:1);
  /* шаги по дням за неделю */
  const wk=ds(new Date(Date.now()-6*864e5));let steps7=[];
  try{steps7=((await H.queryAggregated({dataType:'steps',startDate:isoDay(wk),endDate:end,bucket:'day',aggregation:'sum'})).samples||[]).map(s=>({d:ds(new Date(s.startDate)),v:Math.round(s.value||0)}))}catch(e){}
  const td=today();const t={date:td,steps:(steps7.find(x=>x.d===td)||{}).v||0};
  try{const ag=(await H.queryAggregated({dataType:'distance',startDate:isoDay(td),endDate:end,bucket:'day',aggregation:'sum'})).samples||[];const m=ag.reduce((a,x)=>a+(x.value||0),0);if(m>0)t.km=Math.round(m/100)/10}catch(e){}
  const ox=await rd('oxygenSaturation',new Date(Date.now()-2*864e5).toISOString(),50);if(ox.length)t.spo2=Math.round(ox[ox.length-1].value);
  const hr=await rd('heartRate',isoDay(td),1000);if(hr.length){t.hr=Math.round(hr.reduce((a,s)=>a+s.value,0)/hr.length);t.hrMax=Math.round(Math.max(...hr.map(s=>s.value)))}
  const rh=await rd('restingHeartRate',new Date(Date.now()-3*864e5).toISOString(),50);if(rh.length)t.rhr=Math.round(rh[rh.length-1].value);
  const sl=await rd('sleep',new Date(Date.now()-30*36e5).toISOString(),200);
  const asleep=sl.filter(s=>!['awake','inBed'].includes(s.sleepState));if(asleep.length)t.sleep=Math.round(asleep.reduce((a,s)=>a+(s.value||0),0));
  h.today=t;h.steps7=steps7;h.last=Date.now();hcMsg='';save();
  if(loud)toast(added?`Из весов добавлено записей: ${added}`:'Данные обновлены');if(typeof render==='function')render()}
 catch(e){hcMsg='Не получилось прочитать данные'}finally{hcBusy=false;renderHealth()}}
function renderHealth(){const box=$('healthBox');if(!box)return;const h=hcState();const t=h.today&&h.today.date===today()?h.today:null;const nat=!!HC();
 const fm=m=>m?Math.floor(m/60)+' ч '+String(m%60).padStart(2,'0')+' мин':'—';
 let html=`<div class="row"><h2 class="sp" style="margin:0">Весы и браслет</h2>${h.on?`<button class="pill acc" id="hcNow">${hcBusy?'…':'↻ Обновить'}</button>`:''}</div>`;
 if(!h.on){html+=`<div class="mut sm" style="margin-top:6px">Пульс, сон, расстояние и кислород с Mi Band (через Mi Fitness), вес и % жира с весов Xiaomi (Zepp Life → Google Fit → Health Connect). Данные идут через Health Connect на телефоне.</div>
  <button class="btn" id="hcOn" style="margin-top:12px">Подключить Health Connect</button>
  <div class="mut xs" style="margin-top:8px">${nat?'Сначала включи передачу в Health Connect в Zepp Life и Mi Fitness.':'Работает в приложении на телефоне.'}</div>`}
 else{html+=`<div class="grid2" style="margin-top:12px;text-align:center">
  ${t&&!t.steps&&t.km?`<div class="stat2"><b>${num(t.km)} км</b><span class="mut xs">пройдено сегодня</span></div>`:`<div class="stat2"><b>${t?t.steps.toLocaleString('ru-RU'):'—'}</b><span class="mut xs">шагов сегодня${t&&t.km?' · '+num(t.km)+' км':''}</span></div>`}
  <div class="stat2"><b>${t&&t.rhr?t.rhr:t&&t.hr?t.hr:'—'}</b><span class="mut xs">${t&&t.rhr?'пульс в покое':'средний пульс'}</span></div>
  <div class="stat2"><b>${t?fm(t.sleep):'—'}</b><span class="mut xs">сон${t&&t.spo2?' · SpO₂ '+t.spo2+'%':''}</span></div>
  <div class="stat2"><b>${curWeight()?num(curWeight()):'—'}</b><span class="mut xs">вес, кг</span></div></div>`;
  const s7=h.steps7||[];if(s7.length){const mx=Math.max(8000,...s7.map(x=>x.v));
   html+=`<div class="stp">${s7.map(x=>`<div><i style="height:${Math.max(3,x.v/mx*100)}%;${x.v>=8000?'background:var(--ok)':''}"></i><span>${DAYN[dow(x.d)]}</span></div>`).join('')}</div><div class="mut xs">Цель: 8 000 шагов в день</div>`}
  html+=`<div class="mut xs" style="margin-top:8px">${esc(hcMsg)||(h.last?'Обновлено '+new Date(h.last).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'')}</div>
  <div class="grid2" style="margin-top:10px"><button class="btn sec s" id="hcSet">Доступы</button><button class="btn sec s" id="hcOff">Отключить</button></div>`}
 box.innerHTML=html;
 const on=(id,f)=>{const e=$(id);if(e)e.onclick=f};
 on('hcOn',hcConnect);on('hcNow',()=>hcSync(true));
 on('hcSet',()=>{const H=HC();if(H)H.openHealthConnectSettings().catch(()=>{})});
 on('hcOff',async()=>{if(await ask('Отключить весы и браслет? Уже полученные замеры останутся.','Отключить')){hcState().on=false;save();renderHealth()}})}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&hcState().on&&Date.now()-hcState().last>15*6e4)hcSync()});
if(hcState().on)setTimeout(()=>hcSync(),1500);
