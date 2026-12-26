/* 6.28: личные разделы, корзина и «Вернуть», напоминания с другого телефона, журнал отладки, копии */
export default async({test,ok,ev,SRVR,idle,BASE,ROOT,fs,path})=>{
const J=JSON.stringify;
/* уведомления телефона: что стоит, сколько раз просили доступ */
const NT=(pg,perm='granted')=>pg.addInitScript(p=>{window.__n={pend:[{id:300},{id:302},{id:400}],ask:0,perm:p,sched:0};const N=window.__n;
 window.Capacitor={isNativePlatform:()=>false,getPlatform:()=>'web',Plugins:{LocalNotifications:{checkPermissions:async()=>({display:N.perm}),requestPermissions:async()=>{N.ask++;return{display:N.perm}},getPending:async()=>({notifications:N.pend.slice()}),
  cancel:async o=>{const ids=o.notifications.map(x=>x.id);N.pend=N.pend.filter(x=>!ids.includes(x.id))},schedule:async o=>{N.sched++;N.pend.push(...o.notifications.map(x=>({id:x.id})))},addListener:async()=>({remove(){}})}}}},perm);

await test('6.28: после удаления тренировки, комплекса, замера, еды, заметки и настроения есть «Вернуть»',async pg=>{
 await ev(pg,()=>{/* поздравление с достижением занимает то же место, что «Возвращено» */window.checkAch=()=>{};const h=n=>({id:'w'+n,ts:Date.now()-n*864e5,date:dAgo(n),title:'Тренировка '+n,dur:1800,ex:[{id:'squat',target:10,sets:[{reps:10,w:20}]}]});S.hist=[h(3),h(2),h(1)];S.meas=[{date:dAgo(5),weight:90},{date:dAgo(2),weight:89}];
  S.notes={bench:'скамья на делении 3'};foodDay(today()).items=[{id:'f1',n:'Плов',kcal:500,p:20,t:'13:00'},{id:'f2',n:'Чай',kcal:5,p:0,t:'14:00'}];S.life={mood:[{id:'q1',ts:1,d:today(),t:'10:00',m:'happy',note:'день рождения'}],intim:[],cycle:{periods:[],days:{}}};S.trash=[];save();saveFlush()});
 const back=async(w,yes)=>{if(yes)await pg.click('#askY');await pg.waitForSelector('#toast.on #tsAct');ok(/Вернуть/.test(await pg.innerText('#toast')),w+': нет кнопки');await pg.click('#tsAct');ok(await pg.innerText('#toast')==='Возвращено',w+': нет ответа')};
 await ev(pg,()=>editHist(1));await pg.click('#heDel');await back('тренировка',1);
 ok(J(await ev(pg,()=>S.hist.map(h=>h.id)))===J(['w3','w2','w1']),'тренировка не вернулась');ok(await ev(pg,()=>S.hist[1].mt>0&&!S.tomb['h:w2']&&!S.trash.length),'возврат не победит удаление на другом телефоне');
 const cx=await ev(pg,()=>{const c=S.cx[1];editCx(c.id);return{id:c.id,ids:S.cx.map(x=>x.id),w:JSON.stringify(S.week)}});await pg.click('#cxeDel');await pg.click('#askY');ok(await ev(pg,id=>!S.cx.some(c=>c.id===id),cx.id),'комплекс не удалился');await back('комплекс');
 ok(J(await ev(pg,()=>[S.cx.map(x=>x.id),JSON.stringify(S.week)]))===J([cx.ids,cx.w]),'комплекс вернулся не на своё место или без расписания');
 await ev(pg,()=>addMeas(dAgo(5)));await pg.click('#mDel');await back('замер',1);ok(await ev(pg,()=>S.meas.length===2&&S.meas[0].weight===90),'замер не вернулся');
 await pg.click('nav [data-v=eat]');await pg.click('#food [data-fi="0"]');await pg.click('#feDel');await back('еда',1);ok(await ev(pg,()=>foodDay(today()).items.map(i=>i.n).join())==='Плов,Чай'&&(await pg.innerText('#food')).includes('Плов'),'еда не вернулась');
 await ev(pg,()=>openEx('bench'));await pg.fill('#exNote','');await pg.locator('#exNote').blur();ok(await ev(pg,()=>!('bench' in S.notes)),'пустая заметка осталась записью');await back('заметка');ok(await ev(pg,()=>S.notes.bench)==='скамья на делении 3'&&await pg.inputValue('#exNote')==='скамья на делении 3','заметка не вернулась');await pg.click('#exBack');
 await ev(pg,()=>openLife('mood'));await pg.click('#life [data-mdel=q1]');await back('настроение');ok(await ev(pg,()=>S.life.mood[0].note)==='день рождения'&&await pg.isVisible('#life [data-mdel=q1]'),'отметка не вернулась');
 /* не нажали: запись ждёт в корзине, а невидимая кнопка не ловит нажатия */
 await pg.click('#life [data-mdel=q1]');await ev(pg,()=>{clearTimeout(toast.t);toastAct('Проверка','Вернуть',()=>{window.__bad=1},150)});await pg.waitForTimeout(400);
 ok(await ev(pg,()=>getComputedStyle($('tsAct')).pointerEvents==='none'&&!$('toast').classList.contains('on')),'скрытая кнопка нажимается');ok(await ev(pg,()=>S.trash.some(q=>q.id==='lm:q1')),'нет в корзине')});

await test('6.28: покупки и подсказка на следующий раз: «Вернуть» после удаления',async pg=>{
 await ev(pg,()=>{fxShopAdd('Молоко');fxShopAdd('Хлеб').done=1;save();show('eat')});await pg.click('#fdShop');const id=await ev(pg,()=>S.food.shop.find(x=>x.n==='Молоко').id);
 await pg.click(`#shL [data-shx="${id}"]`);ok(await pg.locator('#shL [data-shx]').count()===1,'не удалилось');await pg.click('#tsAct');ok(await pg.locator('#shL [data-shx]').count()===2,'покупка не вернулась');
 await pg.click('#shClr');ok(await pg.locator('#shL [data-shx]').count()===1,'купленное не убралось');await pg.click('#tsAct');ok(await ev(pg,()=>fxShopLive().length===2&&fxShopL().every(x=>!x.del)),'купленное не вернулось');await ev(pg,()=>closeSheet());
 await ev(pg,async()=>{S.notes['next:squat']='стул пониже';save();await startCx('c1')});await pg.click('#wo [data-nxdel=squat]');ok(!(await pg.locator('#woNext').count()),'подсказка осталась');await pg.click('#tsAct');ok((await pg.innerText('#woNext')).includes('стул пониже'),'подсказка не вернулась')});

await test('6.28: фото прогресса удаляется только после вопроса',async pg=>{
 await ev(pg,async()=>{const im='data:image/gif;base64,R0lGODlhAQABAAAAACw=';await phTx('readwrite',s=>s.put({id:'p1',date:today(),pose:'front',ts:1,data:im,small:im}));await phLoad();show('me');meOpen('all');renderPhotos()});
 await pg.click('#photoBox [data-ph=p1]');await pg.click('#phDel');ok(await pg.isVisible('#askY'),'не спросило');await pg.click('#askN');ok(await pg.isVisible('#phDel')&&await ev(pg,()=>PH.list.length===1),'отказ не вернул к фото');
 await pg.click('#phDel');await pg.click('#askY');await pg.waitForFunction(()=>!PH.list.length)});

await test('6.28: корзину можно очистить, и записи не возвращаются из облака; удалённой близости в корзине нет',async pg=>{
 await ev(pg,()=>{S.settings.mods={mood:true,intim:true};S.life={mood:[],intim:[{id:'i1',d:today(),t:'22:15',type:'sex',feel:5,n:1,pn:1,note:'личное'}],cycle:{periods:[],days:{}}};S.hist=[{id:'h1',ts:1,date:dAgo(1),title:'Старая',dur:600,ex:[]}];S.trash=[];save();saveFlush();S.hist=[];save();saveFlush();openLife('intim')});
 await pg.click('#life [data-inid=i1]');await pg.click('#inDel');ok(await ev(pg,()=>!S.life.intim.length&&!JSON.stringify(S.trash).includes('личное')&&!JSON.stringify(forServer()).includes('личное')),'запись осталась в корзине');
 await pg.click('#tsAct');ok(await ev(pg,()=>S.life.intim[0].note)==='личное'&&await pg.isVisible('#life [data-inid=i1]'),'сразу вернуть нельзя');await ev(pg,()=>closeFull('life'));
 const srv=await ev(pg,()=>{const o=forServer();o.trash.push({id:'li:old',at:Date.now(),v:{id:'old',d:today(),note:'личное'}});return o});
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#trashBtn');ok(await pg.locator('#sheetIn [data-trr]').count()===1,'в корзине не одна запись');
 await pg.click('#trClr');await pg.click('#askN');ok(await pg.isVisible('#trClr'),'отказ закрыл корзину');await pg.click('#trClr');await pg.click('#askY');ok((await pg.innerText('#sheetIn')).includes('Пусто')&&!(await pg.locator('#trClr').count()),'корзина не очистилась');
 const r=await ev(pg,s=>{const a=mergeAll(s,forServer(),0,[]),b=mergeAll(forServer(),s,0,[]);fixSettings(a);fixSettings(b);const only=JSON.parse(JSON.stringify(s));fixSettings(only);return[a.trash.length,b.trash.length,a.trashCl>0&&b.trashCl===a.trashCl,only.trash.map(q=>q.id).join()]},srv);
 ok(J(r)===J([0,0,true,'h:h1']),'после слияния: '+J(r))});

await test('6.28: напоминания, выключенные на другом телефоне или через ИИ, снимаются без перезапуска; доступ сам не спрашивается',async pg=>{
 await NT(pg);await pg.reload();await pg.waitForTimeout(400);
 await ev(pg,()=>{const R=remState();R.water.on=true;R.weigh.on=true;S.settings.remind.on=false;save();saveFlush()});
 const off=await ev(pg,async()=>{const o=forServer();o.settings.rem.water.on=false;o.settings.rem.weigh.on=false;adopt(o,Date.now(),false);await new Promise(r=>setTimeout(r,700));return __n.pend.map(x=>x.id)});ok(!off.length,'остались уведомления: '+off);
 const on=await ev(pg,async()=>{const o=forServer();o.settings.rem.water.on=true;adopt(o,Date.now()+1,false);await new Promise(r=>setTimeout(r,700));return[__n.pend.length,__n.ask]});ok(on[0]>0&&on[1]===0,'включённое удалённо не встало: '+on);
 /* выключили, пока приложение было закрыто старой версией: при запуске старые уведомления снимаются */
 await ev(pg,()=>{remState().water.on=false;save();saveFlush()});await pg.reload();await pg.waitForTimeout(3300);ok(!(await ev(pg,()=>__n.pend.length)),'при запуске старые уведомления не сняты')});

await test('6.28: уведомления запрещены: у напоминаний виден замок, запрос только по нажатию, после разрешения план ставится сам',async pg=>{
 await NT(pg,'denied');await pg.addInitScript(()=>{window.PM_FAKE={st:{cam:'granted',mic:'granted',ntf:'denied',bt:'granted'},check:async()=>window.PM_FAKE.st,ask:async()=>{window.PM_FAKE.st={...window.PM_FAKE.st,ntf:'granted'};window.__n.perm='granted';return window.PM_FAKE.st},settings:async()=>{}}});
 await pg.reload();await pg.waitForTimeout(400);await ev(pg,()=>{const R=remState();R.food.on=true;R.water.on=true;save();return pmCheck()});await pg.waitForTimeout(3400);
 ok(await ev(pg,()=>__n.ask)===0,'системный запрос всплыл сам');await ev(pg,()=>{window.STG_ALL=true;openSettings();document.querySelectorAll('#stg details').forEach(d=>d.open=true)});
 ok(await pg.isVisible('#remNo'),'нет замка у напоминаний');await pg.click('#remNo');await pg.waitForFunction(()=>__n.pend.some(x=>x.id===300)&&__n.sched>0,null,{timeout:4000});ok(!(await pg.locator('#remNo').count()),'замок остался')});

await test('6.28: цикл: пропущенная отметка не портит прогноз, полугодовая пауза не «задержка»',async pg=>{
 const set=L=>ev(pg,L=>{S.profile.sex='f';S.settings.mods={mood:true,cycle:true,partner:false};S.life={mood:[],intim:[],cycle:{periods:L.map(n=>({s:dAgo(n),e:dAgo(n-4)})),days:{}}};save();const I=cyInfo();return{len:I.len,reg:I.reg,late:I.late,old:I.old,tips:cyTips(I,false).join(' | '),rep:cycReport()}},L);
 let r=await set([122,94,66,10]);ok(r.len===28&&r.reg===null,'пропуск попал в среднее: '+J(r));ok(/56 дн\. Похоже, одни месячные не отмечены/.test(r.tips)&&!/нерегулярн/.test(r.tips),'подсказка: '+r.tips);ok(/в среднем 28 дн\./.test(r.rep)&&/не отмечены: 1 \(56 дн\.\)/.test(r.rep),'отчёт: '+r.rep);
 r=await set([200,150,98,48]);ok(r.len===51,'настоящий длинный цикл отброшен: '+J(r));r=await set([66,10]);ok(r.len===28,'один промежуток: '+r.len);
 r=await set([231,203,175]);ok(r.late===147&&r.old,'late '+r.late);await ev(pg,()=>{show('hl');openLife('cycle')});ok(/Нет отметок/.test(await pg.innerText('#cyBig')),'крупно: '+await pg.innerText('#cyBig'));
 ok(!/адержка|тест/.test(await pg.innerText('#life'))&&/прогноз вернётся/.test(await pg.innerText('#life')),'на экране цикла осталась задержка');ok(!/адержка/.test(await pg.innerText('#healthBox [data-life=cycle]')),'на плитке осталась задержка');ok(!/адержка/.test(r.rep),'в отчёте задержка')});

await test('6.28: месячные дольше обычного: «Закончились сегодня» остаётся; прошлым без конца конец не придумывается',async pg=>{
 await ev(pg,()=>{S.profile.sex='f';S.settings.mods={cycle:true,partner:false};S.life={mood:[],intim:[],cycle:{periods:[{s:dAgo(6),e:null}],days:{}}};save();openLife('cycle')});
 ok(/Закончились/.test(await pg.innerText('#cyNow')),'кнопка: '+await pg.innerText('#cyNow'));await pg.click('#cyNow');ok(await ev(pg,()=>S.life.cycle.periods.length===1&&S.life.cycle.periods[0].e===today()&&cyInfo().dur===7),'конец не записан');
 await pg.click('#cyPast');await pg.fill('#cpS',await ev(pg,()=>dAgo(40)));await pg.click('#cpOk');ok(await ev(pg,()=>S.life.cycle.periods.find(p=>p.s===dAgo(40)).e===null),'конец придуман');await pg.click('#sheetIn [data-close]');
 const r=await ev(pg,()=>{const c=S.settings.cyc=cycSet();c.birth=dAgo(5);c.mode='post';const a=cycReport();c.mode='';return[/Роды:/.test(a),/Роды:/.test(cycReport())]});ok(r[0]&&!r[1],'роды в отчёте: '+r)});

await test('6.28: окно дня цикла: «Отмена» ничего не меняет, «Начались в этот день» сохраняет боль и симптомы',async pg=>{
 const d=await ev(pg,()=>{S.profile.sex='f';S.settings.mods={cycle:true,partner:false};S.life={mood:[],intim:[],cycle:{periods:[],days:{[today()]:{pain:1,flow:0,sym:['head']}}}};save();openLife('cycle');cyDaySheet(today());return[today(),dAgo(20)]});
 await pg.click('#sheetIn [data-cys=head]');await pg.click('#sheetIn [data-cyp="3"]');await pg.click('#sheetIn [data-close]');ok(J(await ev(pg,d=>S.life.cycle.days[d],d[0]))===J({pain:1,flow:0,sym:['head']}),'отмена не отменила');
 await ev(pg,d=>cyDaySheet(d),d[1]);await pg.click('#sheetIn [data-cyp="3"]');await pg.click('#sheetIn [data-cyf="3"]');await pg.click('#sheetIn [data-cys=cramp]');await pg.click('#cyS');
 let r=await ev(pg,d=>[S.life.cycle.periods.length,S.life.cycle.days[d]],d[1]);ok(r[0]===1&&r[1]&&r[1].pain===3&&r[1].flow===3&&r[1].sym[0]==='cramp','начало: '+J(r));
 const e=await ev(pg,()=>{cyDaySheet(dAgo(17));return dAgo(17)});await pg.click('#sheetIn [data-cyp="1"]');await pg.click('#cyE');r=await ev(pg,e=>[S.life.cycle.periods[0].e===e,(S.life.cycle.days[e]||{}).pain],e);ok(J(r)===J([true,1]),'конец: '+J(r))});

await test('6.28: беременность и после родов: на плитках неделя вместо задержки, режим предлагает смениться',async pg=>{
 await ev(pg,()=>{S.profile.sex='f';S.settings.mods={cycle:true,partner:false};S.life={mood:[],intim:[],cycle:{periods:[{s:dAgo(140),e:dAgo(136)}],days:{}}};Object.assign(cycSet(),{mode:'preg',due:dAgo(-140)});save();show('hl')});
 let t=await pg.innerText('#healthBox [data-life=cycle]');ok(/20 нед\./.test(t)&&/беременность/.test(t),'плитка: '+t);await pg.click('nav [data-v=sum]');t=await pg.innerText('#sumPage [data-life=cycle]');ok(/20 нед\./.test(t)&&!/адержк/.test(t),'сводка: '+t);
 await ev(pg,()=>openLife('cycle'));t=await pg.innerText('#life');ok(!/тест|адержк|Давно нет/.test(t),'на экране цикла осталась задержка');ok(!(await pg.locator('#cymEnd').count()),'срок ещё не подошёл');
 await ev(pg,()=>{cycSet().due=dAgo(3);save();renderLife()});await pg.click('#cymEnd');ok(await pg.isVisible('#cymBirth'),'не открылось «После родов»');await pg.fill('#cymBirth',await ev(pg,()=>dAgo(3)));await pg.click('#cymOk');ok(await ev(pg,()=>cycMode().k)==='post','режим не сменился');
 await ev(pg,()=>{cycSet().birth=dAgo(60);save();renderLife()});ok(!(await pg.locator('#cymEnd').count()),'месячных ещё не было');await pg.click('#cyNow');await pg.click('#cymEnd');ok(await ev(pg,()=>cycMode()===null)&&/День 1/.test(await pg.innerText('#cyBig')),'обычный режим не вернулся')});

await test('6.28: запись близости без длительности и счёта (от ИИ) показывается без undefined',async pg=>{
 await ev(pg,()=>{S.settings.mods={intim:true};S.life={mood:[],cycle:{periods:[],days:{}},intim:[{id:'a1',d:dAgo(1),t:'22:00',type:'sex'}]};save();openLife('intim')});ok(!/undefined/.test(await pg.innerText('#life')),'в списке undefined');
 await pg.click('#life [data-inid=a1]');ok(!/undefined/.test(await pg.innerHTML('#sheetIn')),'в окне undefined');await pg.click('#inOk');ok(await ev(pg,()=>S.life.intim[0].dur===undefined),'длительность придумана: '+await ev(pg,()=>S.life.intim[0].dur));
 await pg.click('#life [data-inid=a1]');await pg.fill('#inDur','20');await pg.click('#inOk');ok(/20 мин/.test(await pg.innerText('#life')),'длительность не показана')});

await test('6.28: журнал отладки не хранит еду, вес, настроение, цикл и разговоры, а при выключении стирается и в облаке',async pg=>{
 const r=await ev(pg,()=>{S.settings.debug=true;S.settings.vcWake=true;localStorage.removeItem('podhod-evs');['😊 Отмечено: Хорошо','Отмечено: начались','Записано: Манты','⚖ 97,8 кг (−0,4)','💧 +250 мл · всего 1,2 л','Добавлено в «Моё»','Рядом уже есть отметка начала'].forEach(t=>toast(t));toast('Не получилось войти: код 12');
  vcHeard('мама звонила вчера','');vcHeard('ну вот тренер запиши жим','');vcHeard('тренер готово','подход сделан');scaleSave({kg:97.8,imp:500,stable:true});S.health={on:true,diag:{types:{weight:{n:1,tail:[['x',97.8]]},steps:{n:3,tail:[1]}},agg:{weight:[['d',97.8]]}}};return JSON.stringify(dbgJournal())});
 ok(!/Хорошо|😊|начались|Манты|97[.,]8|250|Моё|отметка начала|мама/.test(r),'личное в журнале: '+(r.match(/.{30}(Хорошо|😊|начались|Манты|97[.,]8|250|Моё|отметка начала|мама).{10}/)||[])[0]);
 ok(/Не получилось войти: код 12/.test(r)&&/тренер запиши жим/.test(r)&&/команда «подход сделан»/.test(r)&&/"steps":\{"n":3,"tail"/.test(r),'пропало полезное');
 const old=await ev(pg,()=>{S.dbgLog={ts:Date.now()-1e4,data:{a:1}};save();window.STG_ALL=true;openSettings();document.querySelectorAll('#stg details').forEach(d=>d.open=true);return forServer()});await pg.click('#dbgCard [data-dbg=tg]');
 const q=await ev(pg,o=>[S.settings.debug,!!(S.dbgLog&&S.dbgLog.data),localStorage.getItem('podhod-evs'),!!(mergeAll(o,forServer(),0,[]).dbgLog||{}).data],old);ok(J(q)===J([false,false,null,false]),'журнал остался: '+J(q))});

await test('6.28: чужая разметка в справочнике, устройствах и таблице остаётся текстом',async pg=>{
 const X='"><img src=x onerror="window.__x=1">';
 const r=await ev(pg,X=>{const a=catApply('eq',[{id:'zz1',n:'Х <b>',k:'inv'}]);EQUIP.db='Гантели '+X;const d={settings:{},profile:{},devices:[null,5,{id:X,type:'band',model:'Часы'}],hist:[]};fixSettings(d);return{skip:a.skip,has:'zz1' in EQUIP,dev:d.devices,t:eqTile('db',true,'')}},X);
 ok(r.skip===1&&!r.has,'справочник принял разметку');ok(r.dev.length===1&&!/[<>"]/.test(r.dev[0].id)&&r.dev[0].model==='Часы','устройства: '+J(r.dev));ok(!r.t.includes('<img src=x'),'плитка инвентаря');
 await ev(pg,X=>{S.devices=[{id:X,type:'band',model:'Часы'},{id:'z'+X,type:'bike',model:'Вело'}];const e=document.createElement('div');e.innerHTML=devRows();document.body.appendChild(e);openEx('press');closeFull('exd');show('lib')},X);await pg.waitForTimeout(200);
 ok(!(await ev(pg,()=>window.__x)),'разметка исполнилась');
 const c=await ev(pg,()=>csvMake([['=HYPERLINK("x")','+1 банан','-5,5','-x','@a','12']]));ok(c==='\ufeff"\'=HYPERLINK(""x"")";\'+1 банан;-5,5;\'-x;\'@a;12','таблица: '+c)});

await test('6.28: вес тела: один предел во всех окнах и понятный ответ',async pg=>{
 await ev(pg,()=>qaWeight());await pg.fill('#qwV','8');await pg.click('#qwOk');ok(/от 20 до 300/.test(await pg.innerText('#toast')),'вес: '+await pg.innerText('#toast'));ok(/от 20 до 300/.test(await pg.innerText('#sheetIn')),'нет предела под полем');
 await pg.fill('#qwV','310');await pg.click('#qwOk');ok(await ev(pg,()=>!S.meas.length),'вес 310 записан');await ev(pg,()=>{addMeas()});await pg.fill('#sheetIn [data-k=weight]','8');await pg.click('#mOk');ok(/от 20 до 300/.test(await pg.innerText('#toast')),'замер');
 await ev(pg,()=>setGoalW(()=>{}));await pg.fill('#gw','8');await pg.click('#gwOk');ok(/от 20 до 300/.test(await pg.innerText('#toast')),'цель: '+await pg.innerText('#toast'))});

await test('6.28: миниатюры еды не разбираются заново на каждое фото, предел 250 держится и при загрузке из облака',async pg=>{
 const r=await ev(pg,async()=>{const im='data:image/gif;base64,AAAA',M={};for(let i=0;i<240;i++)M['m'+i]=im+i;localStorage.setItem('podhod-snapth',JSON.stringify(M));
  S.food={days:{},goals:{}};for(let i=0;i<300;i++)foodDay(dAgo(300-i)).items=[{id:'i'+i,n:'Б'+i,kcal:1,ph:'m'+i}];const jp=JSON.parse;let n=0;JSON.parse=function(t){if(t&&t.length>5000&&t.startsWith('{"m0"'))n++;return jp.apply(this,arguments)};for(let i=0;i<20;i++)snapTh('m'+i);JSON.parse=jp;
  let asked=0;const ap=api;S.sync={url:SERVER,token:'t'.repeat(20),base:1};localStorage.setItem('podhod-thmig','1');localStorage.removeItem('podhod-thq');api=async p=>{const K=decodeURIComponent(p.split('keys=')[1]||'').split(',').filter(Boolean);asked+=K.length;return{status:200,body:{th:Object.fromEntries(K.map(k=>[k,im+'s']))}}};
  await thSync();const a1=asked;await thSync();const a2=asked;api=ap;const T=Object.keys(JSON.parse(localStorage.getItem('podhod-snapth')));snapTh('new','x');const U=JSON.parse(localStorage.getItem('podhod-snapth'));return{n,a1,again:a2-a1,len:T.length,fresh:T.includes('m299'),u:Object.keys(U).length,nw:U.new,old:'m0' in U}});
 ok(r.n<=1,'строка разобрана '+r.n+' раз');ok(r.a1===10&&r.again===0&&r.len===250&&r.fresh,'загрузка: '+J(r));ok(r.u===250&&r.nw==='x'&&!r.old,'вытеснение: '+J(r))});

await test('6.28: обновление с тем же номером версии показывает сборку, сборке из Google Play на «Сводке» не напоминаем',async pg=>{
 await ev(pg,()=>{const st=updSt();st.rel={code:900,ver:APP_VER,url:'https://github.com/rufat2024/technique-check/releases/download/podhod-900/podhod.apk',sha256:'a'.repeat(64),size:5e7,notes:['Проверка']};updPut(st);UPD_ME={code:899,ver:APP_VER,canInstall:true,store:false,native:true};show('sum');updDraw()});
 ok(/сборка 900/.test(await pg.innerText('#updCard')),'карточка: '+await pg.innerText('#updCard'));await pg.click('#updCard [data-upd=open]');await pg.waitForSelector('#updInfo #updGo');const t=await pg.innerText('#updInfo');ok(/сборка 900/.test(t)&&/у тебя .*сборка 899/.test(t),'окно: '+t);
 await ev(pg,()=>{closeSheet();UPD_ME={code:899,ver:APP_VER,canInstall:false,store:true,native:true};show('sum');updDraw()});ok(!(await pg.locator('#updCard').count()),'карточка у сборки из магазина')});

await test('6.28: политика конфиденциальности называет сервисы и сроки, проверка техники не берёт шрифт у Google',async pg=>{
 const t=fs.readFileSync(path.join(ROOT,'app/privacypolicy.html'),'utf8');for(const w of ['Cloudflare','Open Food Facts','nookfit.app','Распознавание речи','местоположение','30 дней','Вопросы'])ok(t.includes(w),'нет: '+w);ok(!t.includes('без входа ничего не уходит'),'старое обещание');
 const h=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');ok(!/fonts\.g(oogleapis|static)/.test(h),'шрифт с чужого сервера');const L=[];pg.on('request',r=>L.push(r.url()));
 const f=[];pg.on('response',r=>{if(/inter-cyrillic/.test(r.url()))f.push(r.status())});await pg.goto(BASE.replace('/app/index.html?demo=1','/index.html'));await pg.waitForTimeout(500);ok(f[0]===200||f[0]===304,'шрифт не загрузился: '+f);ok(!L.some(u=>/fonts\.g/.test(u)),'запрос к Google Fonts');
 ok(/replace\('url\(app\/img\/fn\/', 'url\(\.\.\/img\/fn\/'\)/.test(fs.readFileSync(path.join(ROOT,'app/build/prepare.py'),'utf8')),'в APK путь к шрифту не правится')});
};
