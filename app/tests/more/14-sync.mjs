/* Синхронизация 6.27: старт, слияние без потерь, настройки телефона, остановка при 401 и 413, вход под другим аккаунтом */
export default async({test,ok,ev,fresh,SRVR,idle,browser,BASE,fs,path,ROOT})=>{
 const TK='t'.repeat(20);
 const calm=pg=>ev(pg,async()=>{for(let i=0;i<400;i++){await new Promise(r=>setTimeout(r,50));if(!syncBusy&&!saveQ)return}});
 /* облако, где у каждого аккаунта свои данные; снимок входа: {email,name,state} */
 const ACC=async(pg,U)=>{const log={out:[],calls:0};await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,s=200)=>rt.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});/* только обмен данными: фоновая сверка миниатюр сюда не относится */if(/^\/api\/state/.test(u.pathname))log.calls++;
   if(u.pathname==='/api/auth/google'){const id=rq.postDataJSON().idToken,x=U[id];x.updated=x.updated||0;x.tok='tok-'+id+'-'+(x.n=(x.n||0)+1);return J({token:x.tok,mcp:(id+'M'.repeat(40)).slice(0,40),user:{email:x.email,name:x.name},hasState:!!x.state,updated:x.updated})}
   const h=String(rq.headers().authorization||'').slice(7),x=Object.values(U).find(q=>q.tok===h);if(!x)return J({error:'unauthorized'},401);
   if(u.pathname==='/api/auth/logout'){log.out.push(h);x.tok='';return J({ok:true})}
   if(u.pathname==='/api/state'&&rq.method()==='PUT'){const b=rq.postDataJSON();x.puts=(x.puts||0)+1;if(!b.force&&(b.base||0)!==x.updated)return J({error:'conflict',state:x.state,updated:x.updated},409);x.state=b.state;x.updated++;return J({updated:x.updated})}
   if(u.pathname==='/api/state')return J({state:x.state||null,updated:x.updated});return J({ok:true})});return log};

 /* ---------- старт ---------- */
 await test('6.27: первая синхронизация ждёт загрузки всех скриптов и чтения хранилища, ничего не теряется',async pg=>{
  const srv={state:{v:2,hist:[],meas:[],cx:[],food:{days:{},shop:[{id:'q1',n:'Из облака',ts:5}],ref:[{id:'r1',n:'Плов',k:150,ts:5}]},habits:{days:{'2026-12-01':{alc:1}},custom:[]}},updated:9,puts:[]};let early=0,late=0;
  srv.extra=(u,rq)=>{if(u.pathname==='/api/state'&&rq.method()==='GET')late?early+=0:early++;return null};await SRVR(pg,srv);
  await ev(pg,async t=>{S.sync={url:SERVER,token:t,base:3};S.food={days:{},shop:[{id:'q2',n:'С телефона',ts:5}],ref:[{id:'r2',n:'Рагу',k:90,ts:5}]};S.habits={days:{'2026-12-02':{smoke:1}},custom:[],since:'2026-12-01'};S.dirty=true;clearTimeout(pushT);save();saveFlush();clearTimeout(pushT);await lastSaved},TK);
  /* облако отвечает мгновенно, а поздние скрипты грузятся долго; свежие данные лежат только в IndexedDB, быстрая копия старая */
  await ev(pg,()=>{const o=JSON.parse(localStorage.getItem(KEY));o.food.shop=[];o.updated=1;localStorage.setItem(KEY,JSON.stringify(o))});
  let release;const gate=new Promise(r=>release=r);await pg.route('**/foodx.js',async rt=>{await gate;await rt.continue()});
  early=0;const nav=pg.reload();await new Promise(r=>setTimeout(r,900));const before=early;late=1;release();await nav;await pg.waitForFunction(()=>typeof syncUp==='undefined'||syncUp);await pg.waitForFunction(()=>!S.dirty&&!syncBusy,null,{timeout:8000});
  ok(before===0,'облако прочитано до загрузки скриптов: '+before);
  const r=await ev(pg,()=>({shop:S.food.shop.map(x=>x.id).sort().join(),ref:S.food.ref.map(x=>x.id).sort().join(),hab:Object.keys(S.habits.days).join()}));
  ok(r.shop==='q1,q2'&&r.ref==='r1,r2'&&r.hab==='2026-12-01,2026-12-02','на телефоне: '+JSON.stringify(r));
  ok(srv.state.food.shop.length===2&&srv.state.food.ref.length===2&&Object.keys(srv.state.habits.days).length===2,'в облаке потеряно')});
 await test('6.27: возврат на экран, правка и вход до чтения хранилища тоже ждут',async pg=>{
  const srv={state:null,updated:0,puts:[]};let n=0;srv.extra=()=>{n++;return null};await SRVR(pg,srv);
  await ev(pg,async t=>{S.sync={url:SERVER,token:t,base:0};S.notes.squat='x';save();saveFlush();clearTimeout(pushT);await lastSaved},TK);
  await pg.addInitScript(()=>{const op=IDBFactory.prototype.open;IDBFactory.prototype.open=function(nm){const rq=op.apply(this,arguments);if(nm!=='podhod')return rq;let f=null;Object.defineProperty(rq,'onsuccess',{set(v){f=v}});rq.addEventListener('success',()=>{const t=setInterval(()=>{if(!window.IDB_GO)return;clearInterval(t);if(f)f.call(rq)},30)});return rq}});
  n=0;/* запросы прежней страницы, ушедшие перед самой перезагрузкой, сюда не относятся */pg.once('framenavigated',()=>{n=0});await pg.reload();await ev(pg,()=>{window.__gid=async()=>'x';document.dispatchEvent(new Event('visibilitychange'));push();googleLogin()});await pg.waitForTimeout(300);const a=n;ok(a===0,'запросов до чтения хранилища: '+a);await ev(pg,()=>{window.IDB_GO=true});
  await pg.waitForFunction(()=>typeof syncUp==='undefined'||syncUp);await pg.waitForTimeout(500);ok(n>0,'после чтения синхронизация не пошла')});

 /* ---------- замеры пульса ---------- */
 await test('6.27: ночные замеры пульса с браслета не теряются при слиянии с облаком',async pg=>{
  const now=Math.floor(Date.now()/1000);const srv={state:null,updated:9,puts:[]};await SRVR(pg,srv);
  const r=await ev(pg,async([t,now])=>{clearTimeout(pushT);
   S.health={steps:[],hr:[],sleep:[],own:[],arc:{ha:{'2025-01-05':71}}};const cloud=forServer();cloud.notes={squat:'правка ИИ'};cloud.health={steps:[],hr:[],sleep:[],own:[[now-7200,60],[now-3600,64]],arc:{ha:{'2025-01-06':72}}};
   S.sync={url:SERVER,token:t,base:3};
   let file=[];for(let i=0;i<300;i++)file.push([now-20000+i*60,50+i%9]);const st={running:true,connected:true};
   window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>st,take:async()=>({samples:file.slice(),upto:file.length,more:false}),ack:async o=>{file=file.slice(o.upto)}};
   S.settings.hrDevice='AA';S.settings.hrBg=true;return{cloud}},[TK,now]);
  srv.state=r.cloud;await ev(pg,async()=>{await hbgSync();await pull()});await calm(pg);await pg.waitForFunction(()=>!S.dirty&&!syncBusy,null,{timeout:8000});
  const q=await ev(pg,()=>({n:S.health.own.length,first:S.health.own[0][0],sorted:S.health.own.every((x,i,a)=>!i||a[i-1][0]<x[0]),arc:Object.keys(S.health.arc.ha).filter(d=>d<'2026').join(),day:S.health.hr.length,note:S.notes.squat,min:Object.keys(hrDayMin(ds(new Date(Date.now()-19000e3)))).length}));
  ok(q.n>=300&&q.sorted&&q.first===now-20000,'замеры: '+JSON.stringify(q));ok(q.arc==='2025-01-05,2025-01-06','архив по дням: '+q.arc);ok(q.day>0&&q.min>0&&q.note==='правка ИИ','пульс за день не пересчитан: '+JSON.stringify(q));
  ok(srv.state.health.own.length===q.n,'в облако ушло '+srv.state.health.own.length+' из '+q.n)});
 await test('6.27: замеры двух телефонов складываются по минутам, повторное слияние ничего не меняет, предел соблюдается',async pg=>{
  const r=await ev(pg,()=>{const n=Math.floor(Date.now()/60000)*60;const A={health:{own:[[n-600,60],[n-540,61]],hh:{a:{st:[1]}}}},B={health:{own:[[n-590,70],[n-480,62],[n-20*86400,50]],last:5,steps:[{d:'x',v:1}],hh:{b:{st:[2]}}}};
   const ab=merge(A,B),ba=merge(B,A),J=x=>JSON.stringify(x.health.own),big=[];for(let i=0;i<7000;i++)big.push([n-i*60,60]);
   return{ab:J(ab),same:J(ab)===J(ba),again:J(merge(ab,B))===J(ab)&&J(merge(A,ab))===J(ab),n:ab.health.own.length,v:ab.health.own[0][1],hh:Object.keys(ab.health.hh).sort().join(),st:ab.health.steps.length,big:merge({health:{own:big}},{health:{own:big.map(x=>[x[0]-7000*60,x[1]])}}).health.own.length}});
  ok(r.n===3&&r.v===60&&r.same&&r.again,'объединение: '+JSON.stringify(r));ok(r.hh==='a,b'&&r.st===1&&r.big<=6000&&r.big>4000/* 6.28: старше полутора суток один замер на 5 минут */,'часы, шаги, предел: '+JSON.stringify(r))});
 await test('6.27: обычный приём облака оставляет поминутный пульс и замер, который ещё не отправлен',async pg=>{
  const r=await ev(pg,()=>{const n=Math.floor(Date.now()/1000);S.health={steps:[],hr:[],sleep:[],own:[[n-60,77]],hm:{[today()]:{5:66}}};const c=forServer();c.health={steps:[],hr:[],sleep:[],own:[[n-600,60]]};S.sync={url:'x',token:'',base:3};adopt(c,9);return{o:S.health.own.map(x=>x[1]).join(),hm:S.health.hm&&S.health.hm[today()][5]}});
  ok(r.o==='60,77'&&r.hm===66,JSON.stringify(r))});

 /* ---------- настройки этого телефона ---------- */
 await test('6.27: настройки этого телефона не меняются из-за планшета, общие приходят, правка ИИ принимается',async pg=>{
  const srv={state:null,updated:9,puts:[]};await SRVR(pg,srv);
  srv.state=await ev(pg,t=>{clearTimeout(pushT);const c=forServer();Object.assign(c.settings,{awake:false,hrBg:false,vc:false,hrDevice:'TABLET',camIn:'x',rest:45});c.fmt=Object.assign({},c.fmt,{'s:rest':Date.now()});Object.assign(S.settings,{awake:true,hrBg:true,vc:true,hrDevice:'PHONE'});delete S.settings.camIn;S.sync={url:SERVER,token:t,base:3};S.dirty=false;return c},TK);
  await ev(pg,()=>pull());let r=await ev(pg,()=>[S.settings.awake,S.settings.hrBg,S.settings.vc,S.settings.hrDevice,S.settings.camIn||'',S.settings.rest].join());ok(r==='true,true,true,PHONE,,45','после обычного приёма: '+r);
  /* то же при слиянии с правкой телефона */
  await ev(pg,()=>{S.notes.squat='моя';save();clearTimeout(pushT)});srv.state.settings.hrDevice='TABLET2';srv.state.settings.camIn='y';srv.updated=20;await ev(pg,()=>pull());await idle(pg);r=await ev(pg,()=>S.settings.hrDevice+','+(S.settings.camIn||'')+','+S.notes.squat);ok(r==='PHONE,,моя','после слияния: '+r);
  /* ИИ выключил голосовое управление: у правки своя отметка */
  srv.state.settings.vc=false;srv.state.fmt=Object.assign({},srv.state.fmt,{'s:vc':Date.now()});srv.updated=40;await ev(pg,()=>pull());ok(await ev(pg,()=>S.settings.vc===false&&S.settings.hrDevice==='PHONE'),'правка ИИ не принята');
  await ev(pg,()=>{S.settings.vc=true;save();clearTimeout(pushT)});srv.updated=60;await ev(pg,()=>pull());await idle(pg);ok(await ev(pg,()=>S.settings.vc===true),'своё включение отменилось старой правкой')});

 /* ---------- ничего не теряется ---------- */
 await test('6.27: слияние не теряет скрытое, пропуски, цели, планы, раскладку, привычки, названия удалённых упражнений и незнакомые разделы',async pg=>{
  const r=await ev(pg,()=>{const base=forServer();const pl=(id,x)=>Object.assign({id,name:id,at:today(),week:{0:null},cx:[]},x);
   base.settings.plans=[pl('p0')];base.food={days:{'2026-12-01':{items:[],water:0,skip:['08:00']}},goals:{kcal:2000,p:100},favHide:['Рис']};base.layout={sum:{ord:['a'],off:[]}};base.habits={since:'2026-12-01',custom:[{id:'h1',n:'Кофе'}],days:{'2026-12-01':{alc:1,h1:1}}};
   base.life={mood:[],intim:[],cycle:{len:28,periods:[{s:'2026-11-01',e:'2026-11-04'}],days:{'2026-11-02':{pain:1}}}};
   const mk=f=>{S=hydrate(Object.assign(defaults(),clone(base)));saveFlush();rvTrack(S,'base');f();save();clearTimeout(pushT);return forServer()};
   const A=mk(()=>{S.settings.plans.push(pl('pA'));S.food.goals.kcal=2200;S.food.favHide.push('Суп');S.food.days['2026-12-01'].skip.push('13:00');S.layout.hl={ord:[],off:['x']};S.gone={uA:{id:'uA',n:'Моя тяга'}};delete S.habits.days['2026-12-01'].alc;S.recOv={chest:50,abs:9};S.life.cycle.len=31;S.planFrom='2026-12-02';S.newA={z:1};S.food.newF=1});
   const B=mk(()=>{S.settings.plans=S.settings.plans.filter(p=>p.id!=='p0');S.settings.plans.push(pl('pB'));S.food.goals.p=130;S.food.favHide=[];S.food.days['2026-12-01'].skip.push('19:00');S.layout.sum={ord:['b'],off:[]};S.gone={uB:{id:'uB',n:'Мой жим'}};S.habits.custom=[];S.habits.days['2026-12-02']={smoke:1};S.recOv={chest:70};delete S.life.cycle.days['2026-11-02'];S.life.cycle.periods[0].e='2026-11-06';S.newB=2});
   const srt=x=>Array.isArray(x)?x.map(srt).sort((p,q)=>JSON.stringify(p)<JSON.stringify(q)?-1:1):x&&typeof x==='object'?Object.keys(x).sort().reduce((o,k)=>(o[k]=srt(x[k]),o),{}):x;const J=x=>{x=clone(x);delete x.updated;delete x.habSum;return JSON.stringify(srt(x))};
   const m=mergeAll(A,B,0,[]),w=mergeAll(B,A,0,[]),m2=mergeAll(m,B,0,[]),m3=mergeAll(m,A,0,[]);
   const dif=(p,q)=>Object.keys(p).filter(k=>k!=='updated'&&k!=='habSum'&&JSON.stringify(srt(p[k]))!==JSON.stringify(srt(q[k])));
   return{sym:J(m)===J(w)?'':dif(m,w).join(),idem:dif(m,m2).concat(dif(m,m3)).join(),pl:m.settings.plans.map(p=>p.id).sort().join(),g:m.food.goals,fh:m.food.favHide.join(),sk:m.food.days['2026-12-01'].skip.slice().sort().join(),lay:JSON.stringify(srt(m.layout)),gone:Object.keys(m.gone).sort().join(),hab:JSON.stringify(srt(m.habits.days)),hc:m.habits.custom.length,rec:JSON.stringify(srt(m.recOv)),cy:[m.life.cycle.len,m.life.cycle.periods[0].e,Object.keys(m.life.cycle.days).length].join(),pf:m.planFrom,nw:[!!m.newA,m.newB,m.food.newF].join()}});
  ok(r.pl==='pA,pB','планы: '+r.pl);ok(r.g.kcal===2200&&r.g.p===130,'цели: '+JSON.stringify(r.g));ok(r.fh==='Суп','скрытое: '+r.fh);ok(r.sk==='08:00,13:00,19:00','пропуски: '+r.sk);
  ok(r.lay==='{"hl":{"off":["x"],"ord":[]},"sum":{"off":[],"ord":["b"]}}','раскладка: '+r.lay);ok(r.gone==='uA,uB','удалённые упражнения: '+r.gone);ok(r.hab==='{"2026-12-01":{"h1":1},"2026-12-02":{"smoke":1}}'&&r.hc===0,'привычки: '+r.hab+' '+r.hc);
  ok(r.rec==='{"abs":9,"chest":70}','свежая мышца: '+r.rec);ok(r.cy==='31,2026-11-06,0','цикл: '+r.cy);ok(r.pf==='2026-12-02'&&r.nw==='true,2,1','остальное: '+r.pf+' '+r.nw);ok(!r.sym&&!r.idem,'порядок сторон меняет: «'+r.sym+'», повтор меняет: «'+r.idem+'»')});
 await test('6.27: месячные, убранные и отмеченные заново, не пропадают; убранные на другом телефоне не возвращаются',async pg=>{
  const r=await ev(pg,()=>{const cy=(P,x)=>Object.assign({life:{mood:[],intim:[],cycle:Object.assign({periods:P,days:{}},x&&x.c)}},x&&x.o);
   const again=mergeAll(cy([],{c:{gone:['2026-12-01']},o:{tomb:{'cp:2026-12-01':100}}}),cy([{s:'2026-12-01',mt:200}]),0,[]).life.cycle;const gone=mergeAll(cy([{s:'2026-12-01',mt:50}]),cy([],{o:{tomb:{'cp:2026-12-01':100}}}),0,[]).life.cycle;return[again.periods.length,(again.gone||[]).length,gone.periods.length].join()});ok(r==='1,0,0',r)});
 await test('6.27: два телефона правят по очереди и одновременно, данные сходятся',async pg=>{
  const srv={state:null,updated:0,puts:[]},p2=await fresh();try{for(const p of[pg,p2]){await SRVR(p,srv);await ev(p,t=>{clearTimeout(pushT);window.schedulePush=()=>{};schedulePush=()=>{};checkAch=()=>{};S.sync={url:SERVER,token:t,base:0};S.dirty=false},TK)}
   const sync=async p=>{await ev(p,()=>pull());await idle(p);await calm(p);await ev(p,()=>{closeSheet();syncConf=[]})};
   await ev(pg,()=>{S.hist=[{id:'h0',ts:1,date:'2026-12-01',title:'Общая',dur:600,ex:[]}];foodState().goals.kcal=2000;S.settings.plans=[{id:'p0',name:'А',at:today(),week:{},cx:[]}];save()});await sync(pg);await sync(p2);
   for(let k=0;k<3;k++){await ev(pg,k=>{const n=Math.floor(Date.now()/60000)*60;hrOwn().push([n-3000-k*60,60+k]);foodState().goals.p=100+k;foodDay('2026-12-0'+(k+1)).items.push({id:'a'+k,n:'Еда '+k,kcal:100,t:'10:00'});habState().days['2026-12-0'+(k+1)]={alc:1};S.settings.plans.push({id:'pa'+k,name:'A'+k,at:today(),week:{},cx:[]});S.settings.hrDevice='ONE';S.gone=Object.assign({},S.gone,{['x'+k]:{id:'x'+k,n:'X'}});save()},k);
    await ev(p2,k=>{const n=Math.floor(Date.now()/60000)*60;hrOwn().push([n-6000-k*60,70+k]);foodState().goals.f=60+k;foodDay('2026-12-0'+(k+1)).items.push({id:'b'+k,n:'Ужин '+k,kcal:200,t:'19:00'});if(k){delete habState().days['2026-12-0'+k];S.settings.plans=S.settings.plans.filter(p=>p.id!=='pa'+(k-1))}layGet('hl').off.push('z'+k);S.settings.hrDevice='TWO';save()},k);
    await sync(pg);await sync(p2);await sync(pg);await sync(p2)}
   const snap=p=>ev(p,()=>{const o=forServer();['updated','habSum','tz','share','_rv'].forEach(k=>delete o[k]);const dev=o.settings.hrDevice;RV_SET_LOCAL.forEach(k=>delete o.settings[k]);const srt=x=>Array.isArray(x)?x.map(srt):x&&typeof x==='object'?Object.keys(x).sort().reduce((q,k)=>(q[k]=srt(x[k]),q),{}):x;const s={};for(const k in o)s[k]=JSON.stringify(srt(o[k]));return{s,dev,dirty:!!S.dirty,food:Object.values(o.food.days).reduce((n,d)=>n+d.items.length,0),own:o.health.own.length,pl:o.settings.plans.map(p=>p.id).sort().join(),hab:Object.keys(o.habits.days).join(),g:JSON.stringify(srt(o.food.goals)),lay:o.layout.hl.off.length,gone:Object.keys(o.gone).length}});
   const a=await snap(pg),b=await snap(p2);const dif=Object.keys(Object.assign({},a.s,b.s)).filter(k=>a.s[k]!==b.s[k]);ok(!dif.length,'расходятся: '+dif.map(k=>k+' '+String(a.s[k]).slice(0,300)+' ≠ '+String(b.s[k]).slice(0,300)).join(' ; '));
   ok(a.food===6&&a.own===6&&a.pl==='p0,pa2'&&a.hab==='2026-12-03'&&a.g==='{"f":62,"kcal":2000,"p":102}'&&a.lay===3&&a.gone===3,'потеряно: '+JSON.stringify(Object.assign({},a,{s:0})));ok(a.dev==='ONE'&&b.dev==='TWO'&&!a.dirty&&!b.dirty,'свои настройки: '+a.dev+' '+b.dev+' '+a.dirty+b.dirty)}finally{await p2.context().close()}});

 /* ---------- облако встало ---------- */
 await test('6.27: вход устарел — отправка не повторяется, на «Сводке» кнопка «Войти заново», после входа данные сливаются без вопросов',async pg=>{
  const U={me:{email:'a@example.com',name:'Аня',state:null}};const log=await ACC(pg,U);await ev(pg,()=>{window.PT_ALL=false;window.__gid=async()=>'me';return googleLogin()});await idle(pg);ok(U.me.state,'первый вход не сохранил данные');
  U.me.tok='revoked';U.me.state=Object.assign({},U.me.state,{notes:{row:'с другого телефона'},nmt:{row:Date.now()}});U.me.updated+=5;
  await ev(pg,async()=>{S.notes.squat='моя';save();clearTimeout(pushT);await push()});let n=log.calls;await ev(pg,async()=>{for(let i=0;i<3;i++){S.notes.squat='моя '+i;save();clearTimeout(pushT);await push()}});ok(log.calls===n,'после отказа отправка повторилась: '+(log.calls-n));
  await ev(pg,()=>show('sum'));ok(/войти заново/i.test(await pg.innerText('#sumPage .syncErr')),'нет сообщения на «Сводке»');await pg.click('#smTabs [data-smt=week]');ok(await pg.isVisible('#sumPage .syncErr'),'на вкладке «Неделя» сообщения нет');
  await pg.reload();await pg.waitForFunction(()=>(typeof syncUp==='undefined'||syncUp)&&syncMsg);ok(await ev(pg,()=>syncMsg)==='Нужно войти заново','после перезапуска: '+await ev(pg,()=>syncMsg));await ev(pg,()=>{window.__gid=async()=>'me';show('sum')});
  await pg.click('#sumPage .syncErr button');await pg.waitForFunction(()=>!S.sync.out&&!S.dirty&&!syncBusy);const r=await ev(pg,()=>({n:S.notes,sh:$('sheet').classList.contains('on'),card:document.querySelectorAll('.syncErr').length}));
  ok(r.n.squat==='моя 2'&&r.n.row==='с другого телефона'&&!r.sh&&!r.card,'после входа: '+JSON.stringify(r));ok(U.me.state.notes.squat==='моя 2'&&U.me.state.notes.row,'в облаке: '+JSON.stringify(U.me.state.notes))});
 await test('6.27: данные не помещаются в облако — отправка останавливается, есть объяснение и копия в файл, после уменьшения уходит сама',async pg=>{
  const srv={state:null,updated:0,puts:[]};let puts=0;srv.extra=(u,rq)=>{if(u.pathname!=='/api/state'||rq.method()!=='PUT')return null;puts++;const n=JSON.stringify(rq.postDataJSON().state).length;return n>150000?{o:{error:'too_big',size:n,max:150000,message:'x'},st:413}:null};await SRVR(pg,srv);
  await ev(pg,async t=>{window.PT_ALL=false;S.sync={url:SERVER,token:t,base:0};S.notes.squat='x'.repeat(200000);save();clearTimeout(pushT);await push()},TK);ok(puts===1,'отправок '+puts);
  await ev(pg,async()=>{for(let i=0;i<3;i++){S.notes.row='b'+i;save();clearTimeout(pushT);await push()}});ok(puts===1&&await ev(pg,()=>S.dirty&&syncBad()),'отправка повторяется: '+puts);
  await ev(pg,()=>show('sum'));await pg.click('#sumPage .syncErr button');const t=await pg.innerText('#sheetIn');ok(/предел размера/.test(t)&&/копию в файл/i.test(t),'окно: '+t);
  await pg.click('#sheetIn [data-big=try]');await pg.waitForTimeout(300);ok(puts===2,'«Попробовать ещё раз» не отправило: '+puts);
  await ev(pg,async()=>{S.notes.squat='короткая';save();clearTimeout(pushT);await push()});await idle(pg);ok(puts===3&&srv.state&&srv.state.notes.squat==='короткая','после уменьшения не ушло: '+puts);ok(await ev(pg,()=>{show('sum');return!document.querySelector('.syncErr')&&!S.sync.big&&!S.dirty}),'сообщение осталось')});
 await test('6.27: зависший запрос обрывается по времени, и синхронизация идёт дальше',async pg=>{
  const r=await ev(pg,async t=>{const f0=window.fetch;window.fetch=(u,o)=>new Promise((q,no)=>{if(o&&o.signal)o.signal.addEventListener('abort',()=>no(new Error('aborted')))});S.sync={url:SERVER,token:t,base:0};const a=api;api=(p,o)=>a(p,Object.assign({},o,{ms:300}));S.dirty=true;clearTimeout(pushT);await Promise.race([push(),new Promise(q=>setTimeout(q,2500))]);window.fetch=f0;api=a;clearTimeout(pushT);return{busy:syncBusy,msg:syncMsg,d:S.dirty}},TK);ok(!r.busy&&/Нет связи/.test(r.msg)&&r.d,JSON.stringify(r))});

 /* ---------- другой человек ---------- */
 const two=async(pg,st)=>{const U={anna:{email:'anna@example.com',name:'Аня'},boris:{email:'boris@example.com',name:'Борис',state:st||null,updated:st?7:0}};const log=await ACC(pg,U);
  await ev(pg,async()=>{window.__gid=async()=>'anna';S.hist=[{id:'ha',ts:1,date:'2026-12-01',title:'Анина',dur:600,ex:[]}];S.life={mood:[],intim:[{id:'i1',d:'2026-12-01'}],cycle:{periods:[],days:{}}};save();clearTimeout(pushT);await googleLogin()});await idle(pg);await pg.waitForFunction(()=>!S.dirty&&!syncBusy,null,{timeout:8000});
  await ev(pg,async()=>{await googleLogout();window.__gid=async()=>'boris';window.LG=googleLogin()});await pg.waitForSelector('#sheet.on [data-h]',{timeout:5000});return{U,log}};
 await test('6.27: вход под другим аккаунтом спрашивает и называет, что будет с данными; закрытое окно отменяет вход',async pg=>{
  const {U,log}=await two(pg);const t=await pg.innerText('#sheetIn');ok(t.includes('anna@example.com')&&t.includes('boris@example.com')&&t.includes('пока пусто')&&/сотрутся/.test(t)&&/1 тренировка/.test(t),'окно: '+t);
  ok(!U.boris.state&&await ev(pg,()=>!syncOn()),'данные ушли до ответа');await pg.click('#sheetIn [data-close]');ok(await ev(pg,()=>LG)===false,'вход не отменён');await ev(pg,async()=>{S.notes.squat='z';save();clearTimeout(pushT);await push()});await pg.waitForTimeout(200);
  ok(!U.boris.state&&await ev(pg,()=>!syncOn()&&S.hist.length===1),'после отмены вход остался');ok(log.out.some(x=>/boris/.test(x)),'выданный вход не закрыт')});
 await test('6.27: «Начать с чистого листа» — чужих данных нет ни в новом аккаунте, ни на телефоне',async pg=>{
  const {U}=await two(pg);await ev(pg,async()=>{await DBS.snap(JSON.stringify(S));localStorage.setItem('podhod-snapth','{"a":"b"}')});await pg.click('#sheetIn [data-h=server]');if(await pg.isVisible('#askY'))await pg.click('#askY');await ev(pg,()=>LG);await idle(pg);
  ok(U.boris.state&&!(U.boris.state.hist||[]).length&&!JSON.stringify(U.boris.state).includes('"i1"'),'чужие данные в новом аккаунте');ok(U.anna.state.hist.length===1,'данные прежнего аккаунта задеты');
  const r=await ev(pg,async()=>({h:S.hist.length,sn:(await Promise.all((await DBS.keys()).map(k=>DBS.get(k)))).filter(x=>/Анина/.test(x)).length,th:localStorage.getItem('podhod-snapth'),u:S.sync.user.email,ls:/Анина/.test(localStorage.getItem(KEY)||'')}));ok(!r.h&&!r.sn&&!r.th&&r.u==='boris@example.com'&&!r.ls,'на телефоне: '+JSON.stringify(r))});
 await test('6.27: «Взять данные из аккаунта» и «Объединить» под другим аккаунтом делают то, что написано',async pg=>{
  const st={v:2,hist:[{id:'hb',ts:2,date:'2026-12-02',title:'Борина',dur:300,ex:[]}],meas:[],cx:[]};
  {const {U}=await two(pg,st);ok(/1 тренировка/.test((await pg.innerText('#sheetIn')).split('boris@example.com')[1]),'не видно, что в аккаунте');await pg.click('#sheetIn [data-h=server]');if(await pg.isVisible('#askY'))await pg.click('#askY');await ev(pg,()=>LG);await idle(pg);ok(await ev(pg,()=>S.hist.map(h=>h.id).join())==='hb'&&!JSON.stringify(U.boris.state).includes('Анина'),'взять: '+await ev(pg,()=>S.hist.map(h=>h.id).join()))}
  await pg.unroute('https://podhod.rufat2005.workers.dev/**');await ev(pg,()=>{S.sync={url:'',token:'',base:0}});
  st.hist[0].id='hc';{const {U}=await two(pg,st);await pg.click('#sheetIn [data-h=merge]');await ev(pg,()=>LG);await idle(pg);ok(U.boris.state.hist.map(h=>h.id).sort().join()==='ha,hc','объединить: '+U.boris.state.hist.map(h=>h.id))}});
 await test('6.27: тот же человек вошёл после выхода — без вопросов; «Выйти и стереть» оставляет телефон чистым',async pg=>{
  const U={anna:{email:'anna@example.com',name:'Аня'}};await ACC(pg,U);await ev(pg,async()=>{window.__gid=async()=>'anna';S.meas=[{date:today(),weight:60}];save();clearTimeout(pushT);await googleLogin()});await idle(pg);
  await pg.click('nav [data-v=me]');await ev(pg,()=>{meGrp='cloud';show('me')});await pg.click('#gOut');await pg.click('#loGo');await pg.waitForFunction(()=>!syncOn());await ev(pg,()=>{S.notes.squat='без входа';save();clearTimeout(pushT)});
  await ev(pg,()=>googleLogin());await idle(pg);ok(await ev(pg,()=>syncOn()&&!$('sheet').classList.contains('on'))&&U.anna.state.notes.squat==='без входа','повторный вход: '+JSON.stringify(U.anna.state.notes));
  await ev(pg,()=>renderCloud());await pg.click('#gOut');await pg.click('#loWipe');await pg.click('#askY');await pg.waitForFunction(()=>!syncOn()&&!S.meas.length);ok(await ev(pg,()=>!S.sync.last&&!S.notes.squat)&&U.anna.state.meas.length===1,'стирание задело аккаунт или телефон не чистый')});
};
