/* Тренировка: начало новой поверх прежней, сворачивание, пустая тренировка, длительность, отдых и «Назад» */
export default async({test,ok,ev,mark})=>{
 const H=36e5,M=6e4;
 /* отметить текущий подход: быстрым нажатием или через окно подхода */
 const setDone=async pg=>{await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await ev(pg,()=>{if($('rest').classList.contains('on'))stopRest()})};
 const go=(pg,items,title='Зал')=>ev(pg,([t,i])=>{S.settings.rate=false;S.settings.camSet=false;return startItems(t,i,null)},[title,items]);
 /* начать вторую тренировку и не ждать: впереди вопрос. Без списка: жим лёжа */
 const second=(pg,L)=>{ev(pg,L=>startItems('Вторая',L||[newItem('bench')],null),L).catch(()=>{})};
 const SQ=[{ex:'squat',sets:4,reps:10,w:20,rest:90},{ex:'curl',sets:3,reps:10,w:10,rest:60}];
 /* сдвинуть начатую тренировку в прошлое: будто часы ушли вперёд на ms */
 const shift=(pg,ms)=>ev(pg,ms=>{const a=S.active;['start','last','t1'].forEach(k=>{if(a[k])a[k]-=ms})},ms);
 const allDone=pg=>ev(pg,()=>{S.active.ex.forEach((e,i)=>e.sets.forEach((s,j)=>{if(!s.done){ed={i,j,reps:s.reps,w:s.w,rpe:0};doneSet();stopRest()}}))});

 await test('6.27: новая тренировка поверх вчерашней: сделанное уходит в историю вчерашним числом, вопрос об этом говорит',async pg=>{
  await go(pg,SQ,'Вчерашняя');await setDone(pg);await shift(pg,40*M);await setDone(pg);await ev(pg,()=>{S.active.idle=0});await shift(pg,24*H);
  const w=await ev(pg,()=>{S.active.date=dAgo(1);save();closeWorkout();return{n:S.hist.length,last:S.active.last}});
  await ev(pg,()=>show('cx'));await pg.locator('#v-cx [data-act=start]').first().click();await pg.waitForSelector('#askY');
  const t=await pg.innerText('#sheetIn');ok(/Вчерашняя/.test(t)&&/2 из 7/.test(t)&&/сохранится в истории/.test(t),'вопрос не говорит, что будет с прежней: '+t);
  await pg.click('#askY');await pg.waitForTimeout(400);
  const r=await ev(pg,()=>{const h=S.hist.find(x=>x.title==='Вчерашняя');return{n:S.hist.length,act:S.active&&S.active.title,h:h&&{date:h.date,y:dAgo(1),dur:h.dur,ts:h.ts,sets:h.ex.map(e=>e.sets.length),part:h.part,kcal:h.kcal}}});
  ok(r.h&&r.n===w.n+1,'прежняя тренировка не попала в историю: '+JSON.stringify(r));ok(r.h.date===r.h.y&&r.h.ts===w.last,'не то число: '+JSON.stringify(r));ok(r.h.sets.join()==='2'&&r.h.part===1&&r.h.kcal>0,'записаны не те подходы: '+JSON.stringify(r));
  ok(r.h.dur>=39*60&&r.h.dur<=42*60,'длительность не до последней отметки: '+r.h.dur);ok(r.act&&r.act!=='Вчерашняя','новая не началась: '+r.act)});

 await test('6.27: новая тренировка поверх прежней: «Продолжить старую» ничего не меняет, без отметок записи в истории нет',async pg=>{
  await go(pg,SQ,'Первая');await setDone(pg);const n=await ev(pg,()=>{closeWorkout();return S.hist.length});
  second(pg,);await pg.waitForSelector('#askN');await pg.click('#askN');await pg.waitForTimeout(200);
  ok(await ev(pg,n=>S.active.title==='Первая'&&S.active.ex[0].sets[0].done&&S.hist.length===n,n)&&await pg.isVisible('#wo'),'отказ изменил прежнюю тренировку');
  await ev(pg,()=>{S.active=null;closeWorkout()});await go(pg,SQ,'Пустая');await ev(pg,()=>closeWorkout());
  second(pg,);await pg.waitForSelector('#askY');ok(/без записи/.test(await pg.innerText('#sheetIn')),'вопрос не говорит, что записи не будет');await pg.click('#askY');await pg.waitForTimeout(200);
  ok(await ev(pg,n=>S.active.title==='Вторая'&&S.hist.length===n,n),'тренировка без отметок попала в историю')});

 await test('6.27: новая тренировка поверх прежней: облегчение по готовности и отдых прежней не путаются',async pg=>{
  await go(pg,SQ,'Первая');await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>$('rest').classList.contains('on')),'отдых не начался');
  await ev(pg,()=>{closeWorkout();S.active.date=dAgo(1);S.hist=S.hist.filter(h=>h.date!==today());S.settings.readyLight=true;window.q3Ready=()=>({v:30})});
  second(pg,[{ex:'squat',sets:4,reps:10,w:20,rest:90}]);await pg.waitForSelector('#askY');await pg.click('#askY');await pg.waitForSelector('#lgY',{timeout:4000}).catch(()=>{});ok(await pg.isVisible('#lgY'),'про готовность не спросили: обёртка видит прежнюю тренировку');
  await pg.click('#lgY');await pg.waitForTimeout(300);const r=await ev(pg,()=>({t:S.active.title,l:S.active.light,w:S.active.ex[0].sets[0].w,rest:$('rest').classList.contains('on'),ar:!!S.active.rest}));ok(r.t==='Вторая'&&r.l===30&&r.w<20,'облегчение не применилось: '+JSON.stringify(r));ok(!r.rest&&!r.ar,'отдых прежней тренировки остался')});

 await test('6.27: новая тренировка поверх кардио с идущим таймером: минуты записаны, таймер остановлен',async pg=>{
  await go(pg,[{ex:'bike',sets:1,reps:30,rest:0}],'Кардио');await pg.click('#bkGo');await ev(pg,()=>{bike.start-=20*60000;bike.t0-=20*60000});await pg.click('#bkClose');
  await ev(pg,()=>closeWorkout());second(pg,);await pg.waitForSelector('#askY');await pg.click('#askY');await pg.waitForTimeout(300);
  const r=await ev(pg,()=>{const h=S.hist[S.hist.length-1];return{t:h.title,d:h.dur,run:bike.run,p:bike.paused,a:S.active.title}});ok(r.t==='Кардио'&&r.d>=1199&&r.d<=1205&&!r.run&&!r.p&&r.a==='Вторая','минуты кардио потеряны: '+JSON.stringify(r))});

 await test('6.27: быстрое «Кардио»: ✕ на тренировке при идущем таймере и на паузе только сворачивает её',async pg=>{
  await ev(pg,()=>{S.profile.equip=['bike'];show('home')});await pg.click('#qsBike');await pg.waitForSelector('#bk.on');await pg.waitForTimeout(100);await pg.click('#bkGo');await pg.waitForTimeout(350);await pg.click('#bkClose');await pg.click('#woClose');
  ok(await ev(pg,()=>!!S.active&&S.active.quick&&bike.run)&&!(await pg.isVisible('#wo')),'при идущем таймере тренировка удалена');
  await pg.locator('[data-act=resume]:visible').first().click();await pg.click('#woBkOpen');await pg.click('#bkGo');await pg.click('#bkClose');await pg.click('#woClose');ok(await ev(pg,()=>!!S.active&&bike.paused>0),'на паузе тренировка удалена');
  /* таймер не запускали: пустое кардио по-прежнему не остаётся висеть */
  await ev(pg,()=>{bike.paused=0;S.active=null;show('home')});await pg.click('#qsBike');await pg.waitForSelector('#bk.on');await pg.waitForTimeout(100);await ev(pg,()=>bkHide());await pg.click('#woClose');ok(await ev(pg,()=>!S.active),'пустое кардио осталось висеть')});

 await test('6.27: запись без упражнений: «Повторить» не предлагается, пустой список не начинает тренировку',async pg=>{
  await ev(pg,()=>{S.hist.push({date:today(),ts:Date.now()-1000,title:'Обычная',dur:1800,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]},{date:today(),ts:Date.now(),title:'Йога от ИИ',dur:1800,ex:[]});save();window.ME_FROM=view;meGrp='hist';show('me')});
  const c=await ev(pg,()=>[...document.querySelectorAll('#doneBox [data-rep]')].map(b=>S.hist[+b.dataset.rep].title));ok(c.length>0&&!c.includes('Йога от ИИ'),'«Повторить» у записи без упражнений: '+c);ok(/Йога от ИИ/.test(await pg.innerText('#doneBox')),'запись пропала из истории');
  for(const L of [[],null])await ev(pg,L=>startItems('Йога',L,null).catch(()=>{}),L);ok(await ev(pg,()=>!S.active)&&/нет упражнений/.test(await pg.innerText('.toast')),'пустой список начал тренировку');
  /* идущая тренировка при этом не закрывается и вопросов нет */
  await go(pg,SQ,'Первая');await ev(pg,()=>startItems('Йога',[],null));ok(await ev(pg,()=>S.active&&S.active.title==='Первая')&&!(await pg.isVisible('#askY')),'пустой список задел идущую тренировку')});

 await test('6.27: пустая или битая идущая тренировка открывается, её можно дополнить или закрыть',async pg=>{
  for(const bad of [{title:'Пустая',ex:[]},{title:'Битая',ex:[null,{id:'squat'},{id:'curl',kind:'reps',sets:[]}],cur:2},{title:'Без списка'}]){
   await ev(pg,b=>{S.active=Object.assign({date:today(),start:Date.now()},b);show('home')},bad);await pg.locator('[data-act=resume]:visible').first().click();ok(await pg.isVisible('#woNone')&&await pg.isVisible('#woAddEx'),bad.title+': экран не нарисован');
   await pg.click('#woFinish');await pg.waitForTimeout(150);ok(await ev(pg,()=>!S.active)&&!(await pg.isVisible('#wo')),bad.title+': не закрылась')}
  await ev(pg,()=>{S.active={date:today(),start:Date.now(),title:'Смешанная',ex:[null,{id:'squat',kind:'reps',rest:60,target:10,sets:[{reps:10,w:20,done:true},{reps:10,w:20,done:false}]}]};show('home')});await pg.locator('[data-act=resume]:visible').first().click();
  ok(await pg.isVisible('#woGo')&&await ev(pg,()=>S.active.ex.length===1&&S.active.ex[0].sets[0].done),'целое упражнение потеряно вместе с битым')});

 await test('6.27: длительность: 55 минут без отметок и все подходы в конце записаны как 55 минут, часы назад не прыгают',async pg=>{
  await go(pg,SQ);await shift(pg,55*M);await ev(pg,()=>renderWo());const a=await pg.innerText('#woClock');ok(/^55:/.test(a),'часы до первой отметки: '+a);
  await allDone(pg);const b=await pg.innerText('#woClock');ok(/^55:/.test(b),'часы после отметок: '+b);await ev(pg,()=>{window.T_NOASK=false});await pg.click('#woFinish');await pg.waitForTimeout(900);
  ok(!(await pg.isVisible('#fdOk')),'лишний вопрос о длительности');const d=await ev(pg,()=>S.hist[S.hist.length-1].dur);ok(d>=55*60&&d<=55*60+10,'записано '+d+' с');ok(await pg.locator('#wfNo').count()===0,'тренировка считается обрывком')});

 await test('6.27: длительность: забытый телефон не считается ни до первой отметки, ни после последней',async pg=>{
  await go(pg,SQ);await setDone(pg);await shift(pg,30*M);await ev(pg,()=>{const a=S.active;a.last+=30*60000});await setDone(pg);await shift(pg,5*H);
  await ev(pg,()=>finishWorkout());await pg.waitForTimeout(700);const d=await ev(pg,()=>S.hist[S.hist.length-1].dur);ok(d>=29*60&&d<=31*60,'часы после последней отметки попали в длительность: '+d);
  await ev(pg,()=>{closeSheet();window.T_NOASK=true});await go(pg,SQ);await shift(pg,6*H);await allDone(pg);await ev(pg,()=>finishWorkout());await pg.waitForTimeout(700);const e=await ev(pg,()=>S.hist[S.hist.length-1].dur);ok(e>=10*60&&e<=60*60,'шесть часов до первой отметки: '+e)});

 await test('6.27: длительность: если по отметкам не понять, спрашивает; закрыл вопрос, тренировка продолжается',async pg=>{
  await go(pg,SQ);await setDone(pg);await shift(pg,50*M);await allDone(pg);const n=await ev(pg,()=>{window.T_NOASK=false;return S.hist.length});
  await pg.click('#woFinish');await pg.waitForSelector('#fdOk');const t=await pg.innerText('#sheetIn');ok(/прошло 50 мин, из них 50 мин без отметок/.test(t),'непонятный вопрос: '+t);const v=+(await pg.inputValue('#fdMin'));ok(v>=10&&v<=50,'подставлено '+v);
  await pg.click('#sheetIn [data-close]');await pg.waitForTimeout(150);ok(await ev(pg,n=>!!S.active&&S.hist.length===n,n),'отказ закончил тренировку');
  await pg.click('#woFinish');await pg.waitForSelector('#fdOk');await pg.fill('#fdMin','0');await pg.click('#fdOk');ok(await ev(pg,()=>!!S.active),'приняты 0 минут');await pg.click('#fdAll');await pg.click('#fdOk');await pg.waitForTimeout(700);
  const d=await ev(pg,()=>S.active?0:S.hist[S.hist.length-1].dur);ok(d===50*60,'записано '+d)});

 await test('6.27: таймер подхода на время пишет секунды в тот подход, с которого запущен',async pg=>{
  await go(pg,[{ex:'plank',sets:2,reps:45,w:0,rest:30},{ex:'bench',sets:3,reps:10,w:40,rest:60}]);
  await ev(pg,()=>openSet(0,0,true));await pg.click('#seTimer');await ev(pg,()=>{rest.t0-=38000;openSet(1,1,true);closeSheet()});await pg.click('#rSkip');await pg.waitForTimeout(200);
  const r=await ev(pg,()=>S.active.ex.map(e=>e.sets.map(s=>[s.reps,s.done])));ok(r[0][0][1]&&r[0][0][0]>=38&&r[0][0][0]<=41,'планка не записана: '+JSON.stringify(r));ok(!r[1][1][1]&&r[1][1][0]===10,'секунды попали в чужой подход: '+JSON.stringify(r))});

 await test('6.27: «Назад» во время отдыха закрывает верхнее окно, сворачивает тренировку и отдых не отменяет',async pg=>{
  await go(pg,SQ);await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await pg.waitForTimeout(200);const live=()=>ev(pg,()=>!!(S.active&&S.active.rest)&&rest.end>Date.now()&&$('rest').classList.contains('on'));ok(await live(),'отдых не начался');
  await pg.click('#wo .woinf h2');await pg.waitForSelector('#exd.on');await ev(pg,()=>backKey());ok(!(await pg.isVisible('#exd'))&&await pg.isVisible('#wo')&&await live(),'«Назад» закрыл не карточку упражнения');
  await ev(pg,()=>backKey());ok(!(await pg.isVisible('#wo'))&&await live(),'второй «Назад» не свернул тренировку или отменил отдых');
  await ev(pg,()=>show('cx'));await ev(pg,()=>backKey());ok(await ev(pg,()=>view==='home')&&await live(),'«Назад» на вкладке ушёл на отдых: '+await ev(pg,()=>view));
  await ev(pg,()=>openWorkout());await pg.waitForTimeout(200);ok(await pg.isVisible('#rest .rbox'),'отдых не вернулся');await pg.click('#woClose');await ev(pg,()=>{show('cx');backKey()});ok(await ev(pg,()=>view==='home')&&await live(),'после ✕ «Назад» отменил отдых')});
};
