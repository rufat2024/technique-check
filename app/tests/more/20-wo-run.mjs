/* Ход тренировки: таймер кардио и конец тренировки, идущий подход, голос, пульсометр, размеры кнопок */
export default async({test,ok,ev})=>{
 const M=6e4;
 const go=(pg,items,title='Зал')=>ev(pg,([t,i])=>{S.settings.rate=false;S.settings.camSet=false;S.settings.sides=false;return startItems(t,i,null)},[title,items]);
 const CURL={ex:'curl',sets:3,reps:10,w:10,rest:60},BIKE={ex:'bike',sets:1,reps:30,rest:0};
 /* будто таймер кардио идёт уже min минут */
 const ride=(pg,min)=>ev(pg,ms=>{bike.start-=ms;bike.t0-=ms},min*M);
 const asks=pg=>ev(pg,()=>{window.T_NOASK=false});
 const bk=pg=>ev(pg,()=>({run:bike.run,p:bike.paused,km:$('bkKm').value}));

 await test('6.28: «Готово» при идущем таймере кардио: минуты попадают в историю, таймер не уходит в другую тренировку',async pg=>{
  await go(pg,[BIKE],'Кардио');await asks(pg);await pg.click('#bkGo');await ride(pg,20);await pg.click('#bkClose');await pg.click('#woFinTop');await pg.waitForTimeout(200);
  const t=await pg.isVisible('#askY')?await pg.innerText('#sheetIn'):'';ok(!/Ни одного подхода/.test(t),'20 минут кардио названы пустой тренировкой');await pg.waitForTimeout(600);
  const r=await ev(pg,()=>{const h=S.hist[S.hist.length-1];return{t:h&&h.title,m:h&&h.ex[0].sets[0].reps,a:!!S.active}});ok(r.t==='Кардио'&&r.m===20&&!r.a,'минуты потеряны: '+JSON.stringify(r));const b=await bk(pg);ok(!b.run&&!b.p,'таймер идёт дальше: '+JSON.stringify(b));
  /* смешанная тренировка: силовая сделана, велосипед ещё крутится */
  await ev(pg,()=>{closeSheet();window.T_NOASK=true});await go(pg,[CURL,BIKE],'Смешанная');await ev(pg,()=>{S.active.ex[0].sets.forEach(s=>s.done=true);S.active.cur=1;renderWo()});await pg.click('#wo .wobar [data-bike]');await pg.click('#bkGo');await ride(pg,25);await pg.click('#bkClose');await asks(pg);
  await pg.click('#woFinTop');await pg.waitForTimeout(900);const h=await ev(pg,()=>S.active?null:S.hist[S.hist.length-1].ex.map(e=>e.id+e.sets.length+':'+e.sets[0].reps));ok(h&&h.join()==='curl3:10,bike1:25','кардио не записано: '+h);ok(!(await bk(pg)).run,'таймер остался идти')});

 await test('6.28: «Готово» при таймере кардио: отказ в вопросе таймер не трогает, отмена тренировки его останавливает',async pg=>{
  await go(pg,[CURL,BIKE],'Смешанная');await asks(pg);await ev(pg,()=>{openBike(1)});await pg.click('#bkGo');await ride(pg,10);await pg.click('#bkClose');await pg.click('#woFinTop');await pg.waitForSelector('#askY');
  const t=await pg.innerText('#sheetIn');ok(/Сделано 1 из 4/.test(t)&&/кардио запишутся/.test(t),'в вопросе нет минут кардио: '+t);await pg.click('#askN');ok((await bk(pg)).run&&await ev(pg,()=>!!S.active&&!S.active.ex[1].sets[0].done),'отказ остановил таймер');
  await pg.locator('#woCancel').click();await pg.waitForSelector('#askY');ok(/не попадут/.test(await pg.innerText('#sheetIn')),'отмена не предупреждает');await pg.click('#askY');await pg.waitForTimeout(200);
  ok(await ev(pg,()=>!S.active&&!S.hist.length)&&!(await pg.isVisible('#wo')),'тренировка не отменилась');ok(!(await bk(pg)).run,'таймер отменённой тренировки идёт дальше');
  await ev(pg,()=>{window.T_NOASK=true});await go(pg,[BIKE],'Новая');ok(/Старт/.test(await pg.innerText('#bkGo')),'новое кардио открылось с чужим таймером')});

 await test('6.28: «Свернуть» вместо ✕; тренировку, начатую случайно, можно отменить',async pg=>{
  await go(pg,[CURL]);await ev(pg,()=>{ed={i:0,j:0,reps:10,w:10,rpe:0};doneSet();stopRest()});const n=await ev(pg,()=>S.hist.length);
  ok(!/✕/.test(await pg.innerText('#woClose')+await ev(pg,()=>$('bkClose').textContent)),'сворачивание выглядит как отмена');await pg.click('#woClose');ok(await ev(pg,()=>!!S.active),'сворачивание отменило тренировку');await ev(pg,()=>openWorkout());
  await pg.click('#woCancel');await pg.waitForSelector('#askY');const t=await pg.innerText('#sheetIn');ok(/Сделанные подходы \(1\)/.test(t),'не сказано, что пропадёт: '+t);await pg.click('#askN');ok(await ev(pg,()=>S.active.ex[0].sets[0].done),'отказ отменил тренировку');
  await pg.click('#woCancel');await pg.click('#askY');await pg.waitForTimeout(150);ok(await ev(pg,n=>!S.active&&S.hist.length===n,n)&&!(await pg.isVisible('#wo')),'тренировка не отменилась')});

 await test('6.28: свёрнутый таймер кардио переживает перезапуск приложения, сам на экран не выскакивает',async pg=>{
  await go(pg,[CURL,BIKE]);await ev(pg,()=>openBike(1));await pg.click('#bkGo');await ride(pg,12);await pg.fill('#bkKm','4');await pg.click('#bkClose');await pg.waitForTimeout(1800);ok(await ev(pg,()=>!!S.active.bk),'состояние таймера стёрлось');
  await ev(pg,()=>saveFlush());await pg.reload();await pg.waitForTimeout(700);const r=await ev(pg,()=>({run:bike.run,m:Math.round((Date.now()-bike.start)/60000),bk:$('bk').classList.contains('on'),i:bike.item}));ok(r.run&&r.m===12&&r.i===1&&!r.bk,'таймер потерян или открылся сам: '+JSON.stringify(r));
  await ev(pg,()=>{S.active.cur=1;renderWo()});await pg.click('#woBkOpen');ok(await pg.inputValue('#bkKm')==='4','километры потеряны');
  /* на паузе */await pg.click('#bkGo');await pg.click('#bkClose');await pg.waitForTimeout(1800);await ev(pg,()=>saveFlush());await pg.reload();await pg.waitForTimeout(700);ok(await ev(pg,()=>!bike.run&&Math.round(bike.paused/60)===12),'пауза потеряна')});

 await test('6.28: таймер кардио забыли на ночь: минуты спрашивает, а не пишет десять часов; недолгий перерыв не трогает',async pg=>{
  await go(pg,[BIKE],'Кардио');await pg.click('#bkGo');await ride(pg,10);await pg.waitForTimeout(1800);await ev(pg,()=>saveFlush());
  const back=async(min,alive)=>{await ev(pg,([a,b])=>{const j=JSON.parse(localStorage.getItem('podhod-v2')),n=Date.now();j.active.bk.start=n-a*60000;j.active.bk.t0=n-a*60000;j.active.start=j.active.last=n-a*60000;window.__j=JSON.stringify(j);window.__al=n-b*60000;S=JSON.parse(window.__j);saveQ=true;saveFlush();localStorage.setItem('podhod-bkat',window.__al)},[min,alive]);await ev(pg,()=>{DBS.flush&&DBS.flush()});await pg.reload();await pg.waitForTimeout(700)};
  await back(29,25);ok(await ev(pg,()=>bike.run)&&!(await pg.isVisible('#bfMin')),'перерыв в пределах плана остановил таймер');
  await back(600,590);ok(await pg.isVisible('#bfMin')&&await ev(pg,()=>!bike.run),'ночь засчитана в кардио');ok(await pg.inputValue('#bfMin')==='30','подставлено не по плану: '+await pg.inputValue('#bfMin'));
  await pg.click('#bfSeen');ok(await pg.inputValue('#bfMin')==='10','до закрытия было 10 минут');await pg.fill('#bfMin','14');await pg.click('#bfOk');await pg.waitForTimeout(200);ok(await ev(pg,()=>S.active.ex[0].sets[0].reps===14&&S.active.ex[0].sets[0].done),'минуты не записались')});

 await test('6.28: пауза в кардио не превращает поездку в простой',async pg=>{
  await go(pg,[BIKE,CURL]);await pg.click('#bkGo');await ev(pg,()=>{const m=25*60000;bike.start-=m;bike.t0-=m;['start','last','t1'].forEach(k=>{if(S.active[k])S.active[k]-=m})});
  await pg.click('#bkGo');await pg.waitForTimeout(100);await pg.click('#bkGo');await pg.click('#bkEnd');await pg.waitForTimeout(150);const r=await ev(pg,()=>({idle:S.active.idle||0,q:woDur(S.active,true).q}));ok(!r.idle&&!r.q,'25 минут езды вычтены как простой: '+JSON.stringify(r))});

 await test('6.28: «Выйти и стереть данные»: отдых и таймер кардио прежнего человека не остаются',async pg=>{
  await go(pg,[CURL,BIKE]);await ev(pg,()=>{ed={i:0,j:0,reps:10,w:10,rpe:0};doneSet();openBike(1)});await pg.click('#bkGo');await ride(pg,10);await pg.click('#bkClose');await ev(pg,()=>phoneWipe());
  const r=await ev(pg,()=>({r:$('rest').classList.contains('on'),b:bike.run,w:$('wo').classList.contains('on'),a:!!S.active}));ok(!r.r&&!r.b&&!r.w&&!r.a,'осталось от прежнего человека: '+JSON.stringify(r))});

 await test('6.28: правка тренировки: планка 240 с, жим ногами 320 кг и гравитрон без помощи сохраняются, глупые числа нет',async pg=>{
  await ev(pg,()=>{const g=LIB.find(isAsst);S.hist=[{id:'q',date:today(),ts:Date.now(),title:'Т',dur:1800,ex:[{id:'plank',kind:'time',target:60,sets:[{reps:240}]},{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:320}]},{id:g.id,kind:'reps',target:10,sets:[{reps:8,w:0}]}]}];save();editHist(0)});
  await pg.fill('#heT','Новое имя');await pg.click('#heOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>S.hist[0].title==='Новое имя'),'окно не сохраняется: '+await pg.innerText('#toast'));
  await ev(pg,()=>editHist(0));await pg.fill('[data-hs="0.0.reps"]','9000');await pg.click('#heOk');ok(/Секунды: от 1 до 3.600/.test(await pg.innerText('#toast')),'предел секунд: '+await pg.innerText('#toast'));await pg.fill('[data-hs="0.0.reps"]','50');await pg.fill('[data-hs="1.0.w"]','900');await pg.click('#heOk');ok(/Вес: от 0 до 500/.test(await pg.innerText('#toast')),'предел веса: '+await pg.innerText('#toast'))});

 await test('6.28: пульсометр не отвечает: тренировка открывается с подсказкой, окно помощи только по нажатию ❤',async pg=>{
  await ev(pg,()=>{window.__bl=0;window.Capacitor={Plugins:{BluetoothLe:{initialize:async()=>{},isEnabled:async()=>({value:true}),connect:async()=>{window.__bl++;await new Promise(r=>setTimeout(r,250));throw new Error('timeout')},addListener:async()=>({remove(){}})}}};S.settings.hrDevice='AA';S.settings.hrName='Браслет'});
  await go(pg,[CURL]);await ev(pg,()=>openSet(0,0,true));await pg.waitForTimeout(700);ok(await ev(pg,()=>window.__bl)===1,'не пробовал подключиться');ok(await pg.isVisible('#seOk')&&!(await pg.isVisible('#hrGo')),'окно подхода заменила помощь по пульсу');ok(/нажми ❤/.test(await pg.innerText('#toast')),'нет подсказки');
  await ev(pg,()=>closeSheet());await pg.click('#wo .wohr');await pg.waitForTimeout(700);ok(await pg.isVisible('#hrGo'),'по нажатию ❤ помощь не открылась');await ev(pg,()=>{delete window.Capacitor})});

 await test('6.28: идущий подход: «Готово» спрятано, отказ закончить и «Свернуть» его не сбрасывают, менять упражнение нельзя',async pg=>{
  await ev(pg,()=>{S.settings.camIn=false});await go(pg,[CURL,{ex:'bench',sets:2,reps:10,w:20,rest:60}]);await ev(pg,()=>{ed={i:0,j:0,reps:10,w:10,rpe:0};doneSet();stopRest()});await pg.click('#woGo');
  ok(!(await pg.isVisible('#woFinTop')),'«Готово» рядом с идущим подходом');ok(await pg.locator('#wo .srun [data-wsw]:visible,#wo .srun [data-wed]:visible').count()===0,'посреди подхода можно заменить упражнение или удалить подход');
  await ev(pg,()=>{SR.t0-=30000;window.T_NOASK=false;finishWorkout()});await pg.waitForSelector('#askN');await pg.click('#askN');await pg.waitForTimeout(350);ok(await ev(pg,()=>!!SR)&&/^0:3/.test(await pg.innerText('#srT')),'отказ остановил подход');
  await pg.click('#woClose');ok(await ev(pg,()=>!!SR&&!!S.active)&&!(await pg.isVisible('#wo')),'«Свернуть» отменил подход');await ev(pg,()=>openWorkout());await pg.waitForTimeout(350);ok(/^0:3/.test(await pg.innerText('#srT')),'после возврата таймер подхода потерян');
  await pg.click('#srDone');await pg.click('#seOk');await pg.waitForTimeout(100);ok(await ev(pg,()=>S.active.ex[0].sets[1].done&&S.active.ex[0].sets[1].dur>=30&&!SR),'подход не записался');
  /* упражнение всё же исчезло (другая вкладка): экран не замирает */await ev(pg,()=>{stopRest();setRun(0,2);S.active.ex.splice(0,1)});await pg.waitForTimeout(600);ok(await ev(pg,()=>!SR)&&await pg.isVisible('#woGo'),'экран подхода замер')});

 await test('6.28: удалили упражнение перед идущим кардио: таймер остаётся у своего упражнения',async pg=>{
  await go(pg,[{...CURL,sets:1},{ex:'plank',sets:1,reps:30,rest:0},BIKE]);await ev(pg,()=>openBike(2));await pg.click('#bkGo');await ride(pg,5);await pg.click('#bkClose');await ev(pg,()=>openSet(0,0,true));await pg.click('#seDel');await pg.click('#askY');await pg.waitForTimeout(100);
  ok(await ev(pg,()=>S.active.ex[bike.item].id==='bike'),'таймер сбился на другое упражнение');await ev(pg,()=>{finishBike(false)});ok(await ev(pg,()=>S.active.ex[1].sets[0].reps===5&&!S.active.ex[0].sets[0].done),'минуты не у кардио')});

 await test('6.28: «Мин» и «Км» в строке кардио меняют план таймера, а после записи поправляют итог',async pg=>{
  await go(pg,[CURL,BIKE]);await ev(pg,()=>{S.active.cur=1;renderWo()});await pg.locator('#wo .wov').first().click();const t=await pg.innerText('#sheetIn');ok(/Минуты/i.test(t)&&/Км/i.test(t)&&!/Повторы/i.test(t),'открылось окно повторов: '+t);
  await pg.fill('#ceMin','20');await pg.fill('#ceKm','7.5');await pg.click('#ceOk');await pg.waitForTimeout(100);ok(await ev(pg,()=>S.active.ex[1].target===20&&S.active.ex[1].km===7.5),'план не изменился');
  await pg.click('#wo .wobar [data-bike]');ok(await pg.innerText('#bkLeft')==='20:00','таймер остался на '+await pg.innerText('#bkLeft'));ok(await pg.inputValue('#bkKm')==='7.5','км не дошли до таймера');await pg.click('#bkGo');await ride(pg,18);await pg.click('#bkEnd');await pg.waitForTimeout(150);
  await ev(pg,()=>{S.active.cur=1;renderWo()});await pg.evaluate(()=>bkEdit(1));await pg.fill('#ceMin','19');await pg.click('#ceOk');ok(await ev(pg,()=>S.active.ex[1].sets[0].reps===19&&S.active.ex[1].sec===1140),'итог не поправился')});

 await test('6.28: двойное касание: «Начать подход» не записывает подход, «Записать подход» не отменяет результат',async pg=>{
  await ev(pg,()=>{S.settings.camIn=false});await go(pg,[CURL]);const c=await pg.locator('#woGo').boundingBox(),x=c.x+c.width*.7,y=c.y+c.height/2;await pg.mouse.click(x,y);await pg.waitForTimeout(60);{const d=await pg.locator('#srDone').boundingBox();await pg.mouse.click(d.x+d.width/2,d.y+d.height/2)}
  ok(await ev(pg,()=>!!SR&&!$('sheet').classList.contains('on')),'второе касание сразу закончило подход');await pg.waitForTimeout(1200);
  /* второе касание попадает на «Отмена» и «Удалить подход» окна результата */
  for(const s of ['#sheetIn .grid2 [data-close]','#seDel']){if(!(await ev(pg,()=>!!SR))){await ev(pg,()=>{closeSheet();setRun(0,0)});await pg.waitForTimeout(1200)}await pg.click('#srDone');await pg.waitForSelector(s);await ev(pg,s=>document.querySelector(s).click(),s);ok(await pg.isVisible('#seOk')&&await ev(pg,()=>S.active.ex[0].sets.length===3),'второе касание закрыло результат: '+s);await pg.waitForTimeout(500)}
  await pg.click('#seDel');ok(/Удалить подход 1/.test(await pg.innerText('#sheetIn')),'сделанный подход удаляется без вопроса');await pg.click('#askN');ok(await pg.isVisible('#seOk'),'после отказа окно результата пропало');await pg.click('#seOk');ok(await ev(pg,()=>S.active.ex[0].sets[0].done),'подход не записался')});

 await test('6.28: «Дальше» в голосе, уведомлении и на экране называет выбранное упражнение',async pg=>{
  await go(pg,[CURL,{ex:'bench',sets:2,reps:10,w:20,rest:60},{ex:'squat',sets:3,reps:10,w:20,rest:60}]);await ev(pg,()=>{window.__say=[];const s=say;say=function(t){__say.push(t);return s(t)}});await pg.locator('#wo .worgt [data-cur="2"]').click();
  await ev(pg,()=>{ed={i:2,j:0,reps:10,w:20,rpe:0};doneSet()});const r=await ev(pg,()=>({s:__say.join('|'),n:rest.nText,a:S.active.rest.next,box:$('rNextBox').textContent,q:EX('squat').n}));for(const k of ['s','n','a','box'])ok(r[k].includes(r.q),k+' называет другое: '+JSON.stringify(r));
  /* упражнение закрыто: дальше по порядку */await ev(pg,()=>{stopRest();for(const j of [1,2]){ed={i:2,j,reps:10,w:20,rpe:0};doneSet()}});ok(await ev(pg,()=>rest.nText.includes(EX('curl').n)&&$('rNextBox').textContent.includes(EX('curl').n)),'после закрытого упражнения')});

 await test('6.28: суперсет после выбора в ленте: «Дальше» всё равно второе упражнение связки',async pg=>{
  await go(pg,[{...CURL,ss:1},{ex:'triceps',sets:3,reps:10,w:10,rest:60,ss:1}]);await ev(pg,()=>{S.active.cur=1;ed={i:0,j:0,reps:10,w:10,rpe:0};doneSet();S.active.cur=1;ed={i:1,j:0,reps:10,w:10,rpe:0};doneSet()});ok(await ev(pg,()=>rest.nText.includes(EX('curl').n)&&$('rNextBox').textContent.includes(EX('curl').n)),'голос и экран разошлись: '+await ev(pg,()=>rest.nText+' / '+$('rNextBox').textContent))});

 await test('6.28: «Мало времени»: после половины подходов вес прибавить не предлагает и объёмом не хвалит',async pg=>{
  await ev(pg,()=>{S.settings.rate=false;S.settings.coAdj=false;S.hist=[{date:dAgo(9),ts:Date.now()-9*864e5,cx:'z1',title:'Проба',dur:1800,ex:[{id:'curl',kind:'reps',target:12,sets:[{reps:12,w:20}]}]}];S.cx=[{id:'z1',name:'Проба',items:[{ex:'curl',sets:6,reps:12,w:20,rest:120,step:2},{ex:'squat',sets:4,reps:12,w:0,rest:120}]}];save();shortSheet(S.cx[0])});
  await pg.click('[data-shm="15"]');await pg.click('#shGo');await pg.waitForTimeout(300);const n=await ev(pg,()=>S.active.ex.map(e=>e.sets.length));ok(n[0]<6,'тренировка не сжалась: '+n);
  await ev(pg,()=>{S.active.ex.forEach((e,i)=>e.sets.forEach((s,j)=>{ed={i,j,reps:12,w:s.w,rpe:0};doneSet();stopRest()}));window.T_NOASK=false;S.active.start-=20*60000;finishWorkout()});await pg.waitForTimeout(900);
  const t=await pg.innerText('#sheetIn');ok(!/можно прибавить/.test(t),'предлагает прибавить: '+t.slice(0,200));ok(!/объём|больше, чем/i.test(t),'сравнивает сжатую с полной');const h=await ev(pg,()=>{const h=JSON.parse(JSON.stringify(S.hist[S.hist.length-1]));return{s:h.short,f:h.ex[0].full,sg:(suggestion(S.cx[0].items[0])||{}).up}});ok(h.s===1&&h.f===false&&!h.sg,'запись не помнит, что сжата: '+JSON.stringify(h))});

 await test('6.28: восстановление: пара лёгких подходов мышцы не красит, полная работа считается как раньше',async pg=>{
  const r=await ev(pg,()=>{const go=(id,n)=>{S.hist=[{date:today(),ts:Date.now()-36e5,title:'т',dur:600,ex:[{id,kind:'reps',sets:[...Array(n)].map(()=>({reps:8}))}]}];const R=recovery();return Object.keys(R).filter(m=>R[m]<90).length};const a=go('kneepush',2);const c=go('kneepush',4);S.hist=[{date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id:'squat',kind:'reps',sets:[1,2,3,4].map(()=>({reps:12}))}]}];return{a,c,q:recovery().quads}});
  ok(r.a===0,'16 отжиманий с колен: устали групп '+r.a);ok(r.c>0&&r.q===50,'полная работа: '+JSON.stringify(r))});

 await test('6.28: первый подход: сначала объясняет камеру, «Без камеры» запоминается; без доступа плитка не горит',async pg=>{
  await go(pg,[CURL]);await ev(pg,()=>{window.T_NOASK=false;window.T_KEEPCAM=false});await pg.click('#woGo');await pg.waitForTimeout(150);ok(await pg.isVisible('#scN')&&await pg.locator('#srFr').count()===0,'камера включилась без объяснения');
  await pg.click('#scN');await pg.waitForTimeout(150);ok(await ev(pg,()=>!!SR&&!SR.cam&&S.settings.camIn===false),'подход без камеры не начался');await ev(pg,()=>srCancel());await pg.click('#woGo');await pg.waitForTimeout(100);ok(!(await pg.isVisible('#scN'))&&await ev(pg,()=>!!SR),'спрашивает второй раз');await ev(pg,()=>srCancel());
  /* камера включена, но доступа не дали */await ev(pg,()=>{S.settings.camIn=true;setRun(0,0)});await pg.waitForFunction(()=>SR&&!SR.cam,null,{timeout:9000}).catch(()=>ev(pg,()=>window.postMessage({podhod:'nocam'},'*')));await pg.waitForTimeout(200);ok(!(await pg.getAttribute('#srCamT','class')).includes('act'),'в подходе плитка горит');
  await ev(pg,()=>srCancel());ok(!(await pg.getAttribute('#srCamT','class')).includes('act'),'после отказа плитка «Камера» горит');await pg.click('#srCamT');ok(await ev(pg,()=>S.settings.camIn===true&&!S.active.nocam)&&(await pg.getAttribute('#srCamT','class')).includes('act'),'нажатие не включило камеру обратно')});

 /* распознавание речи: своя заглушка, фразы приходят по частям, как на телефоне */
 const mic=async(pg,o={})=>{await ev(pg,o=>{window.__st=0;window.__L={};window.Capacitor={Plugins:{SpeechRecognition:{addListener:async(n,f)=>{window.__L[n]=f;return{remove(){}}},start:async()=>{window.__st++;if(o.dead)setTimeout(()=>window.__L.listeningState({status:'stopped'}),20)},stop:async()=>{},isListening:async()=>({listening:!o.dead})}}};S.settings.vc=true;S.settings.vcWake=!o.free;S.settings.camIn=false},o);await go(pg,[CURL,{ex:'bench',sets:2,reps:10,w:20,rest:60}]);await pg.waitForTimeout(800)};
 const said=(pg,t)=>ev(pg,t=>window.__L.partialResults({matches:[t]}),t),st=pg=>ev(pg,()=>S.active.ex[0].sets.map(s=>s.done?s.reps:'-').join());
 await test('6.28: голос: «готово, 12 повторов» пишет 12, а итог той же фразы не закрывает следующий подход',async pg=>{
  await mic(pg);for(const t of ['тренер','тренер готово','тренер готово 12','тренер готово 12 повторов']){await said(pg,t);await pg.waitForTimeout(150)}await pg.waitForTimeout(1100);ok(await st(pg)==='12,-,-','записано: '+await st(pg));
  await pg.waitForTimeout(1300);await said(pg,'тренер готово 12 повторов');await pg.waitForTimeout(1200);ok(await st(pg)==='12,-,-','повтор фразы закрыл следующий подход: '+await st(pg));
  /* пока ждали число, подход закрыли пальцем */await ev(pg,()=>{VC.last=0;VC.done='';stopRest()});await said(pg,'тренер готово');await ev(pg,()=>{ed={i:0,j:1,reps:9,w:10,rpe:0};doneSet()});await pg.waitForTimeout(1200);ok(await st(pg)==='12,9,-','команда ушла в следующий подход: '+await st(pg));
  ok(await ev(pg,()=>[vcNum('готово двадцать пять'),vcNum('сделал семнадцать'),vcNum('готово тридцать')].join())==='25,17,30','числа словами');await ev(pg,()=>{delete window.Capacitor})});

 await test('6.28: голос: посторонняя речь не выполняет команды',async pg=>{
  await mic(pg,{free:1});await ev(pg,()=>setRun(0,0));for(const t of ['у тебя есть минутка','шесть','стопы шире','импульс','готовься к отпуску','ну я уже сделал все что ты просил вчера']){ok(await ev(pg,t=>vcWake([t]).every(m=>!vcHandle(m)),t),'сработало на «'+t+'»');ok(await ev(pg,()=>!!SR),'подход закрылся: '+t)}
  /* живая фраза началась со слова команды и пошла дальше */await ev(pg,()=>{VC.last=0;srCancel()});for(const t of ['готово','готово у меня','готово у меня уже почти все']){await said(pg,t);await pg.waitForTimeout(200)}await pg.waitForTimeout(1100);ok(await st(pg)==='-,-,-','длинная фраза засчитана командой');
  await said(pg,'дальше');await pg.waitForTimeout(800);ok(await ev(pg,()=>!!SR),'короткая команда без маркера не работает');ok(await ev(pg,()=>vcHandle('стоп').startsWith('подход сделан')),'«стоп» в подходе');await ev(pg,()=>{delete window.Capacitor})});

 await test('6.28: голос: распознавание падает сразу: пробует всё реже, говорит об этом и гасит 🎙',async pg=>{
  await mic(pg,{dead:1});await pg.waitForFunction(()=>/Голос сейчас не распозна/.test($('toast').textContent),null,{timeout:9000}).catch(()=>{});ok(/Голос сейчас не распозна/.test(await pg.innerText('#toast')),'молчит о том, что голос не работает');ok(await pg.locator('#wo .vcp.on').count()===0,'🎙 горит');
  const a=await ev(pg,()=>window.__st);await pg.waitForTimeout(4000);const b=await ev(pg,()=>window.__st);ok(b-a<=1,'за 4 с перезапусков: '+(b-a));await ev(pg,()=>{delete window.Capacitor})});

 await test('6.28: на экранах тренировки, подхода, отдыха и кардио всё нажимаемое не меньше 44×44 и не вылезает на 320 px',async pg=>{
  const bad=n=>ev(pg,n=>{const top=WIN.top(),box=top.id==='rest'?$('wo'):top,R=[];for(const e of box.querySelectorAll('button,input,[data-ex]')){const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility==='hidden')continue;if(r.width<43.9||r.height<43.9)R.push(n+': '+(e.id||e.className)+' '+e.textContent.trim().slice(0,12)+' '+Math.round(r.width)+'x'+Math.round(r.height))}
   const s=top.id==='sheet'?$('sheetIn'):box;if(s.scrollWidth>s.clientWidth)R.push(n+': шире экрана на '+(s.scrollWidth-s.clientWidth));return R},n);let L=[];
  for(const [w,h] of [[320,568],[390,844]]){await pg.setViewportSize({width:w,height:h});await ev(pg,()=>{S.active=null;S.settings.camIn=false;nxSet('curl','скамья на три');S.settings.rate=true;return startItems('Верх тела и руки',[{ex:'curl',sets:3,reps:12,w:12.5,rest:60},{ex:'bike',sets:1,reps:30,rest:0},{ex:'plank',sets:2,reps:40,rest:30}],null)});await pg.waitForTimeout(300);L.push(...await bad(w+' тренировка'));
   await ev(pg,()=>openSet(0,0,true));L.push(...await bad(w+' подход'));await ev(pg,()=>{closeSheet();ed={i:0,j:0,reps:5,w:12.5,rpe:0};doneSet()});await pg.waitForTimeout(200);L.push(...await bad(w+' отдых'));
   /* окно отдыха целиком в кадре: его кнопки не срезаны и не закрыты */const c=await ev(pg,()=>['rMinus','rPlus','rSkip','rMin'].filter(id=>{const r=$(id).getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!t||t.closest('button')!==$(id)}));ok(!c.length,w+': в отдыхе не нажать '+c);
   await ev(pg,()=>{stopRest();S.active.cur=1;renderWo()});L.push(...await bad(w+' строка кардио'));await ev(pg,()=>openBike(1));await pg.waitForTimeout(350);L.push(...await bad(w+' кардио'));await ev(pg,()=>{bkHide();S.active.cur=0;setRun(0,1)});L.push(...await bad(w+' идёт подход'));await ev(pg,()=>{srCancel();S.active=null;closeWorkout()})}
  ok(!L.length,L.join('; '))});
};
