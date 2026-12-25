/* 6.28: здоровье, пульс, весы, замеры, фото прогресса */
export default async({test,ok,ev,fs,path,ROOT})=>{
 const J=JSON.stringify;
 /* источник здоровья в памяти: DATA — что он отдаёт, CALLS — что у него просили */
 const hc=(pg,data)=>ev(pg,d=>{window.CALLS=[];window.DATA=Object.assign({acc:true},d);window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};
  const cut=(L,o)=>{L=(L||[]).filter(x=>x.startDate>=o.startDate&&x.startDate<=o.endDate).sort((a,b)=>a.startDate<b.startDate?-1:1);if(o.ascending===false)L.reverse();return L.slice(0,o.limit||100)};
  Capacitor.Plugins.Health={isAvailable:async()=>({available:true}),checkAuthorization:async o=>{CALLS.push('auth');return DATA.acc?{readAuthorized:o.read,readDenied:[]}:{readAuthorized:[],readDenied:o.read}},
   readSamples:async o=>{CALLS.push(o.dataType+'|'+o.startDate.slice(0,10));if(DATA.wait)await DATA.wait(o);return{samples:cut(DATA[o.dataType],o)}},
   queryAggregated:async o=>{CALLS.push(o.dataType+'Agg');return{samples:o.bucket==='day'?DATA[o.dataType+'Agg']||[]:[]}},queryWorkouts:async o=>{CALLS.push('workouts');return{workouts:cut(DATA.workouts,o)}}}},data||{});
 const ble=pg=>ev(pg,()=>{window.B={L:{},live:0,on:[],off:0,conn:async()=>{},start:async()=>{}};window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};
  Capacitor.Plugins.BluetoothLe={initialize:async()=>{},isEnabled:async()=>({value:true}),stopLEScan:async()=>{},requestLEScan:async()=>{},addListener:async(n,f)=>{(B.L[n]=B.L[n]||[]).push(f);return{remove:async()=>{B.L[n]=B.L[n].filter(x=>x!==f)}}},
   connect:async o=>{B.on.push(o.deviceId);await B.conn(o);B.live++},disconnect:async()=>{B.off++;B.live=0},startNotifications:async o=>B.start(o),stopNotifications:async()=>{},read:async()=>{throw new Error('нет')}}});
 const day=(pg,d,h,m)=>ev(pg,([d,h,m])=>new Date(dAgo(d)+'T'+String(h).padStart(2,'0')+':'+String(m||0).padStart(2,'0')).toISOString(),[d,h,m]);

 await test('6.28: пульс покоя трёхдневной давности не идёт в готовность и советы, карточка подписана датой',async pg=>{
  const set=n=>ev(pg,n=>{const hr=[];for(let i=n+4;i>=n;i--)hr.push({d:dAgo(i),avg:75,min:50,max:130,rest:i===n?68:58,calc:i===n?68:58,cover:12});S.health={on:true,last:Date.now(),steps:[],sleep:[],hr};save();
   const R=healthReport(),c=R.cards.find(x=>x.k==='hr');return{ready:R.ready?R.ready.v:null,q:!!q3Ready(),now:dayNow('hl').all.some(x=>/Пульс покоя на/.test(x.t)),tip:c.tips.some(t=>/выше обычного/.test(t)),sub:c.sub,d:dshort(dAgo(n))}},n);
  let r=await set(2);ok(r.ready===null&&!r.q&&!r.now&&!r.tip,'старый пульс выдан за сегодняшний: '+J(r));ok(r.sub.includes(r.d),'карточка без даты: '+r.sub);
  r=await set(0);ok(r.ready===45&&r.now&&r.tip&&!r.sub.includes(r.d),'сегодняшний пульс не учтён: '+J(r));
  await ev(pg,()=>show('hl'));ok(/в покое/.test(await pg.innerText('#healthBox .hcd[data-hc=hr]')),'нет подписи на карточке')});

 await test('6.28: удалённый замер из сторонних данных не возвращается, правильный за тот же день приходит, корзина работает',async pg=>{
  await hc(pg,{weight:[{startDate:await day(pg,0,0,1),value:97.8},{startDate:await day(pg,0,0,2),value:62}]});
  await ev(pg,async()=>{S.meas=[];S.health={on:true,steps:[],hr:[],sleep:[]};await hcSync(false,true);openBody('weight')});ok(await ev(pg,()=>S.meas[0].weight)===62,'чужой вес не пришёл');
  await pg.click('#bdEdit');await pg.click('#mDel');ok(/сторонних данных/.test(await pg.innerText('#sheetIn')),'не сказано, откуда запись: '+await pg.innerText('#sheetIn'));await pg.click('#askY');
  let r=await ev(pg,async()=>{saveFlush();const n=S.meas.length;await hcSync(false,true);return{n,w:S.meas.map(m=>m.weight)}});ok(r.n===0&&J(r.w)==='[97.8]','удалённое вернулось: '+J(r));
  /* память переживает слияние с облаком; возвращённое из корзины следующее чтение не трогает */
  r=await ev(pg,async()=>{const m=mergeAll({v:2,hist:[],meas:[],measX:{'2026-01-01|fat|30':1}},forServer(),0,[]);trashRestore('m:'+today());const back=S.meas[0].weight;await hcSync(false,true);return{x:Object.keys(m.measX).length,back,after:S.meas[0].weight}});ok(r.x===2&&r.back===62&&r.after===62,J(r))});

 await test('6.28: правка замера из сторонних данных: стёртое поле не возвращается',async pg=>{
  await hc(pg,{weight:[{startDate:await day(pg,0,0,1),value:97.8}],bodyFat:[{startDate:await day(pg,0,0,1),value:55}]});
  await ev(pg,async()=>{S.meas=[];S.health={on:true,steps:[],hr:[],sleep:[]};await hcSync(false,true);addMeas(today())});await pg.fill('#sheetIn [data-k=fat]','');await pg.click('#mOk');
  const r=await ev(pg,async()=>{await hcSync(false,true);return S.meas.map(m=>[m.weight,m.fat])});ok(J(r)==='[[97.8,null]]','жир вернулся: '+J(r))});

 await test('6.28: тренировка, записанная только часами, входит в расход, кольца и минуты; совпавшая со своей — один раз',async pg=>{
  const r=await ev(pg,()=>{const td=today(),at=h=>new Date(td+'T'+h).toISOString();S.meas=[{date:td,weight:80}];S.hist=[];S.health={on:true,last:Date.now(),steps:[{d:td,v:10000,km:7}],hr:[],sleep:[],wo:[]};
   const b=()=>{const q=dayBurn(td);return[q.steps,q.wo,hlToday().min]},base=b();S.health.wo=[{t:'cycling',s:at('09:00'),min:60,kcal:520}];const bike=b();
   S.health.wo=[{t:'cycling',s:at('09:00'),min:60}];const est=b();
   S.health.wo=[{t:'walking',s:at('09:00'),min:60,kcal:240}];const walk=b();
   S.health.wo=[{t:'cycling',s:at('09:00'),min:60,kcal:520},{t:'biking',s:at('09:05'),min:50,kcal:400}];const two=b();
   S.hist=[{id:'a',date:td,ts:Date.parse(at('10:00')),dur:3600,title:'Вело',ex:[]}];const same=b();
   S.hist=[{id:'a',date:td,ts:Date.parse(at('08:00')),dur:1800,kcal:200,kcalMan:1,title:'Зал',ex:[]}];const other=b();
   S.health.wo=[{t:'cycling',s:at('09:00'),min:347}];S.hist=[];const odd=b();return{base,bike,est,walk,two,same,other,odd}});
  ok(J(r.base)==='[400,0,0]'&&r.bike[1]===520&&r.bike[2]===60,'вело с часов не в расходе: '+J(r));ok(r.est[1]===480,'оценка без калорий: '+J(r.est));
  ok(r.walk[1]===240&&r.walk[0]>=150&&r.walk[0]<=165,'шаги прогулки посчитаны дважды: '+J(r.walk));ok(r.two[1]===520,'одна поездка из двух приложений: '+J(r.two));
  ok(r.same[1]===520&&r.same[2]===60,'совпавшая посчитана дважды: '+J(r.same));ok(r.other[1]===720&&r.other[2]===90,'своя и с часов: '+J(r.other));ok(r.odd[1]===0,'ошибка устройства попала в расход: '+J(r.odd));
  await ev(pg,()=>{const td=today();S.hist=[];S.health.wo=[{t:'cycling',s:new Date(td+'T09:00').toISOString(),min:60,kcal:520}];show('hl')});ok(/520/.test(await pg.innerText('#healthBox .smt')),'на «Здоровье» нет калорий поездки')});

 await test('6.28: основной обмен не обещает расчёта по жиру, вода судится по полу, советы не обещают лишнего',async pg=>{
  const r=await ev(pg,()=>{const p={sex:'m',height:180,age:35},b=f=>bodyComp(80,f,p).bmr;S.profile=Object.assign(S.profile,p);S.meas=[{date:today(),weight:80,fat:10}];const d10=dayBurn().bmr;S.meas[0].fat=40;const d40=dayBurn().bmr;
   const w={sex:'f',height:166,age:30},c=bodyComp(60,30,w),R=compRows(c,60,w);return{a:b(10),z:b(40),d10,d40,water:R.find(x=>x.k==='water').col,tips:R.map(x=>x.tip).join(' ')}});
  /* 6.29: формула прежняя, по весу, росту, возрасту и полу (41-numbers.mjs) */ok([r.a,r.z,r.d10,r.d40].every(x=>x===1626),'обмен: '+J(r));ok(/процент жира его не меняет/.test(r.tips)&&!/сухой массы, поэтому/.test(r.tips),'подсказка про обмен: '+r.tips);ok(r.water==='g','у здоровой женщины «мало воды»');ok(!/Пей 30 мл/.test(r.tips)&&/весы его не измеряют/.test(r.tips),r.tips)});

 await test('6.28: фото прогресса удаляется после вопроса и возвращается кнопкой «Отменить», в сетке миниатюры',async pg=>{
  await ev(pg,async()=>{const c=(w,q)=>{const e=document.createElement('canvas');e.width=w;e.height=w;const x=e.getContext('2d');x.fillStyle=q;x.fillRect(0,0,w,w);return e.toDataURL('image/jpeg',.8)};window.BIG=c(900,'#a33');window.SM=c(60,'#a33');
   await phTx('readwrite',s=>s.put({id:'p1',date:'2026-11-01',pose:'front',ts:1,data:BIG,small:SM}));await phTx('readwrite',s=>s.put({id:'p2',date:'2026-12-01',pose:'front',ts:2,data:BIG,small:SM}));await phLoad();show('hl')});
  ok(await ev(pg,()=>!PH.list.some(p=>p.data)&&PH.list.length===2),'полные снимки держатся в памяти');
  await ev(pg,()=>{$('photoBox').innerHTML='';show('me')});ok(await ev(pg,()=>!$('photoBox').querySelector('img')),'снимки рисуются при закрытом разделе');await ev(pg,()=>meOpen('photo'));ok(await ev(pg,()=>document.querySelector('#photoBox [data-ph=p1] img').src===SM),'в сетке не миниатюра');
  await pg.click('#phCmp');await pg.waitForFunction(()=>[...document.querySelectorAll('#sheetIn .cmp img')].filter(i=>i.src===BIG).length===2);await pg.click('#sheetIn [data-close]');
  const ids=()=>ev(pg,async()=>(await phTx('readonly',s=>s.getAll())).map(p=>p.id+(p.data===BIG)).join());
  await pg.click('#photoBox [data-ph=p1]');await pg.waitForFunction(()=>document.querySelector('#sheetIn img').src===BIG);await pg.click('#phDel');ok(await ids()==='p1true,p2true','удалено без вопроса');await pg.click('#askN');ok(await pg.isVisible('#phDel'),'отказ не вернул к фото');
  await pg.click('#phDel');await pg.click('#askY');await pg.waitForSelector('#toast.on #tsAct');ok(await ids()==='p2true','не удалилось: '+await ids());await pg.click('#tsAct');await pg.waitForFunction(()=>document.querySelectorAll('#photoBox [data-ph]').length===2);
  ok(await ids()==='p1true,p2true'&&await ev(pg,()=>!localStorage.getItem('podhod-phdel').includes('p1')),'не вернулось')});

 await test('6.28: ответ облака во время чтения источника не выбрасывает прочитанное',async pg=>{
  const at=await day(pg,1,23),to=await day(pg,0,7),w=await day(pg,0,0,5);
  await hc(pg,{sleep:[{startDate:at,endDate:to,value:480}],weight:[{startDate:w,value:81.5}],stepsAgg:[{startDate:w,value:7777}]});
  const r=await ev(pg,async()=>{S.meas=[];S.health={on:true,steps:[{d:today(),v:10}],hr:[],sleep:[]};const cloud=forServer();let done=0;DATA.wait=async o=>{if(!done&&o.dataType==='heartRate'){done=1;adopt(clone(cloud),50)}};
   await hcSync(false,true);const a={done,st:hlToday().steps,sl:S.health.sleep.length,w:S.meas.length};
   /* то же у загрузки за период */done=0;S.meas=[];const c2=forServer();DATA.wait=async o=>{if(!done&&o.dataType==='bodyFat'){done=1;adopt(clone(c2),60)}};await hcHistory(dAgo(20));return Object.assign(a,{w2:S.meas.length,a2:S.health.arc.st[today()],from:!!S.health.histFrom})});
  ok(r.done===1&&r.st===7777&&r.sl===1&&r.w===1,'прочитанное пропало: '+J(r));ok(r.w2===1&&r.a2===7777&&r.from,'история за период пропала: '+J(r))});

 await test('6.28: обычное обновление читает пульс за два дня и без изменений ничего не отправляет',async pg=>{
  const hr=await ev(pg,()=>{const o=[];for(let d=5;d>=0;d--)for(let m=0;m<120;m++)o.push({startDate:new Date(Date.parse(dAgo(d)+'T00:10')+m*6e4).toISOString(),value:60+d+m%5,sourceName:'часы'});return o.filter(x=>Date.parse(x.startDate)<Date.now())});await hc(pg,{heartRate:hr});
  const r=await ev(pg,async()=>{S.health={on:true,steps:[],hr:[],sleep:[]};await hcSync(false,true);saveFlush();const days=()=>new Set(CALLS.filter(x=>x.startsWith('heartRate|'))).size,first=days(),was=J(S.health.hr),hh=J(S.health.hh);function J(x){return JSON.stringify(x)}
   CALLS=[];hcLastRun=0;S.dirty=false;const rev=S.rev;const ch=await hcSync(false);const o={first,second:days(),dirty:S.dirty,rev:S.rev-rev,ch,same:was===J(S.health.hr)&&hh===J(S.health.hh),n:S.health.hr.length};
   /* новые данные — отправляем */DATA.stepsAgg=[{startDate:new Date().toISOString(),value:900}];hcLastRun=0;await hcSync(false);o.d2=S.dirty;return o});
  ok(r.first>=13&&r.second<=2,'дней пульса читается: '+J(r));ok(!r.dirty&&r.rev===0&&r.ch===false&&r.same&&r.n>=5,'без изменений отправляет или теряет дни: '+J(r));ok(r.d2,'новое не отправлено')});

 await test('6.28: свои замеры пульса не запускают полное чтение и отправку в облако каждые две минуты',async pg=>{
  await hc(pg,{});const r=await ev(pg,async()=>{const now=Math.floor(Date.now()/1000);let file=[[now-120,64],[now-60,66]];const st={running:true,connected:true};
   Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>st,take:async()=>({samples:file.slice(),upto:file.length}),ack:async()=>{file=[]}};S.settings.hrDevice='AA';S.settings.hrBg=true;S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[],own:[]};
   S.sync={url:SERVER,token:'t'.repeat(20),base:3};let puts=0;const p0=push;push=async()=>{puts++};S.dirty=false;const t0=pushT;CALLS=[];
   await hbgSync();const a={calls:CALLS.length,hr:(S.health.hr.find(x=>x.d===ds(new Date((now-60)*1000)))||{}).last,dirty:S.dirty,own:S.health.own.length};await new Promise(q=>setTimeout(q,3200));a.puts=puts;
   /* правка человека уходит сразу, вместе с замерами */S.notes.squat='x';save();await new Promise(q=>setTimeout(q,3000));a.puts2=puts;push=p0;return a});
  ok(r.calls===0&&r.hr===66&&r.own===2,'полное чтение ради своих замеров: '+J(r));ok(r.dirty&&r.puts===0&&r.puts2===1,'отправка: '+J(r))});

 await test('6.28: без доступа к источнику возврат в приложение — одна проверка, без чтения и отправки',async pg=>{
  await hc(pg,{acc:false});const r=await ev(pg,async()=>{S.health={on:true,noAcc:true,last:1,steps:[{d:today(),v:5}],hr:[],sleep:[]};S.dirty=false;CALLS=[];hcLastRun=0;await hcSync();const a={c:CALLS.join(),dirty:S.dirty,msg:hcMsg};
   DATA.acc=true;DATA.stepsAgg=[{startDate:new Date().toISOString(),value:4000}];hcLastRun=0;await hcSync();return Object.assign(a,{st:hlToday().steps,no:S.health.noAcc})});
  ok(r.c==='auth'&&!r.dirty&&/Нет доступа/.test(r.msg),J(r));ok(r.st===4000&&!r.no,'после возврата доступа не читает: '+J(r))});

 await test('6.28: кислород и тренировки берутся самые свежие, старое значение подписано датой',async pg=>{
  const o=await ev(pg,()=>{const ox=[],wo=[];for(let i=0;i<700;i++)ox.push({startDate:new Date(Date.now()-10*864e5+i*6e4).toISOString(),value:i===699?93:97});for(let i=0;i<130;i++)wo.push({startDate:new Date(Date.now()-(i+1)*4*36e5).toISOString(),endDate:new Date(Date.now()-(i+1)*4*36e5+6e5).toISOString(),duration:600,workoutType:'walking'});return{ox,wo}});
  await hc(pg,{oxygenSaturation:o.ox,workouts:o.wo});const r=await ev(pg,async()=>{S.health={on:true,steps:[],hr:[],sleep:[]};await hcSync(false,true);show('hl');return{v:S.health.spo2,n:S.health.wo.length,last:Date.now()-Date.parse(S.health.wo[S.health.wo.length-1].s)<5*36e5,d:dshort(S.health.spo2D),t:document.querySelector('#healthBox [data-hn=spo2]').innerText}});
  ok(r.v===93&&r.t.includes(r.d),'кислород: '+J(r));ok(r.last&&r.n===100,'свежие тренировки отрезаны: '+J(r))});

 await test('6.28: сон: части ночи из одного источника складываются, вечерний отрезок и дневной сон не портят ночь',async pg=>{
  const r=await ev(pg,()=>{const D='2026-12-16',Y='2026-12-15',s=(a,b,src,deep)=>({startDate:new Date(a).toISOString(),endDate:new Date(b).toISOString(),value:(Date.parse(b)-Date.parse(a))/6e4,sourceName:src,stages:deep?[{stage:'deep',durationMinutes:deep},{stage:'light',durationMinutes:(Date.parse(b)-Date.parse(a))/6e4-deep}]:undefined});const hm=t=>new Date(t).toTimeString().slice(0,5);
   const two=hcParseSleep([s(Y+'T23:00',D+'T07:10','phone'),s(Y+'T23:00',D+'T03:00','band',50),s(D+'T03:20',D+'T07:10','band',40)]);
   const half=hcParseSleep([s(Y+'T23:00',D+'T07:00','phone'),s(Y+'T23:00',D+'T01:00','band',30)]);
   const eve=hcParseSleep([s(Y+'T00:00',Y+'T07:00','b',60),s(Y+'T21:30',Y+'T23:30','b',20),s(D+'T00:00',D+'T06:00','b',50)]);
   const nap=hcParseSleep([s(Y+'T23:00',D+'T07:00','b',90),s(D+'T14:00',D+'T15:30','b',10)]);
   S.health={steps:[],hr:[],sleep:JSON.parse(JSON.stringify(nap))};sleepFix();return{two:two.map(n=>[n.d,n.min]),half:half[0].min,eve:eve.map(n=>[n.d,n.min,hm(n.start)]),nap:[nap[0].min,nap[0].nap,hm(nap[0].end),S.health.sleep[0].min]}});
  ok(J(r.two)==='[["2026-12-16",470]]','из разбитой ночи взята часть: '+J(r.two));ok(r.half===480,'обрывок с фазами вытеснил ночь: '+r.half);
  ok(J(r.eve)==='[["2026-12-15",420,"00:00"],["2026-12-16",480,"21:30"]]','вечерний отрезок ушёл в прошлую ночь: '+J(r.eve));ok(J(r.nap)==='[570,90,"07:00",570]','дневной сон: '+J(r.nap));
  await ev(pg,()=>{S.health.sleep[0].d=today();openMet('sleep','d')});const t=await pg.innerText('#met');ok(/Дневной сон/.test(t)&&/07:00/.test(t),'нет строки дневного сна')});

 await test('6.28: «Готовность»: слагаемые дают показанное число',async pg=>{
  const r=await ev(pg,()=>{const out=[];for(const [rest,base] of [[70,[58,58,59,59]],[70,[58,58,59]],[66,[58,57,57]],[72,[60,61,60]],[61,[60,60,61]]]){S.health={on:true,last:Date.now(),steps:[],sleep:[{d:today(),min:450,deep:60,light:300,rem:90,awake:10,staged:true,start:new Date(dAgo(1)+'T23:00').toISOString(),end:new Date(today()+'T06:40').toISOString()}],hr:base.map((x,i)=>({d:dAgo(base.length-i),avg:75,min:50,max:120,rest:x,calc:x})).concat({d:today(),avg:75,min:50,max:120,rest,calc:rest})};
   const R=healthReport().ready;readySheet();out.push([R.sc-R.pen===R.v,Math.round(+num(R.rN-R.rB<0?0:+(R.rN-R.rB).toFixed(1)).replace(',','.')*3)-R.pen,document.getElementById('sheetIn').innerText.includes(num(+(R.rN-R.rB).toFixed(1)))])}return out});
  ok(r.every(x=>x[0]&&Math.abs(x[1])<=0&&x[2]),'не сходится: '+J(r))});

 await test('6.28: неполный сегодняшний день не роняет среднее шагов, цвет карточки и сравнения',async pg=>{
  await ev(pg,()=>{S.settings.hgoals={kcal:500,steps:8000,min:30};S.hist=[];S.health={on:true,last:Date.now(),hr:[],sleep:[],steps:[...Array(14)].map((_,i)=>({d:dAgo(13-i),v:i===13?1500:8500,km:5}))};save()});
  const r=await ev(pg,()=>{const c=healthReport().cards.find(x=>x.k==='steps'),t=trendItems().filter(x=>x.k==='steps'),w=document.createElement('div');w.innerHTML=sumWeekHtml();CMP.p='w';const cmp=cmpCalc().L.find(x=>x.k==='steps');return{avg:c.avg,col:c.col,tip:c.tips[0],good:t.every(x=>x.good&&x.a===8500),att:sumAttn().some(a=>/Шаги/.test(a.t)),wk:/8\s500/.test(w.innerText),cmp:[cmp.a,cmp.b]}});
  ok(r.avg===8500&&r.col==='var(--ok)'&&/выполняется/.test(r.tip)&&!r.att,'карточка: '+J(r));ok(r.good&&r.wk&&J(r.cmp)==='[8500,8500]','сравнения: '+J(r));
  await ev(pg,()=>openMet('steps','w'));ok(/8\s500/.test(await pg.innerText('#mtBig'))&&/стабильно/.test(await pg.innerText('#met')),'экран недели: '+await pg.innerText('#mtBig'))});

 await test('6.28: архив пульса: дата и время в разных колонках, старые дни дополняются, число замеров честное',async pg=>{
  const r=await ev(pg,()=>{const d='2026-11-05';let csv='date,time,heartRate\n';for(let h=6;h<22;h++)for(let m=0;m<60;m+=10)csv+=`${d},${h}:${String(m).padStart(2,'0')},${60+h}\n${d},${h}:${String(m).padStart(2,'0')},${60+h}\n`;
   const p=hrdParse(csv),t=hrdParse('date,time,timestamp,bpm\n2026-11-05,00:00,'+Date.parse('2026-11-05T12:30')/1000+',71\n');S.health={steps:[],hr:[],sleep:[],arc:{hn:{[d]:48},hx:{[d]:171},ha:{[d]:77}}};const R=hrdImport(p.samples),a=S.health.arc;
   return{n:new Set(p.samples.map(x=>x[0])).size,hr:new Date(t.samples[0][0]).getHours(),R:R.n,a:[a.hn[d],a.hx[d],a.ha[d]]}});
  ok(r.n===96&&r.hr===12,'время потеряно: '+J(r));ok(r.R===96,'число замеров: '+r.R);ok(J(r.a)==='[48,171,77]','архив затёрт: '+J(r.a))});

 await test('6.28: датчик пульса в тренировке: ошибок поверх экрана нет, повторы идут, подписки не копятся',async pg=>{
  await pg.clock.install();await ble(pg);
  await ev(pg,async()=>{S.settings.hrDevice='AA';S.settings.hrBg=false;S.settings.hrDay=false;B.conn=async()=>{throw new Error('нет связи')};await startItems('Т',[{ex:'curl',sets:3,reps:10,w:10,rest:60}],null)});await pg.clock.runFor(1000);
  ok(!(await pg.locator('#sheet.on').count()),'окно ошибки поверх тренировки');ok(/ищу/.test(await pg.innerText('#wo .hrp')),'в плашке нет статуса: '+await pg.innerText('#wo .hrp'));
  await pg.clock.runFor(60000);const n=await ev(pg,()=>B.on.length);ok(n>=4&&n<=6,'повторы: '+n);
  /* связь есть, а передачу включить не удалось: соединение закрыто, подписок нет */await ev(pg,()=>{B.conn=async()=>{};B.start=async()=>{throw new Error('занято')};B.off=0});await pg.clock.runFor(70000);
  let s=await ev(pg,()=>({off:B.off,l:Object.values(B.L).reduce((a,x)=>a+x.length,0),id:HR.id}));ok(s.off>=1&&s.l===0&&!s.id,'соединение осталось: '+J(s));
  await ev(pg,()=>{B.start=async()=>{}});await pg.clock.runFor(130000);
  for(let i=0;i<3;i++){await ev(pg,()=>{hrOnValue('0064');Object.keys(B.L).filter(k=>k.startsWith('disconnected')).forEach(k=>B.L[k].slice().forEach(f=>f()))});await pg.clock.runFor(9000)}
  s=await ev(pg,()=>({id:HR.id,l:Object.values(B.L).map(x=>x.length).join()}));ok(s.id==='AA'&&s.l==='1,1','после разрывов: '+J(s));ok(!(await pg.locator('#sheet.on').count()),'окно после разрыва')});

 await test('6.28: пульс за неделю без приложения: все дни в графике и архиве, хранение прорежено',async pg=>{
  const r=await ev(pg,async()=>{const now=Math.floor(Date.now()/1000),n=17*1440;let file=[];for(let i=n;i>0;i--)file.push([now-i*60,(i%1440)===700?150:60+i%9]);
   window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>({running:true,connected:true}),take:async o=>({samples:file.slice(0,o.max),upto:Math.min(o.max,file.length),more:file.length>o.max}),ack:async o=>{file=file.slice(o.upto)}};
   S.settings.hrDevice='AA';S.settings.hrBg=true;S.health={steps:[],hr:[],sleep:[],own:[]};await hbgSync();const own=S.health.own,h=S.health;hrOwnApply(true);const D=h.hr.filter(x=>x.d<today()&&x.d>dAgo(13));
   return{left:file.length,own:own.length,first:Math.round((now-own[0][0])/86400),recent:own.filter(x=>x[0]>now-86400).length,days:D.length,max:D.every(x=>x.max===150),arc:!!h.arc.hx[dAgo(15)],same:typeof hrOwnTrim==='function'&&JSON.stringify(hrOwnTrim(own))===JSON.stringify(own)}});
  ok(r.left===0&&r.own<=6000&&r.first>=13&&r.recent>=1430&&r.same,'хранение: '+J(r));ok(r.days===12&&r.max&&r.arc,'дни потеряны: '+J(r))});

 await test('6.32: пульс пачками: день на стыке пачек не теряет максимум, во сколько бы ни открыли приложение',async pg=>{
  for(const hh of [3,9,15,21]){const r=await ev(pg,async hh=>{const n=9*1440,now=Math.floor(Date.now()/1000),t0=Date.parse(today()+'T00:00')/1000;let file=[];for(let i=n;i>0;i--){const t=Math.floor((now-i*60)/60)*60,m=((t-t0)/60%1440+1440)%1440;file.push([t,m===hh*60+2?150:60+i%9])}
   /* границы пачек идут каждые 700 замеров и попадают в разные часы */window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>({running:true,connected:true}),take:async()=>({samples:file.slice(0,700),upto:Math.min(700,file.length),more:file.length>700}),ack:async o=>{file=file.slice(o.upto)}};
   S.settings.hrDevice='AA';S.settings.hrBg=true;S.health={steps:[],hr:[],sleep:[],own:[]};await hbgSync();const h=S.health,own=h.own;return{left:file.length,bad:h.hr.filter(x=>x.d<today()&&x.d>dAgo(8)&&x.max!==150).map(x=>x.d+':'+x.max),n:own.length,same:JSON.stringify(hrOwnTrim(own))===JSON.stringify(own)}},hh);
   ok(!r.left&&!r.bad.length&&r.n<=6000&&r.same,hh+' ч: '+J(r))}});

 await test('6.28: отключили или сменили браслет: фоновая служба останавливается сразу и берёт новый адрес',async pg=>{
  await ble(pg);await ev(pg,()=>{window.SV={running:false,mac:'',log:[]};Capacitor.Plugins.HrBg={start:async o=>{SV.running=true;SV.mac=o.deviceId;SV.log.push('+'+o.deviceId)},stop:async()=>{SV.running=false;SV.log.push('-')},status:async()=>({running:SV.running,connected:true}),take:async()=>({samples:[]})};
   S.devices=[{id:'a',type:'band',brand:'',model:'Band',bid:'AA'}];S.settings.hrDevice='AA';S.settings.hrName='Band';S.settings.hrBg=true;save();return hbgSync()});
  await ev(pg,()=>openStg('Мои устройства'));await pg.click('#devCard [data-dev=hrDel]');await pg.waitForTimeout(500);ok(await ev(pg,()=>!SV.running&&S.settings.hrBg===false),'после «Отключить» служба работает: '+await ev(pg,()=>SV.log.join()));
  /* другой датчик: подключился и дал пульс */await ev(pg,async()=>{S.settings.hrDevice='AA';S.settings.hrBg=true;await hbgSync();SV.log=[];HR.id=null;await dvHr({id:'BB',name:'Band 2'});hrOnValue('0050')});await pg.waitForTimeout(1200);ok(await ev(pg,()=>SV.log.join()==='-,+BB'),'смена: '+await ev(pg,()=>SV.log.join()));
  /* состояние старой версии: фон включён, устройства нет */await ev(pg,()=>{S.settings.hrDevice='';S.settings.hrBg=true;SV.running=true;save();saveFlush()});await ev(pg,()=>hbgDev());await pg.waitForFunction(()=>!SV.running&&S.settings.hrBg===false)});

 await test('6.28: без сторонних данных «Пульс» за день показан по часам, час открывается нажатием',async pg=>{
  await ev(pg,()=>{const t0=Date.parse(today()+'T00:00')/1000,now=Math.floor(Date.now()/1000);const own=[];for(let i=60;i>0;i--)own.push([Math.max(t0+(60-i)*5,now-i*60),70+i%7]);S.health={steps:[],hr:[],sleep:[],own};S.settings.hrLine=false;hrOwnApply(true);openMet('hr','d')});
  ok(await pg.locator('#met .mb').count()===24&&!/Последние 7 дней/.test(await pg.innerText('#mtSel')),'вместо часов неделя: '+await pg.innerText('#mtSel'));
  await pg.click('#met .mb >> nth='+await ev(pg,()=>(S.health.hh[today()].hx).findIndex(v=>v>0)));ok(await pg.locator('#met .mb').count()===60,'час не открылся')});

 await test('6.28: пульс за период считается по пульсу покоя, как в «Сводке о здоровье»',async pg=>{
  await ev(pg,()=>{const hr=[];for(let i=13;i>=0;i--){const no=i===2||i===4;hr.push({d:dAgo(i),avg:84,min:50,max:130,rest:no?null:56,calc:no?null:56,cover:12})}S.health={on:true,last:Date.now(),steps:[],sleep:[],hr};save();openMet('hr','w')});
  const t=await pg.innerText('#met');ok(await pg.innerText('#mtBig')==='56'&&/в покое/.test(t)&&!/Пульс вырос/.test(t),'смешаны покой и средний: '+await pg.innerText('#mtBig'));ok(/84\s*Средний за день/.test(t.replace(/\n/g,' ')),'нет отдельной строки среднего: '+t.slice(0,600));
  ok(await ev(pg,()=>Math.round(trendItems().find(x=>x.k==='hr'&&x.n===7).a))===56,'сводка расходится');
  await ev(pg,()=>{S.health.hr.forEach(x=>x.rest=x.calc=null);S.health.arc={};renderMet()});ok(await pg.innerText('#mtBig')==='84'&&/покоя нет/.test(await pg.innerText('#met .mhero')),'без покоя нет пояснения')});

 await test('6.28: весы: модель без состава тела не заставляет ждать, имя и вес только от своих весов',async pg=>{
  await pg.clock.install();await ble(pg);const send=(id,name,svc,hex)=>ev(pg,([id,name,svc,hex])=>B.L.onScanResult.forEach(f=>f({device:{deviceId:id},localName:name,serviceData:svc?{['0000'+svc+'-0000-1000-8000-00805f9b34fb']:hex}:{}})),[id,name,svc,hex]);
  await ev(pg,()=>{S.meas=[];S.settings.scaleName='';S.devices=[];return scaleStart()});await send('SC','','181d','22684cea070c0f0b2a00');await send('TV','Колонка','','');await send('N2','Соседи','181d','22c832ea070c0f0b2a00');await pg.clock.runFor(900);
  const t=await pg.innerText('#sheetIn');ok(/97,8/.test(t)&&/только вес/.test(t)&&!/ещё раз/.test(t),'итог: '+t);await pg.click('#scOk');ok(await ev(pg,()=>S.meas[0].weight===97.8&&!S.settings.scaleName),'имя чужого устройства: '+await ev(pg,()=>S.settings.scaleName));
  /* весы с составом тела ждут его, как раньше */await ev(pg,()=>scaleStart());await send('BC','MIBFS','181b','0220ea070c0f0b2a000000684c');await pg.clock.runFor(1500);ok(await pg.isVisible('#scW'),'состав тела не дождались');
  await ev(pg,()=>{closeSheet();DA.k='scale';daInfo('Xiaomi','Mi Smart Scale 2')});ok(!/Вес и состав тела/.test(await pg.innerText('#sheetIn')),'мастер обещает состав тела');await ev(pg,()=>daInfo('Xiaomi','Mi Body Composition Scale 2'));ok(/Вес и состав тела/.test(await pg.innerText('#sheetIn')),'у модели с анализом пропало')});

 await test('6.28: сон 6 ч 59 мин не ругаем, 6 ч 30 мин советуем лечь раньше',async pg=>{
  const f=m=>ev(pg,m=>{S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[{d:today(),min:m,deep:Math.round(m*.17),light:Math.round(m*.62),rem:Math.round(m*.21),awake:5,staged:true,start:new Date(dAgo(1)+'T23:00').toISOString(),end:new Date(today()+'T06:10').toISOString()}]};return healthReport().cards[0].tips[0]+' | '+dayNow('hl').all.find(x=>/^Сон/.test(x.t)).t},m);
  let t=await f(419);ok(!/меньше|короче|раньше/.test(t),'похвала и замечание сразу: '+t);t=await f(390);ok(/короче 7 часов/.test(t)&&/раньше/.test(t),'нет совета: '+t)});

 await test('6.28: вес: один срок на соседних экранах, сказано, от какого веса до цели, жир со своей датой',async pg=>{
  await ev(pg,()=>{window.PT_ALL=false;HLT='body';S.profile.goal='lose';S.settings.goalWeight=95;S.meas=[[34,98],[31,97.2],[29,97.4],[28,97.6],[6,98.7],[5,98.8,31],[1,98.6],[0,97.9]].map(x=>Object.assign({date:dAgo(x[0]),weight:x[1]},x[2]?{fat:x[2]}:{}));save();show('hl')});
  const b=await pg.innerText('#hlBodyX'),q=await ev(pg,()=>[wSigned(wChange(28)),q3Prog().sub]);ok(b.includes(q[0])&&q[1].includes(q[0])&&/за 4 недели/.test(b)&&/за 7 дней/.test(b),'разные сроки: '+b+' / '+q);
  const c=await ev(pg,()=>[document.querySelector('#healthBox .hcd[data-hc=body]').textContent,dshort(dAgo(5)),dayNow('hl').all.find(x=>/До целевого веса/.test(x.t)).t]);ok(c[0].includes('('+c[1]+')'),'жир без своей даты: '+c[0]);ok(/за 7 дней/.test(c[2]),'не сказано, от какого веса: '+c[2]);
  await ev(pg,()=>{show('me');meOpen('body')});ok(/по весу за 7 дней: 98,/.test(await pg.innerText('#gwBy')),'на замерах: '+await pg.innerText('#gwBy'))});

 await test('6.28: графики: круглые деления, часы сна в одну строку, «покой» не под меткой минимума',async pg=>{
  await ev(pg,()=>{const td=today(),hx=Array(24).fill(0),hn=Array(24).fill(0),ha=Array(24).fill(0);for(let i=1;i<24;i++){hx[i]=i===15?124:80+i%5;hn[i]=i===3?55:60;ha[i]=70}S.settings.hrLine=false;S.health={on:true,last:Date.now(),steps:[],hr:[{d:td,avg:70,min:55,max:124,rest:57,calc:57,cover:20}],hh:{[td]:{hx,hn,ha}},sleep:[...Array(7)].map((_,i)=>({d:dAgo(6-i),min:[441,430,455,400,462,410,441][i],start:new Date(dAgo(7-i)+'T23:00').toISOString(),end:new Date(dAgo(6-i)+'T07:00').toISOString(),awake:0}))};openMet('hr','d')});
  const g=(await pg.locator('#met .hrch .mgl:not(.hrr) span').allInnerTexts()).map(Number);ok(g.length===4&&g.every(x=>x%10===0),'деления пульса: '+g);
  const hit=await ev(pg,()=>{const a=document.querySelector('.hrr em').getBoundingClientRect(),b=document.querySelector('.hrt.dn').getBoundingClientRect();return!(a.right<b.left||b.right<a.left||a.bottom<b.top||b.bottom<a.top)});ok(!hit,'«покой» закрыт меткой минимума');
  await ev(pg,()=>openMet('sleep','w'));const s=await pg.locator('#met .mgl span').allInnerTexts();ok(s.length===2&&s.every(x=>/^\d+ ч$/.test(x)),'деления сна: '+s);ok(await ev(pg,()=>[...document.querySelectorAll('#met .mgl span')].every(e=>e.getBoundingClientRect().height<22)),'подпись в две строки')});
};
