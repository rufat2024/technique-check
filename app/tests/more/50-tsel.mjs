/* Цель по упражнению с прогнозом: расчёт, карточка и окно, итог тренировки, обмен между телефонами, осторожность, список в «Анализе» */
export default async({test,ok,ev,real})=>{
const J=JSON.stringify,flat=s=>String(s).replace(/\u00a0/g,' ').replace(/\u2060/g,'');
/* среда 23.12.2026, опытный. EG.wo(id,[[дней назад,повторы,вес,ещё]]) добавляет тренировки, EG.goal — цель, EG.calc — расчёт */
const page=async o=>{const pg=await real({at:'2026-12-23T10:00:00',demo:1,...o});await ev(pg,()=>{window.T_NOASK=true;window.checkAch=()=>{};S.profile.lv=2;S.profile.age=36;S.settings.warm=S.settings.cool=false;S.hist=[];
 window.EG={wo(id,L,k){L.forEach(([b,r,w,x])=>{const h={id:'h'+id+b,date:dAgo(b),ts:Date.now()-b*864e5,title:'Т',dur:2400,ex:[Object.assign({id,kind:k||'reps',target:r,sets:[{reps:r,w:w||0}]},x&&x.e)]};Object.assign(h,x&&x.h);S.hist.push(h)});S.hist.sort((a,b)=>a.ts-b.ts);save()},
  /* n тренировок раз в step дней, последняя вчера; f(недели от начала, номер) → [повторы, вес] */
  line(id,n,step,f,k){EG.wo(id,[...Array(n)].map((_,i)=>[1+(n-1-i)*step,...f(i*step/7,i)]),k)},
  goal(ex,k,w,r,x){const g=Object.assign({id:'g'+S.exg.length+ex,ex,k,w,r,at:dAgo(30),by:'',ts:S.exg.length+1},x);S.exg.push(g);save();return g},calc:g=>egCalc(g,egCtx(EX(g.ex))),
  reset(){S.hist=[];S.exg=[];save()},async train(id,reps,w){const i=newItem(id);i.sets=1;i.reps=reps;i.w=w;await startItems('Т',[i],null);const s=S.active.ex[0].sets[0];s.reps=reps;s.w=w;s.done=true;S.active.start-=30*6e4;await finishWorkout();await new Promise(r=>setTimeout(r,500));return S.hist[S.hist.length-1]}}});return pg};
const card=pg=>ev(pg,()=>{const c=$('exGoal');return c?c.innerText:''}).then(flat);

await test('Цель: прогноз по тренду даёт от и до, не верит опечаткам, облегчённым и лёгким тренировкам, рост считает затухающим',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={},up=w=>[5,80+Math.round(w*.8/1.25)*1.25],run=(n,f,g)=>{EG.reset();f();const R=EG.calc(EG.goal('x_barbell_full_squat','w',100,5,g));o[n]={st:R.st,lo:R.lo,hi:R.hi,cur:R.cur&&+(R.cur/egF(5)).toFixed(1),dl:R.dl,cut:R.cut,dn:R.dn,W:R.W.length,fast:R.fast,b:R.b/R.cur}},E='x_barbell_full_squat',L=()=>EG.line(E,24,3.5|0||3,up);
  run('up',L);run('typo',()=>{L();S.hist[20].ex[0].sets[0].w=8;S.hist[10].ex[0].sets[0].w=850});
  run('light',()=>{L();EG.wo(E,[[2,5,60,{e:{soft:1}}],[5,5,60,{e:{low:1}}],[8,5,60,{e:{back:1}}],[11,5,60]])});
  run('flat',()=>EG.line(E,20,4,()=>[5,90]));run('stall',()=>EG.line(E,20,4,w=>[5,w<5?80+w*2:90]));run('down',()=>EG.line(E,20,4,w=>[5,100-w*1.5]),{w:110});
  run('few',()=>EG.line(E,6,3,up));run('none',()=>{});run('old',()=>EG.wo(E,[[70,5,80],[60,5,82],[50,5,84],[45,5,86],[40,5,88]]));
  run('gap',()=>EG.wo(E,[[80,5,80],[73,5,82],[66,5,84],[59,5,86],[14,5,80],[7,5,82],[1,5,84]]));
  run('jump',()=>EG.line(E,24,3,(w,i)=>[5,i<12?40+w*.5:80+(w-5)]));run('fast',()=>EG.line(E,24,3,w=>[5,50+w*3]));run('far',()=>EG.line(E,20,4,w=>[5,80+w*.8]),{w:200});run('near',()=>EG.line(E,20,4,w=>[8,90+w*.5]));
  run('late',L,{by:dShift(today(),21)});run('okd',L,{by:dShift(today(),400)});run('past',L,{by:dAgo(2)});run('ages',()=>EG.line(E,20,4,w=>[5,80+w*.8]),{w:135,by:'2099-01-01'});run('open',()=>EG.line(E,20,4,(w,i)=>[5,80+Math.floor(i/5)*2.5]),{w:110,by:'2050-01-01'});
  /* неделя программы: силу берём по комплексу, а не по числам недели */run('prog',()=>{L();S.hist.slice(-4).forEach(h=>{const s=h.ex[0].sets[0],w=s.w;h.ex[0].pg={k:'v',s:1,r:5,w,n:[1,7,w-10]};s.reps=7;s.w=w-10})});
  const w=n=>egWk(n,1);o.decel=[w(10)/10,w(20)/20,w(40)/40];o.back=Math.abs(egGain(1,egWk(30,1))-30);return o});
 ok(r.up.st==='go'&&r.up.lo>=8&&r.up.hi>r.up.lo&&r.up.hi<=52&&Math.abs(r.up.cur-88)<2,'рост: '+J(r.up));
 ok(r.typo.st==='go'&&Math.abs(r.typo.lo-r.up.lo)<=3&&Math.abs(r.typo.cur-r.up.cur)<1.5,'опечатки: '+J([r.typo,r.up]));ok(r.light.st==='go'&&Math.abs(r.light.lo-r.up.lo)<=2,'лёгкие: '+J(r.light));
 ok(r.flat.st==='flat'&&!r.flat.lo&&r.stall.st==='flat','стоит: '+J([r.flat,r.stall]));ok(r.down.st==='flat'&&r.down.dn===1,'падает: '+J(r.down));ok(r.few.st==='few'&&r.few.W===3&&r.none.st==='none'&&r.old.st==='old','мало: '+J([r.few,r.none,r.old]));
 ok(r.gap.st==='few'&&r.gap.cut==='gap'&&r.gap.W===3,'перерыв: '+J(r.gap));ok(r.jump.cut==='jump'&&r.jump.b<.03,'смена снаряда: '+J(r.jump));ok(r.fast.st==='go'&&r.fast.fast===1&&r.fast.lo>=8,'потолок темпа: '+J(r.fast));
 ok(r.far.st==='far'&&r.near.st==='near',J([r.far,r.near]));ok(r.late.dl==='late'&&r.okd.dl==='ok'&&r.past.dl==='past'&&r.ages.st==='far'&&r.ages.dl==='ok'&&r.open.dl==='ok','срок: '+J([r.late,r.okd,r.past,r.ages,r.open]));ok(r.prog.st==='go'&&Math.abs(r.prog.cur-r.up.cur)<1,'программа: '+J(r.prog));
 ok(r.decel[0]>1&&r.decel[1]>r.decel[0]&&r.decel[2]>r.decel[1]&&r.back<1e-6,'затухание: '+J(r.decel))});

await test('Цель: ставится в карточке упражнения, окно проверяет числа и сразу говорит про срок, правка и удаление с возвратом',async()=>{const pg=await page();
 await ev(pg,()=>{EG.line('bench',20,4,w=>[10,16+Math.floor(w/2)]);openEx('bench')});ok((await card(pg)).includes('Поставить цель'),'нет кнопки');
 await pg.click('#exGoal');await pg.waitForSelector('#egOk');const g0=await ev(pg,()=>[+$('egW').value,+$('egR').value]);ok(g0[0]>21&&g0[0]<=25&&g0[1]===10,'предложенная ступенька: '+g0);ok((await pg.innerText('#sheetIn')).includes('вес одной гантели'),'гантели');
 await pg.fill('#egW','18');ok((await pg.innerText('#egPv')).includes('уже сделано'),'сделанное: '+await pg.innerText('#egPv'));await pg.click('#egOk');ok(await ev(pg,()=>S.exg.length)===0,'сохранилось сделанное');
 await pg.fill('#egW','900');await pg.click('#egOk');ok(await ev(pg,()=>S.exg.length)===0,'900 кг');
 await pg.fill('#egW','26');const pv=flat(await pg.innerText('#egPv'));ok(/Сейчас примерно [\d,]+ кг × 10/.test(pv)&&/При таком темпе/.test(pv),'подсказка: '+pv);
 await pg.fill('#egBy','2027-01-27');ok(/вряд ли успеть/.test(await pg.innerText('#egPv'))&&await pg.isVisible('#egTake'),'резкая для срока: '+await pg.innerText('#egPv'));await pg.click('#egTake');const st=await ev(pg,()=>+$('egW').value);ok(st>=19&&st<26,'ступенька '+st);
 await pg.fill('#egW','26');await pg.fill('#egBy','');await pg.click('#egOk');await pg.waitForTimeout(200);let t=await card(pg);ok(t.includes('Цель: 26 кг × 10')&&/сейчас ~\d/.test(t)&&/При таком темпе/.test(t),'карточка: '+t);
 const ch=await ev(pg,()=>{const s=document.querySelector('#exGoal svg');return[s.querySelectorAll('[data-egp]').length,s.getAttribute('aria-label')]});ok(ch[0]===20&&/цель 26/.test(flat(ch[1])),'график: '+J(ch));await pg.locator('#exGoal [data-egp]').last().dispatchEvent('click');ok(/^22\.12: 10|^22\.12: \d+ кг × 10/.test(flat(await pg.innerText('.egpv'))),'точка: '+await pg.innerText('.egpv'));
 await pg.click('#exGoal [data-eg=edit]');await pg.fill('#egR','12');await pg.click('#egOk');ok(await ev(pg,()=>S.exg.length===1&&S.exg[0].r===12&&S.exg[0].at===today()),'правка');
 await pg.click('#exGoal [data-eg=edit]');await pg.click('#egDel');ok(await ev(pg,()=>S.exg.length===0&&Object.keys(S.tomb).some(k=>k.startsWith('eg:'))),'не удалилась');ok((await card(pg)).includes('Поставить цель'),'карточка после удаления');
 await pg.click('#tsAct');ok(await ev(pg,()=>{saveFlush();return S.exg.length===1&&!Object.keys(S.tomb).some(k=>k.startsWith('eg:'))}),'не вернулась');
 /* время, свой вес, гравитрон, кардио */
 const k=await ev(pg,()=>{closeSheet();const as=allEx().find(isAsst),o={as:as.id};EG.line('plank',10,7,w=>[40+Math.round(w)*3,0],'time');EG.line('pushup',10,7,w=>[10+Math.round(w),0]);EG.line(as.id,12,6,w=>[8,-40+Math.floor(w/3)*5]);for(const id of ['plank','pushup',as.id]){egSheet(id);o[id]=[$('egW')?+$('egW').value:null,+$('egR').value,!!$('egK'),$('egPv').textContent];$('egOk').click()}openEx('bike');o.bike=!!$('exGoal');o.g=S.exg.slice(1).map(g=>[g.k,g.w,g.r]);o.t=S.exg.slice(1).map(egT);return o});
 ok(k.plank[0]===null&&k.plank[1]>67&&!k.plank[2],'планка: '+J(k.plank));ok(k.pushup[1]>19&&k.pushup[2],'отжимания: '+J(k.pushup));ok(k[k.as][0]<25&&k[k.as][0]>=0,'гравитрон: '+J(k[k.as]));ok(!k.bike,'цель у велотренажёра');ok(J(k.g.map(x=>x[0]))==='["t","r","a"]'&&k.g[2][1]<=0&&/помощь|без помощи/.test(k.t[2]),J(k.g))});

await test('Цель: взята один раз, в итогах тренировки, уходит в архив; правка истории возвращает её, опечатка названа опечаткой',async()=>{const pg=await page();
 const r=await ev(pg,async()=>{const o={},E='bench';EG.line(E,12,6,w=>[10,16+Math.floor(w/3)]);EG.goal(E,'w',22,10);const fin=()=>{const c=$('wfGoal');return c?c.innerText:''};
  await EG.train(E,10,21);o.no=fin();closeSheet();await EG.train(E,9,22);o.almost=fin();closeSheet();const h=await EG.train(E,10,22);o.yes=fin();closeSheet();o.cur=!!egCur(E);await EG.train(E,11,23);o.again=fin();closeSheet();
  openEx(E);o.card=$('exGoal').innerText;o.next=!!document.querySelector('#exGoal [data-eg=new]');closeFull('exd');histView(S.hist.indexOf(h));o.view=fin();closeSheet();
  /* поправили обе записи: цель снова в работе */S.hist.slice(-2).forEach(x=>x.ex[0].sets[0].w=20);save();o.back=!!egCur(E);S.hist=S.hist.filter(x=>x.id!==h.id);save();o.del=!!egCur(E);
  await EG.train(E,10,210);o.odd=fin();closeSheet();const u=EG.goal('curl','w',14,10,{at:today()});EG.wo('curl',[[40,10,15]]);o.before=!!egCur('curl');return o});
 ok(!r.no&&!r.almost,'рано: '+J([r.no,r.almost]));ok(flat(r.yes).includes('Цель взята')&&flat(r.yes).includes('22 кг × 10')&&!r.cur,'не отмечена: '+J(r.yes));ok(!r.again,'второй раз: '+r.again);ok(r.card.includes('взята')&&r.next&&r.view.includes('Цель взята'),'архив: '+J([r.card,r.view]));
 ok(r.back&&r.del,'после правки истории цель не вернулась');ok(/Опечатка/.test(r.odd),'опечатка: '+r.odd);ok(r.before,'подход до постановки цели закрыл её')});

await test('Цель: в тренировке одна короткая строка и только когда уместна',async()=>{const pg=await page();
 const r=await ev(pg,async()=>{const o={},go=async(ex='bench')=>{const i=newItem(ex);i.w=16;await startItems('Т',[i],null);const x=[document.querySelectorAll('#woEg').length,$('woEg')?$('woEg').innerText:''];S.active.light=50;renderWo();x.push(!!$('woEg'));woDrop();return x};EG.line('bench',12,6,()=>[10,16]);o.a=await go();EG.goal('bench','w',22,10);o.b=await go();EG.goal('press','w',30,10);o.p=await go('press');S.med.limits=['shoulder'];o.lim=invLimit(EX('press')).length;o.c=await go('press');return o});
 ok(r.a[0]===0&&r.b[0]===1&&flat(r.b[1]).startsWith('🎯 Цель 22 кг × 10')&&!r.b[2],J(r));ok(r.lim===1&&r.p[0]===1&&r.c[0]===0,'при ограничении: '+J(r))});

await test('Цель: беременность, ограничения, 50+ и до 18 лет: без подталкивания',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={},E='x_barbell_full_squat',T=()=>{openEx(E);const t=$('exGoal')?$('exGoal').innerText:'';closeFull('exd');return t};EG.line(E,24,3,w=>[8,60+w*2]);
  const lo=()=>EG.calc({id:'q',ex:E,k:'w',w:120,r:8,at:dAgo(30),by:''}).lo;o.lo=lo();S.profile.age=55;o.lo50=lo();egSheet(E);o.min=$('egR').dataset.ngr;$('egW').value=100;$('egR').value=3;$('egOk').click();o.n50=S.exg.length;closeSheet();S.profile.age=15;egSheet(E);o.teen=$('egR').dataset.ngr;closeSheet();S.profile.age=30;
  S.med.limits=['knee'];o.kneeNew=T();EG.goal(E,'w',120,8);o.knee=T();egSheet(E);o.sheet=$('sheet').classList.contains('on');S.med.limits=[];
  S.profile.sex='f';S.settings.cyc={mode:'preg',due:dShift(today(),100)};o.preg=T();o.chart=!!document.querySelector('#exGoal svg');S.exg=[];o.pregNew=T();openAna('goals');o.list=$('ana').innerText;return o});
 ok(r.lo50>r.lo*1.2,'темп 50+: '+J([r.lo,r.lo50]));ok(r.min==='5,50'&&r.teen==='5,50'&&r.n50===0,'мало повторов: '+J([r.min,r.teen,r.n50]));ok(!r.kneeNew&&/бережёшь/.test(r.knee)&&!/При таком темпе/.test(r.knee)&&!r.sheet,'колени: '+J([r.kneeNew,r.knee]));
 ok(/самочувствию/.test(r.preg)&&!/темпе|При таком|ступеньк/i.test(r.preg)&&!r.chart&&!r.pregNew,'беременность: '+J([r.preg,r.pregNew]))});

await test('Цель: два телефона складываются, удалённая не возвращается, испорченная чистится, копия и прежняя версия её хранят',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={};EG.line('bench',12,6,()=>[10,16]);EG.goal('bench','w',22,10);EG.goal('curl','w',14,10);saveFlush();const base=clone(forServer()),A=clone(base),B=clone(base),now=Date.now();
  A.exg=A.exg.filter(g=>g.ex!=='curl');A.tomb=Object.assign({},A.tomb,{'eg:g1curl':now+1000});B.exg[0]=Object.assign({},B.exg[0],{w:24,mt:now+2000});B.exg.push({id:'nn',ex:'plank',k:'t',w:0,r:90,at:today(),by:'',ts:9,mt:now});
  const s=m=>m.exg.map(g=>g.id+':'+g.w).sort().join();o.m1=s(mergeAll(A,B,0,[]));o.m2=s(mergeAll(B,A,0,[]));const old=clone(base);delete old.exg;o.old=s(mergeAll(A,old,0,[]))+'|'+s(mergeAll(old,A,0,[]));
  /* две живые цели с разных телефонов: работает последняя */S.exg.push(Object.assign({},S.exg[0],{id:'z2',w:26,ts:50}));o.two=[egCur('bench').id,egRows('bench').map(x=>x.st).join()];
  const J0=clone(forServer());J0.exg=[null,5,{id:'a'},{id:'<b>x',ex:'bench',k:'w',w:'20,5',r:8,at:'2026-12-01'},{id:'b',ex:'bench"><img src=x onerror=1>',k:'r',w:9,r:10,at:'2026-12-01',by:'<i>'},{id:'c',ex:'bench',k:'w',w:-5,r:8,at:'2026-12-01'},{id:'d',ex:'bench',k:'q',w:5,r:8,at:'2026-12-01'},{id:'e',ex:'bench',k:'w',w:5,r:1e9,at:'2026-12-01'},{id:'f',ex:'bench',k:'w',w:5,r:8,at:'вчера'}];
  o.fix=hydrate(clone(J0)).exg.map(g=>[g.id,g.ex,g.w,g.r,g.by]);const N=clone(J0);N.exg='x';o.str=hydrate(N).exg;o.has=DBS.has({exg:[{id:1}]});o.copy=JSON.parse(stateFile()).exg.length;o.keep=copyClean(JSON.parse(stateFile())).exg.length;const e=clone(J0);delete e.exg;o.none=hydrate(e).exg;return o});
 ok(r.m1==='g0bench:24,nn:0'&&r.m2===r.m1,'слияние: '+J([r.m1,r.m2]));ok(r.old==='g0bench:22|g0bench:22','прежняя версия: '+r.old);ok(r.two[0]==='z2'&&r.two[1]==='rep,cur',J(r.two));
 ok(J(r.fix)===J([['bx','bench',20.5,8,''],['b','benchimgsrcxonerror1',0,10,'']]),'чистка: '+J(r.fix));ok(J(r.str)==='[]'&&J(r.none)==='[]'&&r.has&&r.copy===3&&r.keep===3,J(r))});

await test('Цель: список в «Анализе», своё удалённое упражнение и чужой id экран не ломают, название не становится разметкой',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={};openAna('goals');o.empty=$('ana').innerText;EG.line('bench',20,4,w=>[10,16+Math.floor(w/3)]);S.custom.push({id:'umy',n:'Моё <img src=x onerror="window.XSS=1">',m:['chest'],m2:[],eq:['db'],lv:1,t:'strength',p:'squat'});EG.goal('bench','w',26,10);EG.goal('umy','w',30,5);EG.goal('netu','r',0,10);EG.line('umy',10,7,w=>[8,10+w]);renderAna();o.live=document.querySelectorAll('#ana [data-eg=open]').length;
  S.gone={umy:Object.assign({},S.custom.find(x=>x.id==='umy'),{gone:1})};S.custom=S.custom.filter(x=>x.id!=='umy');save();renderAna();o.dead=document.querySelectorAll('#ana [data-eg=open]').length;o.old=$('egOld').innerText;openEx('umy');o.c1=$('exGoal')?$('exGoal').innerText:'';closeFull('exd');openEx('netu');closeFull('exd');o.img=document.querySelectorAll('#ana img[src=x],#exd img[src=x]').length;return o});
 ok(r.empty.includes('Целей пока нет'),r.empty);ok(r.live===2&&r.dead===1&&/упражнение удалено/.test(r.old)&&!r.img,J(r));ok(!await ev(pg,()=>window.XSS),'XSS');
 await pg.click('#egOld [data-eg=del]');ok(await ev(pg,()=>S.exg.length)===2,'не убралась из архива');await pg.click('#ana [data-eg=open]');await pg.waitForTimeout(200);ok(await pg.isVisible('#exd #exGoal'),'карточка из списка');await pg.click('#exBack');
 await pg.click('#ana [data-eg=pick]');await pg.waitForTimeout(200);ok(await pg.isVisible('#pick .libl')&&!await pg.locator('#pick [data-pk=bike]').count(),'выбор упражнения');await pg.click('#pkBack');
 /* узкий экран и крупный шрифт: вбок ничего не вылезает, выбранная вкладка видна */
 for(const [w,k] of [[320,1],[320,1.4],[360,1.3]]){await pg.setViewportSize({width:w,height:740});const b=await ev(pg,async k=>{const z=()=>{const L=[...document.querySelectorAll('.full.on *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);L.forEach(([e,f])=>e.style.fontSize=f*k+'px')},W=innerWidth,out=s=>[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().right>W+1&&e.offsetParent).map(e=>e.className||e.tagName);renderAna();z();const g=document.querySelector('#ana .seg');g.scrollLeft=g.scrollWidth;await new Promise(r=>setTimeout(r,400));const on=g.querySelector('.on').getBoundingClientRect(),a=out('#ana .wrap>*,#ana .egr *');openEx('bench');z();await new Promise(r=>setTimeout(r,500));const c=out('#exGoal,#exGoal div,#exGoal button,#exGoal span');closeFull('exd');return{on:on.right<=W,a,c}},k);ok(b.on&&!b.a.length&&!b.c.length,w+'×'+k+': '+J(b))}});

await test('Цель: подтягивания с отягощением считаются вместе со своим весом, «Повторы» только там, где бывает подход без веса',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={},P=(f,w,n)=>{EG.reset();EG.line('pullup',20,4,f);return EG.goal('pullup','w',w,n,{o:egOwn(EX('pullup'))})},R=g=>{const R=EG.calc(g);return{st:R.st,lo:R.lo,hi:R.hi,cur:egLvl(g,R.cur,R.bw)}},H=(w,i)=>[5,5+Math.floor(i/2.5)*1.25];
  o.add=R(P(H,20,5));o.same=R(P(w=>[5,w<4?0:w<8?5:10],20,5));o.weak=R(P(()=>[2,0],5,8));o.free=R(P((w,i)=>[4+Math.floor(i/3),0],15,5));
  EG.reset();EG.line('pullup',20,4,H);egSheet('pullup');o.v=[+$('egW').value,$('egPv').textContent];$('egOk').click();o.o=S.exg[0].o;o.keep=hydrate(clone(forServer())).exg[0].o;
  o.own=['pullup','x_m_dips','pushup','x_m_kneeraise','x_scapular_pull_up','bench','squat'].map(x=>egOwn(EX(x)));o.asst=egOwn(allEx().find(isAsst));o.fix=egFix([{id:'a',ex:'b',k:'w',w:5,r:5,at:'2026-12-01',o:'<b>'},{id:'c',ex:'b',k:'r',w:0,r:5,at:'2026-12-01',o:1}]).map(g=>'o' in g);
  o.k=['bench','pushup','calf','x_band_skull_crusher'].map(x=>egKinds(EX(x)).join(''));EG.wo('bench',[[2,20,0]]);o.k2=egKinds(EX('bench')).join('');return o});
 ok(r.add.st==='go'&&r.add.lo>=4&&r.add.hi<=30&&/^1[345]/.test(r.add.cur),'с весом: '+J(r.add));ok(r.same.st==='go','прибавки по 5 кг приняты за смену снаряда: '+J(r.same));ok(flat(r.weak.cur)==='без веса × 2','слабее цели: '+J(r.weak));ok(r.free.cur&&r.free.st!=='none','подходы без веса не учтены: '+J(r.free));
 ok(r.v[0]>=15&&r.v[0]<=20&&/При таком темпе/.test(r.v[1])&&r.o===1&&r.keep===1,'окно: '+J([r.v,r.o,r.keep]));ok(J(r.own)==='[1,1,0.65,0,0,0,0]'&&r.asst===0&&J(r.fix)==='[false,false]',J([r.own,r.asst,r.fix]));ok(J(r.k)==='["w","wr","wr","wr"]'&&r.k2==='wr','виды: '+J([r.k,r.k2]))});

await test('Цель: ступеньку, которая уже сделана, не предлагает; быстрое второе нажатие не заводит вторую цель; удаление не возвращает прежнюю',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={},E='bench',L=x=>EG.line(E,12,6,(w,i)=>[10,i===8?x:18+i*.5]),st=()=>{const g=EG.goal(E,'w',40,10,{at:dAgo(60)}),m=egStep(g,EG.calc(g),EX(E));openEx(E);const b=!!document.querySelector('#exGoal [data-eg=mid]');closeFull('exd');return[m&&m.w,b]};L(22);o.ok=st();EG.reset();L(29);o.was=st();
  EG.reset();EG.line(E,12,6,()=>[10,16]);openEx(E);egSheet(E);const b=$('egOk');b.click();b.click();o.n=S.exg.length;closeFull('exd');
  EG.reset();EG.goal(E,'w',22,10,{id:'a'});EG.goal(E,'w',24,10,{id:'b'});EG.goal('curl','w',14,10,{id:'c'});saveFlush();egDel('b');o.del=S.exg.map(g=>g.id).join();o.cur=!!egCur(E);$('tsAct').click();saveFlush();o.back=S.exg.map(g=>g.id).sort().join();o.tomb=Object.keys(S.tomb).filter(k=>/^eg:[ab]$/.test(k)).length;o.cur2=egCur(E).id;return o});
 ok(r.ok[0]>24&&r.ok[0]<=29&&r.ok[1],'обычная ступенька пропала: '+J(r.ok));ok(r.was[0]===null&&!r.was[1],'сделанная ступенька: '+J(r.was));ok(r.n===1,'двойное нажатие: '+r.n);ok(r.del==='c'&&!r.cur&&r.back==='a,b,c'&&!r.tomb&&r.cur2==='b','удаление: '+J(r))});

await test('Цель: при беременности «Анализ» не ведёт в пустой выбор упражнения, правка старой цели ничего не подсказывает',async()=>{const pg=await page();
 const r=await ev(pg,()=>{const o={};S.profile.sex='f';S.settings.cyc={mode:'preg',due:dShift(today(),100)};openAna('goals');o.empty=[!!document.querySelector('#ana [data-eg=pick]'),!!$('egNo'),/Выбери упражнение/.test($('ana').innerText)];EG.line('pushup',12,6,()=>[10,0]);const g=EG.goal('pushup','r',0,30);renderAna();o.list=[!!document.querySelector('#ana [data-eg=pick]'),!!$('egNo')];egSheet('pushup',g.id);o.chips=!!$('egK');o.del=!!$('egDel');closeSheet();S.settings.cyc={};renderAna();o.after=!!document.querySelector('#ana [data-eg=pick]');egSheet('pushup',g.id);o.chips2=!!$('egK');return o});
 ok(J(r.empty)==='[false,true,false]'&&J(r.list)==='[false,true]'&&!r.chips&&r.del&&r.after&&r.chips2,J(r))});
};
