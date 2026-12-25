/* 6.33: новые упражнения, растяжка (t:'stretch'), спорт и занятия (t:'act'), вторая волна продуктов */
export default async({test,ok,ev,fs,path,ROOT})=>{
const J=JSON.stringify;

await test('6.33: у каждого нового упражнения и растяжки своя анимация и кадр, данные без ошибок',async pg=>{
 const r=await ev(pg,()=>({n:LIB_NEW.length,act:LIB_NEW.filter(e=>e.t==='act').length,st:LIB_NEW.filter(e=>e.t==='stretch').length,noAni:LIB_NEW.filter(e=>e.t!=='act'&&!EX_ANI.has(e.id)).map(e=>e.id),ani:LIB_NEW.filter(e=>e.t!=='act').map(e=>e.id),
  bad:LIB_NEW.filter(e=>!e.n||!e.tips.length||e.tips.concat(e.bad).some(t=>/[<>—]/.test(t))||e.m.concat(e.m2).some(m=>!MUS[m])||e.eq.some(q=>!EQUIP[q])||!TYPES[e.t]||(e.t==='act'&&!(e.met>=2&&e.met<=10&&e.ic&&e.k==='cardio'))||(e.t==='stretch'&&e.k!=='time')).map(e=>e.id),
  dup:allEx().map(e=>e.n.toLowerCase().replace(/ё/g,'е')).filter((n,i,A)=>A.indexOf(n)!==i),fig:LIB_NEW.filter(e=>e.t!=='act'&&/<svg/.test(thumb(e))).length}));
 ok(r.n===115&&r.act===30&&r.st===21,'сколько: '+J([r.n,r.act,r.st]));ok(!r.bad.length&&!r.dup.length&&!r.fig,J([r.bad,r.dup,r.fig]));ok(!r.noAni.length,'нет в EX_ANI: '+r.noAni.join(' '));
 const no=r.ani.filter(i=>!fs.existsSync(path.join(ROOT,'app/img/an',i+'.webp'))||!fs.existsSync(path.join(ROOT,'app/img/at',i+'.webp')));ok(!no.length,'нет картинки: '+no.join(' '))});

await test('6.33: растяжка, занятия и упражнения «по желанию» не попадают в автоплан, замены и подборку на свежие мышцы',async pg=>{
 const r=await ev(pg,()=>{const bad=new Set(),seen=new Set();for(const eq of[['none'],['none','db','bench'],EQ_GYM.concat('none')])for(const lv of[1,2,3])for(const freq of[2,4,6])for(const goal of['lose','strength'])for(const seed of[1,2,3]){S.profile.equip=eq.slice();planBuild({goal,freq,days:null,dur:75,lv,focus:'all',cardio:'after',seed}).forEach(d=>d.c.items.forEach(i=>{seen.add(i.ex);const E=EX(i.ex);if(E.t==='stretch'||E.t==='act'||NO_PLAN.has(i.ex))bad.add(i.ex)}))}
  S.profile.equip=EQ_GYM.concat('none');const al=['pushup','plank','squat'].flatMap(i=>exAltsMix(EX(i)).concat(exAlts(EX(i)))).filter(e=>e.t==='stretch'||e.t==='act').map(e=>e.id),sa=exAlts(EX('s_hams')),aa=exAlts(EX('a_football'));
  return{bad:[...bad],n:seen.size,nw:[...seen].filter(i=>/^n_/.test(i)).length,al,sa:sa.map(e=>e.t),aa:aa.map(e=>e.t),it:newItem('s_child')}});
 ok(!r.bad.length&&r.n>40&&r.nw>3,J(r));ok(!r.al.length&&r.sa.length&&r.sa.every(t=>t==='stretch')&&!r.aa.length,J(r));ok(r.it.sets===2&&r.it.reps===30&&r.it.rest===10,J(r.it))});

await test('6.33: растяжка не утомляет мышцы и не идёт в подходы за неделю, занятие утомляет в меру',async pg=>{
 const r=await ev(pg,()=>{const at=(ex)=>{S.hist=[{id:'q',date:today(),ts:Date.now()-36e5,title:'т',dur:1800,ex}];return recovery()};const z=at([{id:'s_hams',kind:'time',sets:[{reps:30},{reps:30},{reps:30},{reps:30},{reps:30},{reps:30}]}]),v=stSets(today(),today()).n,f=at([{id:'a_football',kind:'cardio',sets:[{reps:90}]}]),y=at([{id:'a_yoga',kind:'cardio',sets:[{reps:60}]}]);return{h:z.hams,v,f:f.quads,y:y.abs}});
 ok(r.h===100&&r.v===0,J(r));ok(r.f<75&&r.f>30&&r.y>r.f&&r.y<100,J(r))});

await test('6.33: расход занятия по его MET и оценке, шаги прогулки второй раз не считаются',async pg=>{
 const r=await ev(pg,()=>{S.meas=[{date:today(),weight:80}];S.health.on=true;const k=(id,m,rate)=>kcalEst({date:today(),dur:m*60,ex:[{id,kind:'cardio',rate,sets:[{reps:m}]}]});
  const hc=hcState();hc.steps=[{d:today(),v:9500}];S.hist=[];const b0=dayBurn(today());S.hist=[{id:'w',date:today(),ts:Date.now()-1e6,title:'Прогулка',dur:3600,log:1,ex:[{id:'a_walk',kind:'cardio',rate:6,sets:[{reps:60}]}]}];const b1=dayBurn(today());S.hist[0].ex[0].id='a_swim';const b2=dayBurn(today());
  const pt=(id,rate)=>{S.hist=[{id:'w',date:today(),ts:Date.now()-1e6,dur:3600,ex:[{id,kind:'cardio',rate,sets:[{reps:60}]}]}];return loadDay(today())};
  return{sw:k('a_swim',60),sh:k('a_swim',60,9),sl:k('a_swim',60,3),yo:k('a_yoga',60,6),run:k('x_m_run',60),b0,b1,b2,py:pt('a_yoga',6),pw:pt('a_walk',6),pf:pt('a_football',6)}});
 ok(r.sw===464&&r.sh===557&&r.sl===371&&r.yo===184&&r.run===560,J(r));
 ok(r.b0.steps===380&&r.b1.steps===152&&r.b1.wo===280,'шаги прогулки: '+J([r.b0,r.b1]));ok(r.b2.steps>350,'плавание шаги не трогает: '+J(r.b2));ok(r.py===0&&r.pw===40&&r.pf===80,'баллы: '+J([r.py,r.pw,r.pf]))});

await test('6.33: «+», «Спорт»: поиск, время, оценка, запись за вчера, свои занятия сверху',async pg=>{
 await ev(pg,()=>{S.hist=[];S.meas=[{date:today(),weight:80}];show('home');qaOpen()});await pg.click('[data-qa=act]');
 await pg.fill('#acQ','щщщ');ok((await pg.innerText('#acG')).includes('Такого занятия нет'),'пусто');await pg.fill('#acQ','бассейн');ok(await pg.locator('#acG [data-ac]').first().getAttribute('data-ac')==='a_swim','поиск');await pg.click('[data-ac=a_swim]');
 await pg.fill('#acM','0');await pg.click('#acOk');ok(await ev(pg,()=>S.hist.length)===0,'ноль минут записался');await pg.fill('#acM','40');await pg.click('[data-am="5"]');await pg.click('[data-ar="9"]');ok((await pg.innerText('#acK')).includes('418'),await pg.innerText('#acK'));
 await pg.fill('#acD',await ev(pg,()=>dAgo(1)));await pg.fill('#acT','19:30');await pg.click('#acOk');
 const h=await ev(pg,()=>({h:S.hist[0],n:S.hist.length,y:dAgo(1),hm:new Date(S.hist[0].ts).getHours()+':'+new Date(S.hist[0].ts).getMinutes()}));ok(h.n===1&&h.h.date===h.y&&h.hm==='19:30'&&h.h.ex[0].sets[0].reps===45&&h.h.ex[0].rate===9&&h.h.kcal===418&&h.h.dur===2700&&h.h.log===1,J(h));
 await ev(pg,()=>actOpen());ok(await pg.locator('#acG [data-ac]').first().getAttribute('data-ac')==='a_swim','своё не сверху');
 await ev(pg,()=>{closeSheet();openEx('a_yoga')});ok(!await pg.locator('#exStart').count()&&!(await pg.locator('#exAnim svg').count()),'карточка');await pg.click('#exAct');ok((await pg.innerText('#sheetIn')).includes('Йога'),'из карточки')});

await test('6.33: ограничения: колени, беременность и месяцы после родов видят новые упражнения и занятия',async pg=>{
 const r=await ev(pg,()=>{const L=id=>invLimit(EX(id)).join();S.med.limits=['knee'];const k=[L('a_football'),L('n_wall_sit'),L('a_swim')];S.med.limits=[];S.profile.sex='f';const c=cycSet();c.mode='preg';c.due=dAgo(-140);const p=[L('s_vacuum'),L('a_hockey'),L('a_walk'),L('a_yoga'),L('s_kegel'),L('s_figure4')];c.mode='post';c.birth=dAgo(20);const q=[L('a_walk'),L('s_kegel'),L('s_breath'),L('n_wall_sit')];c.birth=dAgo(60);const w=[L('s_vacuum'),L('n_wall_sit'),L('a_football')];return{k,p,q,w}});
 ok(r.k[0]&&r.k[1]&&!r.k[2],J(r.k));ok(r.p[0]&&r.p[1]&&!r.p[2]&&!r.p[3]&&!r.p[4]&&r.p[5],'беременность '+J(r.p));ok(!r.q[0]&&!r.q[1]&&!r.q[2]&&r.q[3],'20 дней '+J(r.q));ok(r.w[0]&&!r.w[1]&&r.w[2],'60 дней '+J(r.w))});

await test('6.33: каталог с сервера сохраняет расход, шаги и значок занятия, мусор отбрасывает',async pg=>{
 const r=await ev(pg,()=>{const a=EX('a_walk');return[catCleanEx(a),catCleanEx(Object.assign({},a,{met:99,spm:-4,ic:'<b>'})),catCleanEx(Object.assign({},EX('s_child')))]});ok(r[0].met===3.5&&r[0].spm===95&&r[0].ic==='🚶'&&r[0].t==='act',J(r[0]));ok(r[1].met===undefined&&r[1].spm===undefined&&r[1].ic===undefined,J(r[1]));ok(r[2].t==='stretch'&&r[2].k==='time',J(r[2]))});

await test('6.33: вторая волна продуктов: числа сходятся, напитки и сладкое узнаются',async pg=>{
 const r=await ev(pg,()=>{const N=n=>FOOD_DB.find(x=>x.n===n);return{n:FOOD_DB.length,bad:FOOD_DB.slice(542).filter(x=>{const e=4*x.p+9*x.f+4*x.c;return e>x.k*1.08+8}).map(x=>x.n),dr:['Кумыс','Матча латте','Цикорий','Горячий шоколад','Молоко козье'].filter(n=>!foodIsDrink(n)),sw:['Эклер','Тирамису','Чурчхела'].filter(n=>!hbAuto(n).includes('sweet')),ch:hbAuto('Печёночный торт'),q:['хинкал','кимчи','боржок','чиа','казы','песто'].map(q=>(foodFind(q)[0]||{}).n),per:foodPer('Карп')}});
 ok(r.n===739&&!r.bad.length,J([r.n,r.bad]));ok(!r.dr.length&&!r.sw.length&&!r.ch.includes('sweet')&&r.per===' сырого',J(r));ok(r.q[1]==='Кимчи'&&r.q[3]==='Семена чиа'&&r.q[5]==='Соус песто',J(r.q))});

await test('6.33: ограничения по здоровью: нужное помечено, слово внутри другого слова не считается',async pg=>{
 const r=await ev(pg,()=>{const f=(k,ids)=>{S.med.limits=[k];return ids.filter(i=>invLimit(EX(i)).length)};const o={bp:f('bp',['n_press_wide','n_pike_push','n_thruster_bb','a_aerobics']),sh:f('shoulder',['n_press_seated','s_leg_swing','n_thruster_bb','n_press_neck']),jo:f('joints',['a_ski','x_m_run']),bk:f('back',['s_cat_cow','s_child','n_bird_dog','n_hyper_weight','x_m_hyper']),nk:f('neck',['s_neck']),hr:f('heart',['a_tennis','a_hike'])};S.med.limits=[];S.settings.noJump=true;o.nj=['n_wall_push','a_football','pushup'].filter(i=>invLimit(EX(i)).length);delete S.settings.noJump;return o});
 ok(J(r)===J({bp:['n_pike_push','n_thruster_bb','a_aerobics'],sh:['n_thruster_bb','n_press_neck'],jo:['x_m_run'],bk:['n_hyper_weight','x_m_hyper'],nk:['s_neck'],hr:['a_tennis','a_hike'],nj:['a_football','pushup']}),J(r))});

await test('6.33: растяжка не идёт в цель недели как силовая, считает свои калории, без рекордов, программа её не меняет',async pg=>{
 const r=await ev(pg,()=>{S.meas=[{date:today(),weight:80}];S.week={};const h={id:'z',date:today(),ts:Date.now(),dur:900,ex:[{id:'s_hams',kind:'time',sets:[{reps:30},{reps:30}]}]};S.cx=[{id:'c1',name:'Силовая',items:[newItem('squat'),newItem('s_hams')]},{id:'c2',name:'Р',items:[newItem('s_hams')]}];S.week={0:'c1'};const k=kcalEst(h);S.hist=[h];
  return{cnt:woCounts(h),pl:woCounts(Object.assign({},h,{cx:'c1'})),k,any:exPrev('s_hams').any,ad:['i','r','s','L'].map(q=>J2(pgAdapt(S.cx[0],q,{}))),sets:coSets(S.cx[0].items,CO_LEGS),v:newItem('s_vacuum'),hs:newItem('n_handstand').reps,w:wmStr([{id:'s_hams',kind:'time'}]).length};function J2(L){const i=L[1];return[i.sets,i.reps,i.rest].join()}});
 ok(!r.cnt&&r.pl,'цель недели '+J([r.cnt,r.pl]));ok(r.k===46&&!r.any&&r.w===0,J(r));ok(r.ad.every(x=>x==='2,30,10'),'программа '+J(r.ad));ok(r.sets===3&&r.v.reps===15&&r.v.sets===3&&r.hs===20,J(r))});

await test('6.33: поправил минуты занятия: длительность и калории идут следом',async pg=>{
 await ev(pg,()=>{S.meas=[{date:today(),weight:80}];S.hist=[{id:'y1',date:today(),ts:Date.now()-1e6,title:'Йога',log:1,dur:3600,kcal:184,ex:[{id:'a_yoga',kind:'cardio',target:60,full:true,rate:6,sets:[{reps:60,w:0}]}]}];save();editHist(0)});
 const h=await ev(pg,()=>{$('heM0').value=30;$('heOk').click();return S.hist[0]});ok(h.dur===1800&&h.kcal===92&&h.ex[0].rate===6,J(h))});

await test('6.33: поиск: «чудо», «кожа», «печень», «сироп», «ролик» ведут куда надо; бег и велосипед есть в «Спорте»',async pg=>{
 const r=await ev(pg,()=>{const F=q=>(foodFind(q)[0]||{}).n,E=q=>(libFilter(allEx(),{q,t:[],eq:[],m:[]})[0]||{}).n;return{f:['чудо творожок','печень','белый шоколад','пити','чуду','коже','растительное молоко'].map(F),dish:foodIsDish('Курица с кожей запечённая'),no:['сироп','пудинг','вяленое мясо'].map(q=>{const x=foodFind(q);return x.soft?'':(x[0]||{}).n||''}),e:['ролик','степпер','ролики'].map(E),a:['бег','велосипед','прогулка'].map(q=>(actList(q)[0]||{}).id)}});
 ok(J(r.f)===J(['Творожок фруктовый','Печень говяжья тушёная','Шоколад белый','Суп из нута с мясом','Чуду с мясом','Наурыз-коже','Молоко овсяное'])&&!r.dish,J(r));ok(!/Желе/.test(r.no[1])&&!/Суджук/.test(r.no[2]),J(r.no));ok(/ролик/i.test(r.e[0])&&!/Ролики и/.test(r.e[0])&&r.e[2]==='Ролики и самокат'&&!/Аэробика/.test(r.e[1]),J(r.e));ok(J(r.a)===J(['x_trail_running_walking','x_bicycling','a_walk']),J(r.a))});

await test('6.33: советы «Как исправить» к растяжке и висам не говорят про вес и блины под пятками',async pg=>{
 const r=await ev(pg,()=>allEx().filter(e=>e.t==='stretch'||['n_hang','n_lsit','n_high_plank','n_handstand'].includes(e.id)).flatMap(e=>e.bad.map(b=>e.id+': '+hintFix(b,e))).filter(t=>/ вес|блин|снаряд/i.test(t)));ok(!r.length,J(r))});

await test('6.33: дефицит калорий сам не ставится до 18 лет, в беременность и после родов; выпады в ходьбе после родов помечены',async pg=>{
 const r=await ev(pg,()=>{S.meas=[{date:today(),weight:70}];Object.assign(S.profile,{goal:'lose',age:30,height:170,sex:'f'});const k=()=>foodAuto().kcal,o={a:k()};S.profile.age=16;o.t=k();S.profile.goal='keep';o.tk=k();S.profile.goal='lose';S.profile.age=30;const c=cycSet();c.mode='preg';c.due=dAgo(-100);o.p=k();c.mode='post';c.birth=dAgo(20);o.b=k();o.l=invLimit(EX('x_bodyweight_walking_lunge')).join();o.w=invLimit(EX('walk')).join();c.birth=dAgo(200);o.z=k();S.profile.goal='keep';o.keep=k();
  o.pg=[pgWhoOf({profile:{sex:'f'},settings:{cyc:{mode:'preg'}}},today()).off,pgWhoOf({profile:{sex:'f'},settings:{cyc:{mode:'post'}}},today()).off,pgWhoOf({profile:{sex:'f'},settings:{cyc:{}}},today()).off];return o});
 ok(r.t===r.tk&&r.p===r.keep&&r.b===r.keep&&r.a<r.keep-300&&r.z===r.a,J(r));ok(r.l==='После родов'&&!r.w,J(r));ok(J(r.pg)==='[true,true,false]',J(r.pg))});
};
