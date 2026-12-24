/* 6.29: уведомления кардио после перезапуска, восстановление по записям одного дня, лесенка в плане на дату, кнопка камеры, два напоминания в один день */
export default async({test,ok,ev,ready})=>{
const J=JSON.stringify;
/* уведомления телефона переживают перезагрузку страницы, как в Android: список лежит в localStorage */
const phone=pg=>pg.addInitScript(()=>{const K='t-ntf',get=()=>JSON.parse(localStorage.getItem(K)||'[]'),put=L=>localStorage.setItem(K,JSON.stringify(L)),yes=async()=>({display:'granted'});
 window.NTF=get;window.Capacitor={Plugins:{LocalNotifications:{checkPermissions:yes,requestPermissions:yes,createChannel:async()=>{},getPending:async()=>({notifications:get()}),
  cancel:async o=>{const x=o.notifications.map(n=>n.id);put(get().filter(n=>!x.includes(n.id)))},schedule:async o=>{const x=o.notifications.map(n=>n.id);put(get().filter(n=>!x.includes(n.id)).concat(o.notifications))}}}}});
const hide=(pg,h)=>ev(pg,h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});document.dispatchEvent(new Event('visibilitychange'))},h);
const bkN=pg=>ev(pg,()=>NTF().filter(n=>n.id>=910&&n.id<950).length);

await test('6.29: кардио: Android выгрузил приложение в фоне — после возврата уведомления об этапах сняты, после конца тренировки их нет',async pg=>{
 await phone(pg);await pg.reload();await ready(pg);
 await ev(pg,()=>{window.T_NOASK=true;S.settings.bikeWarm=false;S.settings.bikeModes={bike:'int'};return startItems('Кардио',[{ex:'bike',sets:1,reps:35,rest:0}],null)});await pg.click('#bkGo');await pg.waitForTimeout(1700);
 await hide(pg,true);await pg.waitForTimeout(50);ok(await bkN(pg)>10,'в фоне уведомления не встали: '+await bkN(pg));await ev(pg,()=>saveFlush());
 await pg.reload();await ready(pg);await pg.waitForFunction(()=>bike.run);ok(await bkN(pg)===0,'после перезапуска остались: '+await bkN(pg));
 /* снова ушёл в фон: стоят, пока идёт кардио; закончил — сняты */await hide(pg,true);await pg.waitForTimeout(50);ok(await bkN(pg)>10,'после перезапуска в фоне уведомлений нет');await hide(pg,false);await pg.waitForTimeout(50);
 await ev(pg,()=>{window.T_NOASK=true;bike.start-=5*6e4;finishBike(false,true);if(S.active)finishWorkout()});await pg.waitForFunction(()=>!S.active);ok(await bkN(pg)===0,'тренировка закончена, а уведомления стоят')});

await test('6.29: восстановление: подходы, записанные по одному, утомляют мышцу так же, как подряд, и в приложении, и для ИИ',async pg=>{
 const {recoveryPct}=await import('../../../server/src/recov.js');
 const r=await ev(pg,()=>{const now=Date.now(),t=now-36e5,d=ds(new Date(t)),set=()=>({reps:10,w:20}),rec=n=>({ts:t,date:d,title:'Жим',log:1,dur:0,ex:[{id:'bench',kind:'reps',sets:[...Array(n)].map(set)}]}),go=H=>{S.hist=H;return{h:H,p:recAt(now)}};S.recOv={};
  return{now,MUS,ex:EX('bench'),one:go([rec(5)]),five:go([1,1,1,1,1].map(rec)),two:go([rec(3),rec(3)]),six:go([rec(6)]),
   /* разные дни не складываются: по два подхода вчера и сегодня мышцу по-прежнему не красят */far:go([{...rec(2),ts:t-864e5,date:ds(new Date(t-864e5))},rec(2)])}});
 ok(r.one.p.chest<50&&J(r.five.p)===J(r.one.p),`пять записей по подходу: грудь ${r.five.p.chest}%, одной записью ${r.one.p.chest}%`);ok(J(r.two.p)===J(r.six.p),`3+3: ${r.two.p.chest}%, 6: ${r.six.p.chest}%`);ok(r.far.p.chest>=80,'два дня по паре подходов: '+r.far.p.chest);
 for(const k of['one','five','two','far']){const s=recoveryPct({hist:r[k].h},{MUS:r.MUS,ex:()=>r.ex,at:()=>0,now:r.now});ok(J(s)===J(r[k].p),k+': ИИ видит '+J(s))}});

await test('6.29: план на дату с разными подходами: после тяжёлого или лёгкого подхода каждый меняется от своих повторов',async pg=>{
 const go=(L,rpe,reps)=>ev(pg,async([L,rpe,reps])=>{S.active=null;S.hist=[];S.settings.rate=true;S.settings.warm=S.settings.cool=false;S.dated=[{id:'p',date:today(),title:'Жим',mt:1,ex:[{id:'bench',kind:'reps',target:L[0][0],sets:L.map(([reps,w])=>({reps,w}))}]}];await dpStart('p');
  const e=S.active.ex[0];openSet(0,0,true);if(reps)ed.reps=reps;ed.rpe=rpe;doneSet();stopRest();const r={s:e.sets.slice(1).map(s=>s.reps+'x'+s.w).join(),t:e.adj?e.adj.t:''};coUndo(0);r.back=e.sets.slice(1).map(s=>s.reps+'x'+s.w).join();return r},[L,rpe,reps]);
 let r=await go([[12,20],[10,25],[4,30]],9);ok(r.s==='9x25,3x30'&&/Дальше 9 и 3 повт\./.test(r.t),'на пределе: '+J(r));ok(r.back==='10x25,4x30','«Как было»: '+r.back);
 r=await go([[10,20],[8,25],[5,30]],4);ok(r.s==='9x25,6x30'&&/Дальше 9 и 6 повт\./.test(r.t),'легко: '+J(r));
 r=await go([[12,20],[10,25],[4,30]],0,6);ok(r.s==='5x25,2x30','половина плана: '+J(r));
 /* одинаковые подходы считаются как раньше */r=await go([[12,20],[10,25],[10,25]],9);ok(r.s==='9x25,9x25'&&/Дальше по 9 повт\./.test(r.t),'ровный план: '+J(r))});

await test('6.29: «Сделать подход с камерой» включает её на этот подход и после «Без камеры», без доступа сначала его спрашивает',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;S.settings.warm=S.settings.cool=false;S.settings.camIn=null;return startItems('Зал',[{ex:'curl',sets:3,reps:10,w:10,rest:30}],null)});await ev(pg,()=>{window.T_NOASK=false});
 await pg.click('#woGo');await pg.click('#scN');await pg.waitForTimeout(500);ok(await ev(pg,()=>!!SR&&!SR.cam&&S.settings.camIn===false),'«Без камеры» не сработало');await ev(pg,()=>{srFinish(true);stopRest()});
 const cam=async()=>{await ev(pg,()=>openSet(0,1));await pg.click('#seCam');await pg.waitForTimeout(150)},st=()=>ev(pg,()=>SR&&{cam:SR.cam,t0:SR.t0,fr:!!$('srFr')});
 await cam();let s=await st();ok(s&&s.cam&&s.fr&&!s.t0,'подход пошёл без камеры: '+J(s));await ev(pg,()=>srCancel());ok(await ev(pg,()=>S.settings.camIn)===false,'общая настройка поменялась');
 await pg.click('#woGo');s=await st();ok(s&&!s.cam,'обычный старт включил камеру: '+J(s));await ev(pg,()=>srCancel());
 /* доступа нет: спрашиваем; отказали — подход сам не начинается */
 await ev(pg,()=>{window.__g='prompt';window.__a=0;const st=()=>({cam:window.__g,mic:'granted',ntf:'granted',bt:'granted'});window.PM_FAKE={check:async()=>st(),ask:async()=>{window.__a++;return st()},settings:async()=>{}};localStorage.setItem('podhod-camwhy','1');return pmCheck()});
 await cam();ok(await ev(pg,()=>__a)===1&&!(await st()),'без доступа подход начался: '+J(await st()));await ev(pg,()=>{const a=PM_FAKE.ask;PM_FAKE.ask=async()=>{window.__g='granted';return a()}});
 await cam();s=await st();ok(s&&s.cam&&s.fr,'доступ дали, а камеры нет: '+J(s))});

await test('6.29: в день с тренировкой на дату напоминание одно, про неё; остальные недели по расписанию',async pg=>{
 await phone(pg);await pg.reload();await ready(pg);
 const r=await ev(pg,async()=>{for(let d=0;d<7;d++)S.week[d]=null;const d=dow(dAgo(-1)),o=(d+2)%7;S.week[d]=S.cx[0].id;S.week[o]=S.cx[1].id;S.settings.remind={on:true,time:'18:00'};
  const ex=[{id:'pushup',kind:'reps',target:10,sets:[{reps:10,w:0}]}],L=()=>NTF().filter(n=>n.id>=100&&n.id<200).map(n=>({id:n.id,at:n.schedule.at?ds(new Date(n.schedule.at))+' '+new Date(n.schedule.at).toTimeString().slice(0,5):'',wd:n.schedule.on&&n.schedule.on.weekday,b:n.body}));
  S.dated=[{id:'x',date:dAgo(-1),title:'Другая',mt:1,ex}];await setupRemind(true);const a=L();S.dated=[];await setupRemind(true);return{a,b:L(),d,o,t:dAgo(-1),w:dAgo(-8),w7:dAgo(-50),n0:S.cx[0].name,n1:S.cx[1].name}});
 const day=x=>r.a.filter(n=>n.at.startsWith(x));ok(day(r.t).length===1&&/Другая/.test(day(r.t)[0].b)&&!r.a.some(n=>n.id===100+r.d),'завтра: '+J(r.a.slice(0,4)));
 for(const x of[r.w,r.w7])ok(day(x).length===1&&day(x)[0].at.endsWith('18:00')&&day(x)[0].b.includes(r.n0),x+': '+J(day(x)));
 const k=r.a.find(n=>n.id===100+r.o);ok(k&&k.wd===(r.o+1)%7+1&&k.b.includes(r.n1),'другой день недели: '+J(k));ok(new Set(r.a.map(n=>n.id)).size===r.a.length,'номера повторяются');
 /* план убрали: снова обычный повтор, разовые сняты */ok(r.b.length===2&&r.b.every(n=>n.id<107),'после удаления плана: '+J(r.b))});
};
