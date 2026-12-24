/* Записи тренировок и помощники вокруг них: правка истории, планы на дату, «Запись», пауза, облегчение, сравнение, таймер кардио */
export default async({test,ok,ev})=>{
 const J=JSON.stringify,W=(pg,ms=250)=>pg.waitForTimeout(ms);
 /* поддельные уведомления телефона: N.on — что сейчас запланировано, N.ch — каналы */
 const phone=pg=>ev(pg,()=>{const N=window.N={on:{},ch:{}},ok=()=>Promise.resolve({display:'granted'});window.Capacitor={Plugins:{LocalNotifications:{checkPermissions:ok,requestPermissions:ok,createChannel:c=>{N.ch[c.id]=c;return Promise.resolve()},getPending:async()=>({notifications:Object.values(N.on)}),cancel:async o=>o.notifications.forEach(n=>delete N.on[n.id]),schedule:async o=>o.notifications.forEach(n=>N.on[n.id]=n)}}}});
 const hide=(pg,h)=>ev(pg,h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});document.dispatchEvent(new Event('visibilitychange'))},h);
 const home=pg=>ev(pg,()=>{show('home');selDay=dow();renderHome()});
 const toastT=pg=>pg.innerText('#toast');

 await test('6.28: правка кардио: минуты и дистанция переживают «+ упражнение», «Назад» и «+ подход»',async pg=>{
  await ev(pg,()=>{S.hist=[{date:today(),ts:Date.now()-36e5,title:'Смешанная',dur:3600,ex:[{id:'bike',kind:'cardio',target:30,sets:[{reps:30}]},{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]}];save();editHist(0)});
  await pg.fill('#heM0','45');await pg.fill('#heK0','12.5');await pg.click('#heAddEx');await pg.waitForSelector('#pick.on');await ev(pg,()=>backKey());await pg.waitForSelector('#heM0');
  ok(await pg.inputValue('#heM0')==='45'&&await pg.inputValue('#heK0')==='12.5','после «Назад» вернулись старые минуты: '+await pg.inputValue('#heM0')+' / '+await pg.inputValue('#heK0'));
  await pg.click('#sheetIn [data-ha="1"]');ok(await pg.inputValue('#heM0')==='45','«+ подход» вернул старые минуты');await pg.click('#heOk');
  const e=await ev(pg,()=>S.hist[0].ex);ok(e[0].sets.length===1&&e[0].sets[0].reps===45&&e[0].km===12.5&&e[1].sets.length===2,'сохранилось не то: '+J(e));
  /* «Записать и ещё» одно кардио дважды: минуты складываются и не теряются при правке */
  await ev(pg,()=>{S.hist=[];qlOpen();qlPick('bike');qlOpen(true)});await pg.fill('#ql_reps','20');await pg.click('#qlMore');await pg.waitForSelector('#qlDone');await pg.fill('#ql_reps','15');await pg.click('#qlOk');
  const r=await ev(pg,()=>({s:S.hist[0].ex[0].sets.map(x=>x.reps),d:S.hist[0].dur}));ok(r.s.join()==='35'&&r.d===2100,'минуты кардио не сложились: '+J(r))});

 await test('6.28: просмотр комплекса из правки: «Назад» возвращает к правке, касание фона спрашивает',async pg=>{
  await ev(pg,()=>{const c=S.cx.find(x=>x.items.length>1);S.hist=[{date:today(),ts:Date.now()-36e5,cx:c.id,title:c.name,dur:3600,ex:cxToEx(c)}];save();editHist(0)});
  await pg.fill('#heN','Болело плечо');await pg.click('#heCx');await pg.waitForSelector('#heCxBack');await ev(pg,()=>backKey());
  ok(await pg.isVisible('#heN')&&await pg.inputValue('#heN')==='Болело плечо','«Назад» из просмотра закрыл правку');
  await pg.click('#heCx');await pg.waitForSelector('#heCxBack');await pg.mouse.click(195,10);await W(pg,100);ok(await pg.isVisible('#askN'),'касание фона закрыло правки без вопроса');
  await pg.click('#askN');await pg.click('#heCxBack');ok(await pg.inputValue('#heN')==='Болело плечо','после отказа заметка пропала')});

 await test('6.28: «Готово» при идущем таймере кардио: минуты в истории, таймер остановлен; отмена гасит его тоже',async pg=>{
  await ev(pg,()=>{S.settings.rate=false;S.hist=[];return startItems('Силовая и велик',[{ex:'squat',sets:1,reps:10,w:20,rest:0},{ex:'bike',sets:1,reps:30,rest:0}],null)});
  await ev(pg,()=>{ed={i:0,j:0,reps:10,w:20,rpe:0};doneSet();stopRest();openBike(1)});await pg.click('#bkGo');await ev(pg,()=>{const m=12*6e4;bike.start-=m;bike.t0-=m;S.active.start-=20*6e4});await pg.click('#bkClose');
  await ev(pg,()=>{window.T_NOASK=false});await pg.click('#woFinish');await W(pg,500);ok(!(await pg.isVisible('#askY')),'спросили про несделанное, хотя кардио идёт: '+await pg.innerText('#sheetIn'));
  let r=await ev(pg,()=>{const h=S.hist[0];return{ex:h&&h.ex.map(e=>e.id+e.sets[0].reps),part:h&&h.part,run:bike.run,p:bike.paused,a:!!S.active}});ok(r.ex&&r.ex.join()==='squat10,bike12'&&!r.run&&!r.p&&!r.a,'кардио потеряно или таймер идёт: '+J(r));
  /* отмена: в новой тренировке таймер начинается с нуля */
  await ev(pg,()=>{closeSheet();window.T_NOASK=true;return startItems('Кардио',[{ex:'bike',sets:1,reps:30,rest:0}],null)});await pg.click('#bkGo');await ev(pg,()=>{bike.start-=3e4});await pg.click('#bkClose');await pg.click('#woFinish');await pg.click('#askY');await W(pg,400);
  r=await ev(pg,()=>({run:bike.run,p:bike.paused,a:!!S.active,n:S.hist.length}));ok(!r.run&&!r.p&&!r.a&&r.n===1,'после отмены таймер идёт дальше: '+J(r))});

 await test('6.28: вес, вписанный руками, данные здоровья больше не перезаписывают; правка по дате хранит служебные поля',async pg=>{
  const sync=v=>ev(pg,v=>{let r=S.meas.find(m=>m.date===today());/* то же условие, что при загрузке в health.js */if(r.weight==null||(r.src||{}).weight==='hc')r.weight=v},v);
  const put=()=>ev(pg,()=>{S.meas=[{date:today(),weight:82.4,fat:21,imp:500,src:{weight:'hc',fat:'ble'}}];save()});
  await put();await ev(pg,()=>addMeas());await pg.fill('#sheetIn [data-k=weight]','81.9');await pg.click('#mOk');await sync(82.4);ok(await ev(pg,()=>S.meas[0].weight)===81.9,'«Новые замеры»: вес вернулся к данным здоровья');
  await put();await ev(pg,()=>qaWeight());await pg.fill('#qwV','81.8');await pg.click('#qwOk');await sync(82.4);ok(await ev(pg,()=>S.meas[0].weight)===81.8,'быстрый ввод: вес вернулся к данным здоровья');
  await put();await ev(pg,()=>addMeas(today()));await pg.fill('#sheetIn [data-k=weight]','81.7');await pg.click('#mOk');await sync(82.4);const m=await ev(pg,()=>S.meas[0]);ok(m.weight===81.7&&m.imp===500&&m.src&&m.src.fat==='ble'&&!m.src.weight,'правка по дате потеряла поля: '+J(m))});

 await test('6.28: без звука, но с вибрацией о конце отдыха говорит уведомление без звука',async pg=>{
  await phone(pg);const r=await ev(pg,async()=>{const ch=async(s,v)=>{S.settings.sound=s;S.settings.vibro=v;restNotify(60,'Дальше');await 0;const n=N.on[900];restNotify(0);return n&&n.channelId};return{a:await ch(true,true),b:await ch(false,true),c:await ch(false,false),v:N.ch.rest3v}});
  ok(r.a==='rest2'&&r.b==='rest3v'&&!r.c,'каналы: '+J(r));ok(r.v&&r.v.vibration&&/silent/.test(r.v.sound),'беззвучный канал не создан: '+J(r.v))});

 await test('6.28: кардио в фоне: смены этапов и конец плана приходят уведомлениями, при возврате и на паузе снимаются',async pg=>{
  await phone(pg);await ev(pg,()=>{S.settings.bikeWarm=false;S.settings.bikeModes={bike:'int'};return startItems('Кардио',[{ex:'bike',sets:1,reps:9,rest:0}],null)});await pg.click('#bkGo');
  const L=()=>ev(pg,()=>Object.values(N.on).filter(n=>n.id>=910&&n.id<950).map(n=>[n.title,Math.round((n.schedule.at-bike.start)/1000)]));
  ok((await L()).length===0,'на открытом экране уведомления лишние');await hide(pg,true);await W(pg,50);let l=await L();
  ok(l.map(x=>x[1]).join()==='60,180,240,360,420,540'&&l[0][0]==='Спокойно'&&l[1][0]==='Быстро'&&l[5][0]==='План выполнен','этапы: '+J(l));
  await hide(pg,false);await W(pg,50);ok((await L()).length===0,'после возврата уведомления остались');await pg.click('#bkGo');await hide(pg,true);await W(pg,50);ok((await L()).length===0,'на паузе уведомления поставлены')});

 await test('6.28: «Без прыжков» видит скакалку и конькобежца, а брусья, тренажёр и гравитрон не трогает',async pg=>{
  const r=await ev(pg,()=>{S.settings.noJump=true;const nj=L=>L.map(n=>{const E=allEx().find(e=>e.n===n);return E?+careNj(E):n}).join('');S.cx[0].items=[newItem(allEx().find(e=>e.n==='Бёрпи').id)];S.cx.length=1;const F=careNjFind();
   return{a:nj(['Скакалка','Конькобежец','Бёрпи','Отжимания','Отжимания широким хватом']),b:nj(['Отжимания в тренажёре','Отжимания на брусьях','Отжимания на брусьях в гравитроне','Отжимания с колен','Отжимания от скамьи','Быстрая ходьба']),to:F[0]&&F[0].to&&EX(F[0].to.ex).n,bad:F[0]&&F[0].to&&careNj(EX(F[0].to.ex))}});
  ok(r.a==='11111','прыжки не отмечены: '+J(r));ok(r.b==='000000','отмечено лишнее: '+J(r));ok(r.to&&r.to!=='Конькобежец'&&!r.bad,'замена тоже с прыжками: '+r.to)});

 await test('6.28: сообщение о воде не остаётся ловить нажатия, «Отменить» в нём работает',async pg=>{
  await ev(pg,()=>{foodDay(today()).water=0;qaWater(250);toast('Другое сообщение')});ok(await ev(pg,()=>getComputedStyle($('toast')).pointerEvents)==='none','полоса сообщения осталась кликабельной');
  await ev(pg,()=>qaWater(250));await pg.click('#tsAct');ok(await ev(pg,()=>qaWaterNow())===250,'«Отменить» не сработало')});

 await test('6.28: запланированная пирамида начинается со своими повторами и весами, связка и отдых на месте',async pg=>{
  await ev(pg,()=>{S.settings.rate=false;S.hist=[];S.dated=[{id:'pp',date:today(),title:'Пирамида',mt:1,ex:[{id:'bench',kind:'reps',target:10,rp:120,sets:[{reps:10,w:40},{reps:8,w:50},{reps:6,w:60}]},{id:'curl',kind:'reps',target:12,ss:'s1',rp:75,sets:[{reps:12,w:10},{reps:12,w:10}]},{id:'triceps',kind:'reps',target:12,ss:'s1',rp:75,sets:[{reps:12,w:8},{reps:12,w:8}]}]}];save()});await home(pg);
  await pg.click('#nextBox [data-dps]');await pg.waitForSelector('#wo.on');const get=()=>ev(pg,()=>S.active.ex.map(e=>({s:e.sets.map(s=>s.reps+'x'+s.w).join(),r:e.rest,ss:e.ss})));let r=await get();
  ok(r[0].s==='10x40,8x50,6x60'&&r[0].r===120,'пирамида потерялась: '+J(r));ok(r[1].ss&&r[1].ss===r[2].ss&&r[1].r===75,'связка суперсета или отдых потерялись: '+J(r));
  await ev(pg,()=>{ed={i:0,j:0,reps:10,w:40,rpe:0};doneSet();stopRest()});r=await get();ok(r[0].s==='10x40,8x50,6x60','первый подход затёр веса остальных: '+r[0].s);
  /* лёгкая неделя: облегчается весь ряд, а не только первый подход */
  await ev(pg,()=>{S.active=null;closeWorkout();S.dated[0].run=0;careDlOn()});await home(pg);await pg.click('#nextBox [data-dps]');await pg.waitForSelector('#wo.on');const w=await ev(pg,()=>S.active.ex[0].sets.map(s=>s.w));ok(w.length===2&&w[0]<40&&w[0]>=30&&w[1]-w[0]===10,'облегчённый ряд: '+w)});

 await test('6.28: «Запись» не считается тренировкой: ни в цель недели, ни в виджете, ни на «Сводке», но идёт в тоннаж',async pg=>{
  const r=await ev(pg,()=>{const c=S.cx[0];[0,1,2,3,4,5,6].forEach(d=>S.week[d]=c.id);const res={n:c.name};for(const dur of [90,240]){S.hist=[{date:today(),ts:Date.now(),title:'Присед',log:1,dur,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]}];save();
   const D=nfwData();CMP.p='w';const cw=cmpCalc().L;show('sum');res[dur]={wk:streaks().thisWeek,wd:D.woDone,wo:D.wo,q3:q3Html(),day:document.querySelector('#sumPage [data-blk=tr]').innerText,start:!!document.querySelector('#sumPage [data-blk=tr] [data-act=start]'),n:(cw.find(x=>x.k==='wo')||{}).a,ton:(cw.find(x=>x.k==='ton')||{}).a}}return res});
  for(const d of [90,240]){const x=r[d];ok(x.wk===0,d+' с: пошла в цель недели');ok(!x.wd&&x.wo===r.n.slice(0,24),d+' с: виджет «'+x.wo+'»');ok(!/сделана/.test(x.q3+x.day)&&x.start&&/data-q3="start"/.test(x.q3),d+' с: «Сводка» считает день сделанным: '+x.day);ok(x.n===0&&x.ton>0,d+' с: сравнение '+x.n+' / '+x.ton)}
  await home(pg);ok(await pg.isVisible('#nextBox [data-act=start]:not([data-again])')&&/Записано/.test(await pg.innerText('#nextBox')),'на «Тренировках» пропал старт')});

 await test('6.28: тренировка из комплекса без длительности: время с отдыхом, как у комплекса, и не черновик',async pg=>{
  const id=await ev(pg,()=>{S.hist=[];S.cx[0].items=[{ex:'squat',sets:3,reps:8,w:20,rest:90},{ex:'curl',sets:3,reps:8,w:10,rest:60}];save();return S.cx[0].id});
  await ev(pg,id=>qlDraft(S.cx.find(c=>c.id===id),dAgo(1)),id);await pg.click('#heOk');const r=await ev(pg,()=>({d:S.hist[0].dur/60,e:woxEst(S.cx[0].items),f:woFrag(S.hist[0]),c:woCounts(S.hist[0])}));ok(r.d===r.e&&r.d>=15&&!r.f&&r.c,'длительность: '+J(r));
  /* одно кардио: ровно его минуты */
  await ev(pg,id=>{S.hist=[];S.cx[0].items=[{ex:'bike',sets:1,reps:30,rest:0}];qlDraft(S.cx[0],dAgo(1))},id);await pg.click('#heOk');ok(await ev(pg,()=>S.hist[0].dur)===1800,'кардио 30 минут записано не как 30')});

 await test('6.28: «легче» и «тяжелее» дают веса, которые есть: шаг упражнения в зале, свои гантели дома',async pg=>{
  const r=await ev(pg,()=>{const lat=allEx().find(e=>e.stp===5);S.active={ex:[]};S.profile.place='gym';const adj=(id,w,o)=>{const e={id,kind:'reps',target:10,sets:[{reps:o.r,w,rpe:o.p,done:true},{reps:10,w}]};coAdjust(e,0,10,w);return e.sets[1].reps+'x'+e.sets[1].w};
   const a={bench:coLower(EX('x_barbell_lunge'),60,1,.75),mach:coLower(lat,45,1,.75),up:adj(lat.id,45,{r:10,p:3}),down:adj(lat.id,45,{r:6,p:0}),light:lightItems([{ex:lat.id,sets:3,reps:10,w:45,rest:90}],50)[0].w};
   S.profile.place='home';S.profile.equip=['db'];S.inv.plates=[];S.inv.dbFixed=[4,8,12];const h=lightItems([{ex:'curl',sets:3,reps:10,w:12,rest:90}],50)[0];a.home=h.reps+'x'+h.w;S.active=null;return a});
  ok(r.bench===55&&r.mach===40&&r.light===40,'легче: '+J(r));ok(r.up==='10x50'&&r.down==='10x40','по ходу тренировки: '+J(r));ok(r.home==='8x12','дома предложен вес, которого нет: '+r.home)});

 await test('6.28: после болезни вес снижается один раз, без второго окна «С возвращением»',async pg=>{
  const go=async gap=>{await ev(pg,async g=>{window.T_NOASK=false;S.profile.place='gym';S.settings.readyLight=false;S.hist=[{date:dAgo(g),ts:Date.now()-g*864e5,title:'Т',dur:2400,ex:[{id:'squat',kind:'reps',target:10,full:true,sets:[{reps:10,w:20}]}]}];S.settings.care={pz:[{f:dAgo(g-1),t:dAgo(1),why:'sick',rem:0,soft:1}]};save();startItems('Первая',[{ex:'squat',sets:3,reps:10,w:20,rest:90}],null)},gap);await W(pg,350);
   const r=await ev(pg,()=>({ask:!!document.querySelector('#sheet.on #coY'),w:S.active&&S.active.ex[0].sets[0].w,b:S.active&&S.active.ex[0].back}));await ev(pg,()=>{closeSheet();S.active=null;closeWorkout()});return r};
  let r=await go(16);ok(!r.ask&&r.w===18,'две недели: '+J(r));r=await go(30);ok(!r.ask&&r.w===16&&r.b===2,'месяц: '+J(r))});

 await test('6.28: план на дату виден на «Сводке», в виджете, в напоминаниях и по «+ → Тренировка»',async pg=>{
  await phone(pg);await ev(pg,()=>{S.settings.rate=false;S.hist=[];[0,1,2,3,4,5,6].forEach(d=>S.week[d]=null);S.week[(dow()+3)%7]=S.cx[0].id;const ex=[{id:'pushup',kind:'reps',target:10,sets:[{reps:10,w:0}]}];S.settings.remind={on:true,time:'18:30'};S.dated=[{id:'t0',date:today(),title:'Лыжная база',mt:1,ex},{id:'t3',date:dAgo(-3),title:'Турник во дворе',mt:1,ex},{id:'t4',date:dAgo(-4),tm:'07:15',title:'Утренняя',mt:1,ex}];save();show('sum')});
  ok(/Лыжная база/.test(await pg.innerText('#sumPage [data-blk=tr]'))&&/Лыжная база/.test(await pg.innerText('#q3')),'на «Сводке» плана нет');ok(await ev(pg,()=>nfwData().wo)==='Лыжная база','виджет пишет «Отдых»');ok(!/отдых/i.test(await ev(pg,()=>dayNow('home').tips.map(x=>x.t).join(' '))),'совет говорит про отдых');
  const n=await ev(pg,async()=>{await setupRemind();const f=t=>Object.values(N.on).filter(n=>n.body&&n.body.includes(t)).map(n=>{const a=n.schedule.at;return ds(a)+' '+a.toTimeString().slice(0,5)}).join();return{a:f('Турник'),b:f('Утренняя'),x:dAgo(-3)+' 18:30',y:dAgo(-4)+' 07:15'}});ok(n.a===n.x&&n.b===n.y,'напоминания: '+J(n));
  /* убрали план: напоминание снято */await ev(pg,()=>{show('home');selDay=(dow()+1)%7;dpDel('t3');save();dpRem()});await W(pg,200);ok(!(await ev(pg,()=>Object.values(N.on).some(n=>/Турник/.test(n.body||'')))),'напоминание убранного плана осталось');
  await ev(pg,()=>{show('sum');qaAction('wo')});await pg.waitForSelector('#wo.on');ok(await ev(pg,()=>S.active.title)==='Лыжная база','«+ → Тренировка» начала не то')});

 await test('6.28: время, вписанное для будущего дня, сохраняется, просроченный план виден сегодня, старый убирается',async pg=>{
  await ev(pg,()=>{S.dated=[];S.hist=[];qlDraft(S.cx[0],today())});await pg.fill('#heD',await ev(pg,()=>dAgo(-2)));await pg.fill('#heTm','23:45');await pg.click('#heOk');ok(await ev(pg,()=>S.dated.length===1&&S.dated[0].tm)==='23:45','время плана: '+await ev(pg,()=>J(S.dated&&S.dated[0]&&S.dated[0].tm)).catch(()=>'?'));
  await ev(pg,()=>{const ex=[{id:'pushup',kind:'reps',target:10,sets:[{reps:10,w:0}]}];S.dated=[{id:'o8',date:dAgo(8),title:'Недельной давности',mt:1,ex},{id:'o20',date:dAgo(20),title:'Забытая',mt:1,ex}];save()});await home(pg);
  ok(/Недельной давности/.test(await pg.innerText('#nextBox'))&&!/Забытая/.test(await pg.innerText('#nextBox')),'просроченный план не виден: '+await pg.innerText('#nextBox'));ok(await ev(pg,()=>S.dated.map(p=>p.id).join())==='o8','старый план не убран');
  await pg.click('#nextBox [data-dp=o8] [data-dpe]');await pg.click('#heOk');ok(await ev(pg,()=>S.hist.length===1&&S.hist[0].date===dAgo(8)&&!S.hist[0]._tm&&!S.dated.length),'«Записать» не перенесло план в историю')});

 await test('6.28: «Сравнение»: неполный сегодняшний день не портит среднее, «Свои» сравнивает равные сроки',async pg=>{
  const r=await ev(pg,()=>{const f=foodState();f.days={};for(let i=0;i<14;i++)f.days[dAgo(i)]={items:[{id:'i'+i,t:'09:00',n:'Еда',kcal:i?2000:200,p:100}],water:0};S.hist=[];for(let i=1;i<=8;i++)S.hist.push({date:dAgo(i),ts:Date.now()-i*864e5,title:'Т',dur:3600,ex:[]});save();CMP={p:'w',a:null,b:null};const w=cmpCalc().L.find(x=>x.k==='eat');CMP.p='c';const R=cmpRanges(),n=R.map(q=>cmpDays(q).length),pm=cmpDays([R[1][0],dShift(R[0][0],-1)]).length;
   /* разные сроки, выбранные руками: 2 тренировки за 2 дня и 4 за 4 дня — одинаково часто */CMP.a=[dAgo(2),dAgo(1)];CMP.b=[dAgo(6),dAgo(3)];const t=cmpCalc().L.find(x=>x.k==='wo');return{a:w.a,b:w.b,n,pm,wo:[t.a,t.b,t.u]}});
  ok(r.a===2000&&r.b===2000,'сегодняшние 200 ккал в среднем: '+J(r));ok(r.n[1]===Math.min(r.n[0],r.pm),'сроки разной длины: '+J(r));ok(r.wo[0]===7&&r.wo[1]===7&&/недел/.test(r.wo[2]),'суммы не приведены к неделе: '+J(r))});

 await test('6.28: пауза кончилась, пока приложение открыто: напоминания возвращаются сами',async pg=>{
  await phone(pg);const r=await ev(pg,async()=>{S.settings.remind={on:true,time:'18:00'};S.week[0]=S.cx[0].id;const n=()=>Object.keys(N.on).filter(i=>i>=100&&i<107).length;await setupRemind();const a=n();carePzStart('trip',3,true,false);await new Promise(r=>setTimeout(r,100));const b=n();S.settings.care.pz[0].f=dAgo(4);S.settings.care.pz[0].t=dAgo(1);return{a,b}});ok(r.a>0&&r.b===0,'пауза не сняла напоминания: '+J(r));
  await hide(pg,true);await hide(pg,false);await W(pg,150);ok(await ev(pg,()=>Object.keys(N.on).some(i=>i>=100&&i<107)),'после паузы напоминаний нет')});

 await test('6.28: «+ → Тренировка» начинает сегодняшнюю, а не день из ленты; сделанную не называет отдыхом',async pg=>{
  await ev(pg,()=>{S.hist=[];S.dated=[];S.settings.rate=false;[0,1,2,3,4,5,6].forEach(d=>S.week[d]=S.cx[1].id);S.week[dow()]=S.cx[0].id;save();show('home');selDay=(dow()+1)%7;renderHome();show('eat');qaAction('wo')});await pg.waitForSelector('#wo.on');
  ok(await ev(pg,()=>S.active.cx===S.cx[0].id),'начался комплекс другого дня');await ev(pg,()=>{S.active=null;closeWorkout();S.hist=[{date:today(),ts:Date.now(),cx:S.cx[0].id,title:S.cx[0].name,dur:2400,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]}];save();qaAction('wo')});await W(pg,200);
  ok(/уже потренировался/.test(await toastT(pg))&&await ev(pg,()=>!S.active),'после сделанной тренировки: '+await toastT(pg))});

 await test('6.28: «Запись»: смена упражнения чипом не стирает время, день и «Подробнее»',async pg=>{
  await ev(pg,()=>{S.hist=[{date:dAgo(2),ts:Date.now()-2*864e5,title:'Т',dur:2400,ex:['squat','curl'].map(id=>({id,kind:'reps',target:10,sets:[{reps:10,w:10}]}))}];save();qlOpen(false,dAgo(1))});
  await pg.fill('#qlT','07:20');await pg.click('#qlX summary');await pg.fill('#qlXa','121');await pg.fill('#qlXn','Во дворе');await pg.locator('#qlRec [data-qlx]:not(.on)').first().click();
  ok(await pg.inputValue('#qlT')==='07:20'&&await pg.inputValue('#qlXa')==='121'&&await pg.inputValue('#qlXn')==='Во дворе','введённое пропало');ok(await pg.inputValue('#qlD')===await ev(pg,()=>dAgo(1)),'день сменился');
  /* выход из выбора стрелкой возвращает в это же окно */await pg.click('#qlEx');await pg.waitForSelector('#pick.on');await ev(pg,()=>backKey());ok(await pg.isVisible('#qlXn')&&await pg.inputValue('#qlXn')==='Во дворе','после отмены выбора окно не вернулось')});

 await test('6.28: 170 секунд: «2 мин» рядом с «короче 3 минут», а не «3 мин»',async pg=>{
  await ev(pg,()=>{S.hist=[{date:today(),ts:Date.now(),title:'Короткая',dur:170,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]}];save();histView(0)});const t=await pg.innerText('#sheetIn');ok(/Короче 3 минут/.test(t)&&/2 мин/.test(t)&&!/\b3 мин(?!ут)/.test(t),'итоги: '+t);
  await ev(pg,()=>{closeSheet();window.ME_FROM=view;meGrp='hist';show('me')});ok(/2 мин/.test(await pg.innerText('#doneBox')),'в истории другое число: '+await pg.innerText('#doneBox'))});

 await test('6.28: пока тренировка идёт, рядом нет «Дня отдыха» и «ты уже потренировался»',async pg=>{
  const r=await ev(pg,async()=>{S.settings.rate=false;[0,1,2,3,4,5,6].forEach(d=>S.week[d]=null);S.week[(dow()+3)%7]=S.cx[0].id;S.hist=[{date:today(),ts:Date.now(),title:'Утренняя',dur:2400,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]}];save();await startItems('Вечерняя',[newItem('curl')],null);closeWorkout();selDay=dow();show('home');return{t:$('v-home').innerText,a:dayNow('home').all.map(x=>x.t).join(' | ')}});
  ok(/Идёт тренировка/i.test(r.t)&&/Вечерняя/.test(r.t),'нет карточки идущей тренировки');ok(!/День отдыха/i.test(r.t),'рядом «День отдыха»');ok(!/потренировался|отдых/i.test(r.a),'советы спорят: '+r.a)});
};
