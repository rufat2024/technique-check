/* 6.28: план на неделю, цель по весу, инвентарь, справочник упражнений, мастер первого запуска */
export default async({test,ok,ev,SRVR,idle})=>{
 const J=JSON.stringify,on=(pg,id)=>ev(pg,i=>document.getElementById(i).classList.contains('on'),id);
 /* собрать план с ответами мастера o */
 const HELP=()=>{window.mkPlan=o=>{const a=Object.assign(planDefaults(),{days:null,cardio:'none',lv:2,dur:45,freq:3,goal:'muscle'},o);a.plan=planBuild(a);return a.plan.map(p=>({n:p.c.name,min:planMin(p.c),ex:p.c.items.map(i=>i.ex),m:p.c.items.map(i=>EX(i.ex).m[0]),sets:p.c.items.map(i=>i.sets),w:p.c.items.map(i=>i.w)}))}};

 /* ---------- цель по весу ---------- */
 const eat=(pg,k)=>ev(pg,k=>{S.settings.foodAdapt='ask';const f=foodState();f.goals={};delete f.adapt;f.days={};S.meas=[];for(let i=24;i>=1;i--){f.days[dAgo(i)]={items:[{id:'q'+i,n:'Еда',kcal:k,p:80,f:40,c:100}],water:0};if(i%4===0)S.meas.push({date:dAgo(i),weight:80})}S.meas.push({date:today(),weight:80});save()},k);
 await test('6.28: калории под темп не берут расход из неполного дневника',async pg=>{
  await ev(pg,()=>{Object.assign(S.profile,{goal:'muscle',age:36,height:181,sex:'m'});S.settings.goalWeight=86;delete S.settings.wplan});
  const at=async k=>{await eat(pg,k);return ev(pg,()=>{const r=fadCalc(),K=glKcal(.25);return{why:r.why||'',td:r.tdee,K,f:fadBase()-250}})};
  const odd=await at(1200);ok(odd.why==='odd'&&odd.K.td===odd.f&&odd.K.k>odd.f,'странный расчёт попал в норму: '+J(odd));
  /* 6.29: дневник с пропусками поправляет расход не больше чем на 150 ккал, полному верим целиком */
  const low=await at(2200);ok(!low.why&&low.K.td===2200&&low.K.src==='данные','полный дневник: '+J(low));
  const gap=await ev(pg,()=>{[3,6,9,12,15,18].forEach(i=>delete foodState().days[dAgo(i)]);save();const r=fadCalc(),K=glKcal(.25);return{why:r.why||'',n:r.n,K,f:fadBase()-250}});ok(!gap.why&&gap.n===15&&gap.K.td===gap.f-150&&gap.K.src==='поправка','поправка больше 150 ккал: '+J(gap));
  const good=await at(odd.f-60);ok(Math.abs(good.K.td-(odd.f-60))<=1&&good.K.src==='данные','полные записи не учтены: '+J(good));
  await eat(pg,1200);await ev(pg,()=>openGoal());await pg.click('#gol [data-glp=mid]');const t=await pg.innerText('#gol');ok(t.includes('по формуле')&&!t.includes('по твоим записям'),'подпись расхода: '+t.slice(-400))});

 await test('6.28: норма от плана снимается вместе с планом: кнопкой, при смене цели и без целевого веса',async pg=>{
  const seed=()=>ev(pg,()=>{S.profile.goal='lose';S.profile.sex='m';S.settings.goalWeight=80;delete S.settings.wplan;foodState().goals={};S.meas=[{date:today(),weight:90}];save();openGoal()});
  const set=async()=>{await seed();await pg.click('#gol [data-glp=fast]');await pg.click('#gol [data-gl=kcal]');ok(await ev(pg,()=>foodState().goals.kcal===S.settings.wplan.kcal&&S.settings.wplan.kcal>0),'норма не поставилась')};
  const st=()=>ev(pg,()=>({p:!!S.settings.wplan,own:foodState().goals.kcal||0,g:foodGoals().kcal,a:foodAuto().kcal}));
  await set();ok(await pg.isVisible('#glKc'),'не сказано, что норму поставил план');await pg.click('#glKc [data-gl=kcal0]');let r=await st();ok(r.p&&!r.own&&r.g===r.a,'«Вернуть прежнюю»: '+J(r));
  await set();await ev(pg,()=>{closeFull('gol');editProfile()});await pg.selectOption('#pG','keep');await pg.click('#pOk');r=await st();ok(!r.p&&!r.own&&r.g===r.a,'смена цели в профиле: '+J(r));
  await set();await pg.click('#gol [data-gl=setgoal]');await pg.click('#gwDel');r=await st();ok(!r.p&&!r.own,'цель убрана: '+J(r));
  /* вписанное человеком остаётся */await set();await ev(pg,()=>{foodState().goals.kcal=2222;goalSet('keep');save()});r=await st();ok(!r.p&&r.own===2222,'своя норма пропала: '+J(r))});

 await test('6.28: план к весу не переживает смену направления и взятую цель',async pg=>{
  const r=await ev(pg,()=>{const o={};S.meas=[{date:dAgo(60),weight:90},{date:today(),weight:80}];S.settings.goalWeight=85;S.profile.goal='muscle';S.settings.wplan={from:dAgo(60),w0:90,pace:'mid',rate:.68,goal:80};save();o.old=!!glCalc().P;
   S.profile.goal='lose';S.settings.goalWeight=78;S.settings.wplan.goal=78;o.same=!!glCalc().P;openGoal();return o});ok(!r.old&&r.same,'чужой план: '+J(r));
  /* цель взята, ставим новую: старт сегодняшний */
  await ev(pg,()=>{S.settings.goalWeight=80;S.settings.wplan.goal=80;save();renderGoal()});ok((await pg.innerText('#gol')).includes('Цель взята'),'не взята');await pg.click('#gol .btn[data-gl=setgoal]');await pg.fill('#gw','75');await pg.click('#gwOk');
  ok(await ev(pg,()=>!S.settings.wplan),'остались вехи от старого старта');await pg.click('#gol [data-glp=mid]');ok(await ev(pg,()=>S.settings.wplan.w0===80&&S.settings.wplan.dir===-1&&!!glCalc().P),'новый план')});

 /* ---------- план на неделю ---------- */
 await test('6.28: «Другой вариант» каждый раз меняет план',async pg=>{
  await ev(pg,()=>{placeSet('gym');S.hist=[];PW=null;planWizard()});await pg.click('#pwL [data-v="2"]');await pg.click('#pwGo');const ids=()=>ev(pg,()=>PW.plan.flatMap(p=>p.c.items.map(i=>i.ex)));
  let was=await ids();const d=[];for(let i=0;i<8;i++){await pg.click('#ppAgain');const now=await ids();d.push(now.filter((x,k)=>x!==was[k]).length/now.length);was=now}
  ok(d.every(x=>x>=.25),'доля новых упражнений по нажатиям: '+d.map(x=>x.toFixed(2)))});

 await test('6.28: в дне сплита только его мышцы, мало снарядов — «Всё тело» вместо дней на одно упражнение',async pg=>{
  await ev(pg,HELP);const r=await ev(pg,()=>{S.hist=[];placeSet('gym');const o={a:mkPlan({freq:5,dur:75}),b:mkPlan({freq:4,dur:60,goal:'lose'})};placeSet('home');S.profile.equip=['none'];o.c=mkPlan({freq:5,lv:1,goal:'keep'});S.med.limits=['knee','back','wrist'];o.d=mkPlan({freq:5,lv:1,goal:'keep'});return o});
  const FIT={'Спина и бицепс':['lats','biceps','traps','forearms','lowback'],'Грудь, плечи, трицепс':['chest','shoulders','triceps','abs','obliques'],'Ноги и пресс':['quads','hams','glutes','calves','abs','obliques'],'Низ тела':['quads','hams','glutes','calves','abs','obliques','lowback'],'Верх тела':['chest','lats','shoulders','biceps','triceps','abs','traps','obliques','forearms','lowback']};
  for(const d of r.a.concat(r.b)){const F=FIT[d.n.replace(/ [A-G]$/,'')];ok(F,'неизвестный день '+d.n);ok(d.m.every(m=>F.includes(m)),d.n+': '+d.m)}ok(r.a.every(d=>d.ex.length>=7),'не добрали: '+J(r.a.map(d=>d.ex.length)));
  for(const d of r.c.concat(r.d))ok(d.ex.length>=3&&/Всё тело/.test(d.n)&&new Set(d.ex).size===d.ex.length,'день на '+d.ex.length+' упр.: '+d.n)});

 await test('6.28: длительность и акцент меняют план',async pg=>{
  await ev(pg,HELP);const r=await ev(pg,()=>{S.hist=[];S.profile.age=36;placeSet('gym');const t={};for(const goal of ['strength','lose','muscle','keep'])for(const dur of [20,45,75])t[goal+dur]=Math.max(...mkPlan({goal,dur}).map(d=>d.min));
   const F={};for(const freq of [4,5,6])for(const focus of ['all','upper','lower','core']){const q=mkPlan({freq,focus});F[freq+focus]=JSON.stringify(q.map(d=>[d.ex,d.sets]));const s={up:0,low:0};q.forEach(d=>d.m.forEach((m,i)=>{if(PX_LOW.includes(m))s.low+=d.sets[i];else if(!PX_CORE.includes(m))s.up+=d.sets[i]}));t[freq+focus]=s}
   S.profile.age=60;t.old=mkPlan({goal:'strength',dur:75}).map(d=>Math.max(...d.sets));return{t,F}});const t=r.t;
  for(const g of ['strength','lose','muscle','keep']){ok(t[g+20]<=22,g+' на 20 мин: '+t[g+20]);ok(t[g+75]>=58&&t[g+75]<=75,g+' на 75 мин: '+t[g+75]);ok(t[g+45]>=32&&t[g+45]<=45,g+' на 45 мин: '+t[g+45])}
  for(const f of [4,5,6]){for(const k of ['upper','lower','core'])ok(r.F[f+k]!==r.F[f+'all'],f+' дн., акцент '+k+' ничего не меняет');ok(t[f+'lower'].low/t[f+'lower'].up>t[f+'all'].low/t[f+'all'].up&&t[f+'upper'].up/t[f+'upper'].low>t[f+'all'].up/t[f+'all'].low,'акцент не туда: '+J(t))}
  ok(t.old.every(x=>x<=3),'после 50 больше 3 подходов: '+t.old)});

 await test('6.28: напоминание в мастере плана включается переключателем и не обещается зря',async pg=>{
  await ev(pg,()=>{S.settings.remind={on:false,time:'18:00'};window.T_NOASK=true;PW=null;planWizard()});await pg.fill('#pwTime','19:00').catch(()=>{});await pg.click('#pwGo');ok(!/напоминание в \d/.test(await pg.innerText('#sheetIn')),'обещано напоминание');ok(!(await pg.getAttribute('#ppRem','class')).includes('on'),'включено без спроса');
  await pg.click('#ppRem');await pg.locator('#sheetIn [data-ps="0"]').first().click();ok((await pg.getAttribute('#ppRem','class')).includes('on'),'выбор сбросился после замены');
  await pg.click('#ppSave');await pg.waitForTimeout(150);if(await pg.locator('#askY').count())await pg.click('#askY');await pg.waitForTimeout(200);ok(await ev(pg,()=>S.settings.remind.on===true),'не включилось')});

 await test('6.28: новая программа: дни не одинаковые, без веса повторы не убавляются',async pg=>{
  await ev(pg,HELP);const r=await ev(pg,()=>{placeSet('gym');S.hist=[];S.settings.rot={};S.profile.lv=2;const a=Object.assign(planDefaults(),{freq:3,days:null,dur:60,lv:2,goal:'keep',cardio:'none'});a.plan=planBuild(a);planApply(a);S.planFrom=dAgo(45);
   for(let i=1;i<7;i++)[0,2,4].forEach(d=>{const c=S.cx.find(x=>x.id===S.week[d]);S.hist.push({id:'r'+i+d,date:dAgo(i*7-d),ts:Date.now()-(i*7-d)*864e5,title:c.name,dur:1800,ex:c.items.map(q=>({id:q.ex,sets:[{reps:q.reps,w:q.w}]}))})});save();
   const c0=S.cx.find(x=>x.id===S.week[0]);c0.items.push({ex:'plank',sets:3,reps:40,w:0,rest:45},{ex:'squat',sets:3,reps:12,w:0,rest:60});ROT=null;rotSheet();
   return{L:ROT.L.map(x=>x.rows.filter(q=>q.cur.ex!==q.old.ex).map(q=>q.cur.ex)),t:$('sheetIn').innerText,sq:ROT.L[0].rows.find(q=>q.old.ex==='squat').cur.reps}});
  const all=r.L.flat();ok(all.length>=12&&new Set(all).size===all.length,'повторы замен: '+J(r.L));ok(r.sq===16&&/повторы 12 → 16(?!, вес)/.test(r.t),'присед без веса: '+r.sq);ok(!r.t.includes('замены под инвентарь нет')&&r.t.includes('на время, остаётся'),'подпись планки')});

 /* ---------- инвентарь ---------- */
 await test('6.28: стартовый вес зависит от человека, а не от числа блинов',async pg=>{
  const r=await ev(pg,()=>{S.hist=[];placeSet('home');S.profile.equip=['db','bb','bench','none'];S.profile.sex='m';S.meas=[{date:today(),weight:80}];const set=(b,d,p)=>{S.inv.bbBar=b;S.inv.dbHandle=d;S.inv.plates=p;S.inv.dbFixed=[]},w=(id,l)=>invStart(EX(id),l||1),A=()=>['bbbench','bbsquat','deadlift','bench','curl'].map(i=>w(i));
   const big=[{w:20,n:4},{w:15,n:4},{w:10,n:4},{w:5,n:4},{w:2.5,n:4},{w:1.25,n:4}];set(20,2,big);const o={big:A(),l3:w('bbbench',3)};set(20,2,big.slice(3));o.mid=A();S.profile.sex='f';S.meas=[{date:today(),weight:60}];o.f=w('bench');
   const E=EX('bench');o.ok=invOptions(E).includes(o.f);S.inv.plates=[];S.inv.dbHandle=0;S.inv.dbFixed=[16];o.only=w('bench');return o});
  ok(r.big.slice(0,3).every(x=>x>=15&&x<=22.5)&&r.big[3]<=9&&r.big[4]<=5,'новичок, большой набор: '+J(r));ok(J(r.big)===J(r.mid),'вес зависит от набора: '+J(r));ok(r.l3>r.big[0]*1.5,'опытному столько же: '+J(r));ok(r.f>0&&r.f<r.big[3]&&r.ok,'женщине: '+J(r));ok(r.only===16,'единственные гантели: '+J(r))});

 await test('6.28: готовая программа для новичка сохраняется с посильным весом, с историей — с прежним',async pg=>{
  await ev(pg,()=>{S.profile.lv=1;S.hist=[{id:'h1',date:dAgo(3),ts:Date.now()-3*864e5,title:'т',dur:600,ex:[{id:'row',sets:[{reps:10,w:14}]}]}];S.inv.plates=[];S.inv.dbHandle=0;S.inv.dbFixed=[];save();cxTab='tpl';show('cx');renderCx()});
  const k=await ev(pg,()=>TEMPLATES.findIndex(t=>t.name==='Дом: всё тело с гантелями'));await pg.click(`#cxTpl [data-tpl="${k}"]`);const w=await ev(pg,()=>Object.fromEntries(S.cx[S.cx.length-1].items.map(i=>[i.ex,i.w])));
  ok(w.bench<=6&&w.press<=6&&w.goblet<=8&&w.plank===0,'веса новичку: '+J(w));ok(w.row===14,'вес из истории: '+J(w))});

 await test('6.28: в зале упражнения на наклонной попадают в план, дома без такой скамьи — нет',async pg=>{
  const r=await ev(pg,()=>{S.inv.incline=false;S.med.limits=[];placeSet('gym');const g=planOk(EX('incline'),3);placeSet('home');S.profile.equip=['db','bench','none'];return{g,h:planOk(EX('incline'),3)}});ok(r.g&&!r.h,J(r))});

 await test('6.28: грыжа, поясница и локти: опасное помечено и не попадает в план',async pg=>{
  await ev(pg,HELP);const r=await ev(pg,()=>{S.hist=[];placeSet('gym');const lim=(k,ids)=>{S.med.limits=[k];return ids.filter(i=>!invLimit(EX(i)).length)};
   const o={h:lim('hernia',['x_bent_over_two_arm_long_bar_row','x_reverse_grip_bent_over_rows','x_seated_barbell_twist','x_vertical_swing','x_zercher_squats','x_push_press','x_sit_up','x_barbell_walking_lunge','deadlift','bbrow']),e:lim('elbow',['triceps','x_jm_press','skull','x_dumbbell_one_arm_triceps_extension','x_tate_press'])};
   S.med.limits=['back'];const B=allEx().filter(e=>invLimit(e).length).map(e=>e.id);S.med.limits=['hernia'];o.miss=B.filter(i=>!invLimit(EX(i)).length);o.free=['x_m_latpull','bench','bridge','x_dead_bug'].filter(i=>invLimit(EX(i)).length);
   o.bad=[4,5].flatMap(freq=>mkPlan({freq,dur:75})).flatMap(d=>d.ex).filter(i=>/т-тяга|обратным хватом|повороты|махи гант/i.test(EX(i).n)&&!EX(i).eq.includes('cable'));return o});
  ok(!r.h.length&&!r.e.length,'без пометки: '+J(r));ok(!r.miss.length,'грыжа мягче поясницы: '+r.miss);ok(!r.free.length,'лишние пометки: '+r.free);ok(!r.bad.length,'в плане: '+r.bad)});

 await test('6.28: «Чем заменить» сначала показывает то, что есть в инвентаре',async pg=>{
  await ev(pg,()=>{window.EX_ALL=true;placeSet('home');S.profile.equip=['none'];S.med.limits=[];save();openEx('squat')});const L=await ev(pg,()=>[...document.querySelectorAll('#exAlt [data-ex]')].map(b=>[b.dataset.ex,eqOk(EX(b.dataset.ex)),!!b.querySelector('.exNo')]));
  ok(L.length>=2&&L.every(x=>x[1]&&!x[2]),'замены: '+J(L));await ev(pg,()=>openEx('x_m_latpull'));const M=await ev(pg,()=>[...document.querySelectorAll('#exAlt [data-ex]')].map(b=>[eqOk(EX(b.dataset.ex)),!!b.querySelector('.exNo')]));ok(M.length&&M.every(x=>x[0]!==x[1]),'чужой снаряд не подписан: '+J(M))});

 /* ---------- справочник упражнений ---------- */
 await test('6.28: камера берёт режим по позе, а не по слову в названии',async pg=>{
  const c=await ev(pg,()=>Object.fromEntries(allEx().map(e=>[e.id,e.chk||''])));
  for(const i of ['x_dips_triceps_version','x_dip_machine','x_handstand_push_ups','x_weighted_bench_dip','x_bent_knee_hip_raise','x_one_arm_lat_pulldown','x_seated_one_arm_cable_pulley_rows','x_standing_cable_chest_press','x_ez_bar_skullcrusher','x_decline_dumbbell_triceps_extension','x_two_arm_dumbbell_preacher_curl','x_barbell_side_split_squat','x_split_jump'])ok(!c[i],i+': '+c[i]);
  for(const [i,k] of [['x_push_up_wide','pushup'],['x_dumbbell_squat','squat'],['x_romanian_deadlift','deadlift'],['x_barbell_lunge','lunge'],['x_dumbbell_shoulder_press','press'],['x_dumbbell_bicep_curl','curl'],['x_seated_triceps_press','triceps']])ok(c[i]===k,i+': '+c[i]);
  ok(Object.keys(c).filter(i=>i.startsWith('x_')&&c[i]).length>=55,'мало упражнений с камерой');
  await ev(pg,()=>{window.EX_ALL=true;openEx('x_dips_triceps_version')});ok(await pg.getAttribute('#exd [data-act=check]','data-id')==='auto','у брусьев не «Любое упражнение»')});

 await test('6.28: уровни: вариант не легче базового, новичку подтягивания не ставятся',async pg=>{
  await ev(pg,HELP);const r=await ev(pg,()=>{const L=i=>EX(i).lv,A=allEx().filter(e=>!e.custom),o={};o.pull=A.filter(e=>/^подтягивани/i.test(e.n)&&e.eq.includes('bar')&&!e.eq.includes('band')&&e.t==='strength'&&e.id!=='x_inverted_row'&&e.lv<3).map(e=>e.n);
   o.push=A.filter(e=>/^отжимани/i.test(e.n)&&e.p!=='dips'&&!/от скамьи|от стены|с колен|гравитрон|тренаж/i.test(e.n)&&e.lv<L('pushup')).map(e=>e.n);o.bb=A.filter(e=>e.eq.some(x=>x==='bb'||x==='ez')&&e.lv<2&&!['biceps','forearms','traps','calves'].includes(e.m[0])).map(e=>e.n);
   o.sq=A.filter(e=>/^(присед|глубокий присед|фронтальный).*(штанг|стойк|присед$)/i.test(e.n)&&e.eq.join()==='bb'&&e.lv<L('bbsquat')).map(e=>e.n);S.hist=[];placeSet('home');S.profile.equip=['none','bar'];o.plan=mkPlan({lv:1}).flatMap(d=>d.ex).filter(i=>L(i)>1);return o});
  for(const k in r)ok(!r[k].length,k+': '+r[k])});

 await test('6.28: одна гантель: все блины на неё, тоннаж не удваивается, список с сервера понимает оба вида записи',async pg=>{
  const r=await ev(pg,()=>{placeSet('home');S.profile.equip=['db','bench','none'];S.inv.dbHandle=2;S.inv.dbCount=2;S.inv.dbFixed=[];S.inv.plates=[{w:5,n:4},{w:2.5,n:4},{w:1.25,n:4}];const mx=i=>Math.max(...invOptions(EX(i)));
   return{one:['goblet','pullover','triceps','row','x_plie_dumbbell_squat','x_vertical_swing','x_concentration_curls'].map(mx),two:mx('bench'),mul:['goblet','x_plie_dumbbell_squat','x_vertical_swing','row','x_concentration_curls','x_tricep_dumbbell_kickback','bench'].map(wMul),cat:[1,true].map(v=>catCleanEx({id:'zz_a',n:'Тест',t:'strength',eq:['db'],m:['quads'],m2:[],lv:1,one:v}).one)}});
  ok(r.one.every(x=>x===37)&&r.two===19.5,'веса: '+J(r));ok(J(r.mul)==='[1,1,1,2,2,2,2]','множитель: '+J(r));ok(r.cat.every(x=>x===true),'справочник: '+J(r.cat))});

 await test('6.28: мышцы и снаряды в справочнике исправлены, без снарядов есть упражнение на икры',async pg=>{
  const r=await ev(pg,()=>{const m=i=>EX(i).m.join();const o={fl:[EX('x_flutter_kicks').t,m('x_flutter_kicks')],sp:[EX('x_wind_sprints').t,m('x_wind_sprints')],ob:['x_side_bridge','x_dumbbell_side_bend','x_russian_twist','x_standing_cable_wood_chop','x_oblique_crunches___on_the_floor','x_alternate_heel_touchers','x_pallof_press'].filter(i=>!EX(i).m.includes('obliques')),
    add:new Set(['x_m_add','x_band_hip_adductions','x_cable_hip_adduction'].map(i=>EX(i).m.concat(EX(i).m2).join())).size,ez:EX('x_close_grip_ez_bar_curl').eq.join(),jm:EX('x_jm_press').eq.join()};
   placeSet('home');S.profile.equip=['none'];S.med.limits=[];o.calf=[eqOk(EX('calf')),planOk(EX('calf'),1),newItem('calf').w,invMissing([{ex:'calf'}]).length];o.bench=eqOk(EX('dips'));
   S.hist=[{id:'q',date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id:'x_side_bridge',sets:[{reps:60,w:0},{reps:60,w:0},{reps:60,w:0}],kind:'time'}]}];o.rec=recovery().obliques;return o});
  ok(J(r.fl)==='["core","abs"]'&&J(r.sp)==='["cardio","quads"]','ножницы и спринт: '+J(r));ok(!r.ob.length&&r.add===1,'косые и приводящие: '+J(r));ok(r.ez==='ez'&&r.jm==='bb,bench','снаряды: '+J(r));ok(J(r.calf)==='[true,true,0,0]'&&!r.bench,'икры: '+J(r));ok(r.rec<100,'косые остались свежими: '+r.rec)});

 await test('6.28: поиск, «Почему такой уровень» и «Как исправить» говорят об этом упражнении',async pg=>{
  await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');await pg.fill('#libBox .lq','попа с гантелями');await pg.waitForTimeout(200);const L=await pg.locator('#libBox .libl [data-ex]').evaluateAll(b=>b.map(x=>x.dataset.ex));
  ok(L.includes('goblet')&&await ev(pg,l=>l.every(i=>EX(i).m.includes('glutes')||EX(i).m2.includes('glutes')),L),'лишнее в поиске: '+L);for(const q of ['присед','ноги дома','бицепс','гантел'])ok(await ev(pg,q=>libFilter(allEx(),{q,t:[],eq:[],m:[]}).length>5,q),'не ищет: '+q);
  const r=await ev(pg,()=>{const lv=i=>hintLevel(EX(i)).R.map(x=>x[1]+' '+x[2]).join(' | '),fx=(i,k)=>hintFix(EX(i).bad[k],EX(i));return{lv:['x_inverted_row','x_scapular_pull_up','x_rope_jumping','x_m_run','x_crunch_legs_on_exercise_ball','x_suspended_row','x_band_assisted_pull_up'].map(lv),db:lv('curl'),noFree:lv('x_inverted_row'),
    dl:fx('deadlift',2),pu:EX('pullup').bad.map((b,k)=>fx('pullup',k)),wk:fx('walk',0),gd:fx('gdips',0)}});
  ok(r.lv.every(x=>!x.includes('Вес подбирается легко'))&&r.db.includes('Вес подбирается легко'),'уровень: '+J(r.lv));ok(!r.noFree.includes('облегчить нельзя'),'австралийские: '+r.noFree);ok(!/стене/.test(r.dl)&&r.pu.every(x=>!/вес/i.test(x))&&!/вес/i.test(r.wk)&&/помощь/.test(r.gd),'исправления: '+J(r));
  await ev(pg,()=>{window.EX_ALL=true;openEx('deadlift')});ok(!(await pg.innerText('#exd')).includes('спиной к стене'),'совет в карточке становой');
  const t=await ev(pg,()=>JSON.stringify(allEx().map(e=>e.tips)));ok(!t.includes('колени не сгибай')&&!t.includes('120–150')&&!t.includes('Мизинец чуть выше'),'спорные советы остались')});

 /* ---------- правка тренировки и заметки ---------- */
 await test('6.28: правка тренировки: планка 300 с и жим ногами 320 кг сохраняются, лишнее по-прежнему нет',async pg=>{
  await ev(pg,()=>{S.hist=[{id:'h1',date:today(),ts:Date.now()-36e5,title:'Т',dur:1800,ex:[{id:'plank',kind:'time',target:60,sets:[{reps:300,w:0}]},{id:'x_m_legpress',kind:'reps',target:10,sets:[{reps:10,w:320}]}]}];save();editHist(0)});
  ok(await pg.getAttribute('[data-hs="0.0.reps"]','aria-label')==='секунды','подпись секунд');await pg.fill('#heT','Новое имя');await pg.click('#heOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>S.hist[0].title==='Новое имя'&&S.hist[0].ex[0].sets[0].reps===300&&S.hist[0].ex[1].sets[0].w===320),'не сохранилось');
  await ev(pg,()=>editHist(0));await pg.fill('[data-hs="1.0.w"]','700');await pg.fill('#heT','Ошибка');await pg.click('#heOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>S.hist[0].title==='Новое имя'),'700 кг сохранились');await ev(pg,()=>closeSheet());
  await ev(pg,()=>editItem({ex:'x_m_legpress',sets:3,reps:10,w:320,rest:90,step:10},()=>{window.OKI=1}));await pg.click('#iOk');await pg.waitForTimeout(100);ok(await ev(pg,()=>window.OKI===1),'в комплексе 320 кг не принимаются');
  /* вес штуки в справочнике еды */
  const bad=()=>ev(pg,()=>$('rePc').classList.contains('ngbad'));await ev(pg,()=>refEdit());await pg.fill('#rePc','400');ok(!(await bad()),'шаурма 400 г не принимается');await pg.fill('#rePc','9000');ok(await bad(),'9 кг за штуку принимается')});

 await test('6.28: обращение «она» не меняет то, что человек написал сам',async pg=>{
  const T='Браслет не записал пульс, тренер сделал видео';await ev(pg,t=>{S.profile.sex='f';S.hist=[{id:'h1',date:today(),ts:Date.now()-36e5,title:'Т',dur:1800,note:t,ex:[{id:'curl',kind:'reps',target:10,sets:[{reps:10,w:5}]}]}];save();editHist(0)},T);await pg.waitForTimeout(200);
  ok(await pg.inputValue('#heN')===T,'в поле уже: '+await pg.inputValue('#heN'));await pg.click('#heOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>S.hist[0].note)===T,'сохранилось чужое');
  const t=await ev(pg,async()=>{const d=document.createElement('div');d.innerHTML='<p>Ты сам записал вес</p><p>ИИ: записал тренировку</p>';document.body.appendChild(d);await new Promise(r=>setTimeout(r,50));const x=d.innerText;d.remove();return x});ok(/Ты сама записала вес/.test(t)&&/ИИ: записал тренировку/.test(t),'интерфейс: '+t)});

 /* ---------- мастер первого запуска ---------- */
 await test('6.28: повторный мастер помнит прежние ответы, видимые разделы и спрашивает перед заменой недели',async pg=>{
  await ev(pg,()=>{S.onb=true;S.profile.lv=3;S.settings.planA={dur:60,lv:3,focus:'all',days:[1,3,5,6]};S.profile.freq=4;delete S.settings.sect;S.week[0]='c1';save();onbStart();OB.i=ONB_STEPS.indexOf('sect');onbDraw()});
  ok(await pg.locator('#obSect [data-sct]:not(.on)').count()===0,'видимые разделы выключены');await pg.click('#obNext');ok(await ev(pg,()=>sectOn('hl')&&sectOn('hab')&&sectOn('ana')),'разделы спрятались');
  const on=id=>pg.locator(`#${id} .on`).evaluateAll(b=>b.map(x=>x.dataset.v).join());ok(await on('obLv')==='3'&&await on('obDu')==='60'&&await on('obDays')==='1,3,5,6'&&await on('obFr')==='4','ответы: '+[await on('obLv'),await on('obDu'),await on('obDays'),await on('obFr')]);
  const w=await ev(pg,()=>JSON.stringify(S.week));await pg.click('#obNext');await pg.waitForSelector('#askN');await pg.click('#askN');await pg.waitForTimeout(150);ok(await ev(pg,()=>JSON.stringify(S.week))===w&&await ev(pg,()=>ONB_STEPS[OB.i])==='plan','неделя заменена без спроса');
  await pg.click('#obNext');await pg.click('#askY');await pg.waitForTimeout(300);ok(await ev(pg,()=>ONB_STEPS[OB.i]==='done'&&S.profile.lv===3&&Object.keys(S.week).filter(d=>S.week[d]&&S.cx.some(c=>c.id===S.week[d]&&c.name!=='Кардио')).join()==='1,3,5,6'),'план не собран: '+await ev(pg,()=>JSON.stringify(S.week)))});

 const NEW=async pg=>{await pg.goto(pg.url().replace('?demo=1',''));await pg.evaluate(async()=>{localStorage.clear();await DBS.wipe()});await pg.reload();await pg.waitForSelector('#onb.on #obNext')};
 const prof=async pg=>{await pg.click('#obSex [data-v=f]');await pg.fill('[data-ob=age]','29');await pg.fill('[data-ob=height]','166');await pg.fill('[data-ob=weight]','64');await pg.click('#obGoal [data-v=muscle]');await pg.click('#obNext')};
 await test('6.28: прерванный мастер продолжается с того же шага, а собранный план засчитывает настройку',async pg=>{
  await NEW(pg);await pg.click('#obNext');await prof(pg);await pg.click('#obSkip');ok(await ev(pg,()=>ONB_STEPS[OB.i])==='med','не тот шаг');await ev(pg,()=>saveFlush());await pg.reload();await pg.waitForSelector('#onb.on #obNext');
  ok(await ev(pg,()=>ONB_STEPS[OB.i]==='med'&&OB.d.sex==='f'&&OB.d.goal==='muscle'),'начался заново: '+await ev(pg,()=>JSON.stringify([OB.i,OB.d.sex,OB.d.goal])));
  await pg.click('#obSkip');await pg.click('#obSkip');await pg.click('#obSkip');await pg.click('#obSkip');await pg.click('#obNext');await pg.waitForTimeout(300);ok(await ev(pg,()=>ONB_STEPS[OB.i]==='done'&&S.onb),'настройка не засчитана');
  await ev(pg,()=>saveFlush());await pg.reload();await pg.waitForTimeout(600);ok(!(await on(pg,'onb'))&&await ev(pg,()=>S.cx.length>0),'мастер открылся снова')});

 await test('6.28: вход через Google из мастера: данные аккаунта не затираются старым черновиком',async pg=>{
  const srv={state:{v:2,onb:true,profile:{name:'Оля',sex:'f',age:41,height:170,goal:'muscle',freq:3,equip:['none']},hist:[{id:'a',ts:1,date:'2026-12-01',title:'Т',dur:600,ex:[]}],meas:[{date:'2026-12-01',weight:58}],cx:[],week:{},settings:{},fmt:{'p:age':Date.now()+1e6}},updated:5,puts:[]};
  await NEW(pg);await pg.click('#obNext');await prof(pg);await ev(pg,()=>{saveFlush()});
  await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),A=(o,s=200)=>rt.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});
   if(u.pathname==='/api/auth/google')return A({token:'s'.repeat(20),mcp:'M'.repeat(40),user:{email:'o@example.com',name:'Оля'},hasState:true,updated:5});if(u.pathname==='/api/state'&&rq.method()==='PUT'){srv.puts.push(rq.postDataJSON().state);return A({updated:Date.now()})}if(u.pathname==='/api/state')return A({state:srv.state,updated:5});return A({})});
  await ev(pg,()=>{window.__gid=async()=>'good';OB.i=0;onbDraw()});await pg.click('#obG');await pg.waitForSelector('#sheet.on');const b=await pg.locator('#sheetIn button').evaluateAll(b=>b.map(x=>x.id+':'+x.innerText));const i=b.findIndex(x=>/из аккаунта/i.test(x));ok(i>=0,'нет выбора: '+b);await pg.locator('#sheetIn button').nth(i).click();await pg.waitForTimeout(900);
  const r=await ev(pg,()=>({on:$('onb').classList.contains('on'),age:S.profile.age,w:curWeight(),n:S.hist.length}));ok(!r.on&&r.age===41&&r.w===58&&r.n===1,'после входа: '+J(r))});
};
