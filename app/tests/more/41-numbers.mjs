/* 6.29: числа: одна тренировка из двух мест, норма калорий после обновления, норма по записям, дневной сон */
export default async({test,ok,ev})=>{
 const J=JSON.stringify;
 /* вчера браслет записал силовую 19:00–20:00 на 400 ккал */
 const band=(pg,wo)=>ev(pg,wo=>{const y=dAgo(1);S.profile=Object.assign(S.profile,{sex:'m',height:180,age:35});S.meas=[{date:dAgo(3),weight:80}];S.hist=[];S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[],wo:wo.map(([t,h,min,kcal])=>({t,s:new Date(y+'T'+h).toISOString(),min,kcal}))};save();
  window.DAY=()=>{const b=dayBurn(y),a=hcArc();return[b.wo,woMinDay(y),a.mn[y],a.kc[y]-b.bmr]}},wo);
 const GYM=['strengthTraining','19:00',60,400];
 await test('6.29: тренировка, вписанная в окне, и её запись с браслета считаются один раз',async pg=>{
  for(const tm of['','19:00','20:00']){await band(pg,[GYM]);await ev(pg,()=>qlDraft({id:'c1',name:'Силовая',items:[{ex:'squat',sets:3,reps:10,w:40}]},dAgo(1)));if(tm)await pg.fill('#heTm',tm);await pg.fill('#heDur','60');await pg.click('#heOk');
   const r=await ev(pg,()=>({d:DAY(),n:S.hist.length}));ok(r.n===1&&J(r.d)==='[400,60,60,400]',(tm||'время не вписано')+': '+J(r))}
  /* сегодняшняя, записанная вечером: в ts минута записи */
  await band(pg,[GYM]);let r=await ev(pg,()=>{S.hist=[{id:'d0abcdefg',date:dAgo(1),ts:+new Date(dAgo(1)+'T22:41:07.300'),dur:3300,title:'Зал',ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:40}]}]}];return DAY()});ok(r[0]===400&&r[1]===60,'записана позже: '+J(r));
  /* расход вписан рукой: берём его, запись браслета сверху не прибавляем */
  r=await ev(pg,()=>{Object.assign(S.hist[0],{kcal:350,kcalMan:1});return DAY()});ok(r[0]===350,'свои калории: '+J(r))});

 await test('6.29: тренировка от ИИ с началом или без времени не удваивает запись браслета',async pg=>{
  await band(pg,[GYM]);
  /* так пишет log_workout: ts — начало, а без него полдень; у второй за тот же миг +1 мс */
  const ai=(...L)=>ev(pg,L=>{S.hist=L.map(([h,min,add],i)=>({id:'t'+i,date:dAgo(1),ts:+new Date(dAgo(1)+'T'+h)+(add||0),dur:min*60,title:'ИИ',src:'ai',ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:40,done:true}]}]}));return DAY()},L);
  for(const h of['19:00','19:04:31','12:00']){const r=await ai([h,60]);ok(J(r)==='[400,60,60,400]',h+': '+J(r))}
  /* две тренировки подряд: каждой своя запись, ничего не пропало и не удвоилось */
  await band(pg,[['running','18:00',60,600],GYM]);for(const L of[[['18:00',60],['19:00',60]],[['19:00',60],['20:00',60]],[['12:00',60],['12:00',60,1]]]){const r=await ai(...L);ok(r[0]===1000&&r[1]===120,J(L)+': '+J(r))}
  /* другая тренировка остаётся отдельной: и по времени, и по длительности */
  await band(pg,[GYM]);let r=await ai(['09:00',60]);ok(r[1]===120&&r[0]>400,'утренняя пропала: '+J(r));r=await ai(['12:00',20]);ok(r[1]===80&&r[0]>400,'короткая без времени: '+J(r));
  r=await ai(['12:00',60],['12:00',60,1]);ok(r[1]===120&&r[0]>400&&r[0]<1000,'одна запись браслета на две своих: '+J(r))});

 /* ---------- норма калорий ---------- */
 /* человек с замерами раз в 10 дней и дневником, где он ест k ккал в день */
 const man=(pg,p,w,fat,k,o={})=>ev(pg,([p,w,fat,k,o])=>{delete S.norms;S.hist=[];S.tomb={};S.profile=Object.assign(S.profile,{goal:'lose'},p);delete S.settings.goalWeight;delete S.settings.wplan;S.settings.foodAdapt=o.mode||'ask';S.food={days:{}};const f=foodState();
  for(let i=o.days||120;i>=1;i--)if(!(o.skip||[]).includes(i))f.days[dAgo(i)]={items:[{id:'a'+i,n:'Обед',t:'13:00',kcal:Math.round(k*.6),p:90,f:40,c:100},{id:'b'+i,n:'Ужин',t:'19:00',kcal:k-Math.round(k*.6),p:60,f:30,c:90}],water:0};
  S.meas=[];for(let i=o.days||120;i>=0;i-=3)S.meas.push(Object.assign({date:dAgo(i),weight:+(w+(o.wk||0)*(i/7)).toFixed(2)},fat==null?{}:{fat}));S.habits={custom:[],days:{},since:dAgo(o.days||120)};
  if(o.ad)f.adapt=Object.assign({ts:1,seen:1,goal:S.profile.goal},o.ad,{kd:dAgo(o.ad.kd),d:dAgo(o.ad.d)});save();saveFlush()},[p,w,fat,k,o]);
 await test('6.29: норма калорий после обновления та же, прошлые дни не становятся перебором',async pg=>{
  /* нормы, которые эти люди видели в 6.25 */
  const P=[[{sex:'m',height:180,age:40},118,41,2650],[{sex:'m',height:178,age:38},102,34,2350],[{sex:'f',height:165,age:45},95,46,1650],[{sex:'m',height:180,age:28,goal:'muscle'},78,13,2850]];
  for(const [p,w,fat,k] of P){await man(pg,p,w,fat,k);const r=await ev(pg,()=>{const p=S.profile,w=curWeight(),b=Math.round(p.sex==='f'?864.6+w*10.2036-p.height*.39336-p.age*6.204:877.8+w*14.916-p.height*.726-p.age*8.976),m=Math.round(foodBmr()),
    B=p.goal==='muscle'?Math.max(b,m):b,was=Math.round((p.goal==='muscle'?B*1.4+250:Math.max(B,B*1.4-450))/50)*50;
    return{was,now:foodGoals().kcal,j:S.norms['0'].k,over:habAll().filter(d=>d.bad.some(b=>b.k==='over')).length,b,burn:dayBurn(dAgo(3)).bmr}});
   ok(r.now===r.was&&r.j===r.was,'норма другая: '+J([p,w,fat])+J(r));ok(r.over===0,'дни по норме стали перебором: '+J(r));ok(r.burn===r.b,'расход прошлых дней пересчитан: '+J(r))}
  /* подсказка не обещает того, чего в формуле нет */
  await ev(pg,()=>{S.health={on:true,last:Date.now(),steps:[{d:today(),v:4000,km:3}],hr:[],sleep:[]};save()});const t=await ev(pg,()=>healthReport().cards.map(c=>c.tips.join(' ')).join(' '));ok(/весу, росту, возрасту и полу/.test(t)&&!/по составу тела/.test(t),'подпись обмена: '+t.slice(0,300))});

 await test('6.29: полный дневник идёт в норму и в план, даже если расход чуть выше основного обмена',async pg=>{
  await man(pg,{sex:'m',height:183,age:40},118,41,2237,{days:24,wk:.05});
  const go=async()=>{await ev(pg,()=>{S.settings.goalWeight=100;S.settings.wplan={from:dAgo(21),w0:118.2,pace:'soft',rate:.5,goal:100,dir:-1};save();openGoal()});return(await pg.innerText('#gol')).replace(/\s/g,' ')};
  let r=await ev(pg,()=>{const r=fadCalc(),K=glKcal(.5);return{why:r.why||'',n:r.n,avg:r.avg,tdee:r.tdee,K}});ok(!r.why&&r.n===21&&r.avg===2237&&r.K.td===r.tdee&&r.K.src==='данные'&&r.K.k<r.avg-50,'полный дневник отброшен: '+J(r));
  let t=await go();ok(/по твоим записям еды и веса/.test(t)&&!/после 10 дней/.test(t),'подпись: '+t.slice(-500));
  /* записан каждый второй день: такому низкому расходу не верим и говорим почему */
  await man(pg,{sex:'m',height:183,age:40},118,41,2237,{days:24,wk:.05,skip:[2,4,6,8,10,12,14,16]});r=await ev(pg,()=>[fadCalc().why,glKcal(.5).src]);ok(J(r)==='["odd","формула"]','неполный дневник: '+J(r));t=await go();ok(/расчёт по записям вышел странным/.test(t)&&!/после 10 дней/.test(t),'причина: '+t.slice(-500));
  /* записей еды хватает, взвешиваний нет */
  await man(pg,{sex:'m',height:183,age:40},118,41,2237,{days:24});await ev(pg,()=>{S.meas=S.meas.slice(-1);save()});t=await go();ok(/после 4 взвешиваний/.test(t),'нет взвешиваний: '+t.slice(-500))});

 await test('6.29: принятая норма не прыгает к формуле, если записи есть, а расчёт вышел странным',async pg=>{
  const W={sex:'f',height:160,age:62,goal:'keep'},st=()=>ev(pg,()=>{renderFood();const a={k:foodGoals().kcal,b:fadBase(),A:foodState().adapt,tip:($('fadTip')||{}).innerText||''};foodGoalsSheet();a.t=$('fadTx').innerText;closeSheet();return a});
  /* полный дневник: обычный пересчёт, как раньше */
  await man(pg,W,55,null,1227,{days:24,mode:'auto',ad:{kcal:1350,kd:36,d:8}});await ev(pg,()=>{FD=today();FT='today';show('eat')});let r=await st();ok(r.k===1250&&!r.A.off&&!/не хватало/.test(r.t),'полный дневник: '+J(r));
  /* дневник с пропусками: к формуле шагом 150, причина названа верно */
  const skip=[2,4,6,8,10,12,14,16];await man(pg,W,55,null,1227,{days:24,skip,mode:'auto',ad:{kcal:1200,kd:36,d:8}});await ev(pg,()=>{FD=today();FT='today'});r=await st();
  ok(r.b>=1450&&r.k===1350&&r.A.from===1200&&!r.A.off,'прыжок нормы: '+J(r));ok(/ближе к расчёту по профилю/.test(r.tip)&&/странным/.test(r.t)&&/понемногу/.test(r.t)&&!/не хватало/.test(r.t),'объяснение: '+J(r));
  /* режим «Предлагать»: без согласия не меняем */
  await man(pg,W,55,null,1227,{days:24,skip,ad:{kcal:1200,kd:36,d:8}});await ev(pg,()=>{FD=today();FT='today'});r=await st();ok(r.k===1200&&r.A.sug===1350&&/предлагаю норму 1/.test(r.tip)&&/действует норма/.test(r.t),'без согласия: '+J(r));
  /* записей правда нет: норма по формуле, и об этом сказано */
  await man(pg,W,55,null,1227,{days:4,ad:{kcal:1200,kd:36,d:8}});await ev(pg,()=>{FD=today();FT='today'});r=await st();ok(r.k===r.b&&r.A.off===1200&&/не хватало/.test(r.t),'записей нет: '+J(r))});

 /* ---------- сон ---------- */
 await test('6.29: вечерний дневной сон не становится всей следующей ночью',async pg=>{
  const r=await ev(pg,()=>{const D=today(),Y=dAgo(1),P=dAgo(2),s=(a,b)=>({startDate:new Date(a).toISOString(),endDate:new Date(b).toISOString(),value:(Date.parse(b)-Date.parse(a))/6e4,sourceName:'b'}),v=L=>hcParseSleep(L).map(n=>[n.d===D?'D':n.d===Y?'Y':n.d,n.min,n.nap||0]),
    N=s(P+'T23:00',Y+'T07:00'),nap=s(Y+'T18:30',Y+'T20:00'),o={};
   o.wait=v([N,nap]);o.full=v([N,nap,s(Y+'T23:30',D+'T07:00')]);o.split=v([N,s(Y+'T21:30',Y+'T23:00'),s(D+'T02:30',D+'T07:30')]);o.only=v([nap]);o.long=v([N,s(Y+'T19:00',Y+'T23:50')]);
   S.meas=[];S.hist=[];S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:hcParseSleep([N,nap])};save();const R=healthReport();o.ready=R.ready?R.ready.v:null;o.arc=hcArc().sl[D]||0;o.arcY=hcArc().sl[Y];return o});
  ok(J(r.wait)==='[["Y",570,90]]','ночь ещё не пришла: '+J(r));ok(r.arc===0&&r.arcY===570,'архив: '+J(r));ok(r.ready===null||r.ready>60,'готовность по дневному сну: '+J(r));
  ok(J(r.full)==='[["Y",570,90],["D",450,0]]','ночь пришла: '+J(r.full));ok(J(r.split)==='[["Y",480,0],["D",390,90]]','разбитая ночь: '+J(r.split));
  ok(J(r.only)==='[]','один дневной сон выдан за ночь: '+J(r.only));ok(J(r.long)==='[["Y",480,0],["D",290,0]]','длинный сон с вечера: '+J(r.long))});
};
