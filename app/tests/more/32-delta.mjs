/* 6.29: синхронизация частями. Приложение настоящее, сервер тоже (server/src/index.js на SQLite в памяти): проверяем их вместе.
   DELTA_N — сколько шагов в случайной проверке, DELTA_SEED — с какого числа начать */
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
export default async({test,ok,ev,fresh,fs,path,ROOT})=>{
 const J=JSON.stringify,TOK='owner-token-owner-token-owner-12',rd=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
 /* собираемые файлы сервера (gen-data.mjs) и SDK подменяются: для обмена состоянием они не нужны */
 let W=null;const server=async()=>{if(W)return W;
  const F={'./data.js':()=>rd('app/data.js')+'\n'+rd('app/lib.js')+'\nconst LIB_ALL=LIB.concat(LIB_GYM,LIB_EXTRA);\nexport {LIB_ALL as LIB,MUS,EQUIP,EQ_GYM,MACH};','./find.js':()=>rd('app/find.js')+'\nexport {ffFind};\n','./progc.js':()=>rd('app/progc.js')+'\nexport {PG_N,PG_ST,pgOkD,pgDay,pgDiff,pgMon,pgFix,pgCounts,pgWalk,pgWhoOf,pgSch,pgClose,pgSchNow,pgMerge,pgBack};','./habgc.js':()=>rd('app/habgc.js')+'\nexport {HG_MAX,HG_GOOD,HG_BAD,HG_NUT,HG_CAT,HG_KEEP,HG_HAND,hgOwnK,hgRule,hgFix,hgBad,hgByHand,hgKey,hgName,hgSec,hgCheck,hgReal,hgNeed,hgSame,HG_EXK};\n','./exgoalc.js':()=>"import {pgDay,pgDiff,pgMon,pgOkD} from './progc.js';\n"+rd('app/exgoalc.js')+'\nexport {EG_MIN,egFix,egSplit,egCalc,egUnit,egLow};','./cat.js':()=>'export const CAT={fmt:1,v:{},n:{},items:{}}','@anthropic-ai/sdk':()=>'export default class{}'};
  const h=registerHooks({resolve(s,c,next){return F[s]&&/\/server\/src\/|^nfstub:/.test(c.parentURL||'')?{url:'nfstub:'+s,format:'module',shortCircuit:true}:next(s,c)},load(u,c,next){return u.startsWith('nfstub:')?{format:'module',source:F[u.slice(7)](),shortCircuit:true}:next(u,c)}});
  const im=f=>import(pathToFileURL(path.join(ROOT,'server',f)).href);
  try{W={worker:(await im('src/index.js')).default,...await im('test-db.mjs'),...await im('src/rate.js'),...await im('src/pack.js')}}finally{h.deregister()}return W};
 /* облако для одного или двух телефонов. X.text — тексты всех версий, X.log — запросы состояния [что, байт туда, байт обратно] */
 const cloud=async()=>{const w=await server(),T=w.testDb(),env={DB:T.DB,PODHOD_TOKEN:TOK,GOOGLE_CLIENT_ID:'x'},X={T,log:[],text:{},old:false,fault:'',env};
  const seen=()=>{const r=T.one("SELECT json, updated FROM state WHERE id = 'main'");if(r)X.text[r.updated]=w.unpack(r.json);return r?r.updated:0};X.ver=seen;X.state=()=>JSON.parse(X.text[seen()]);
  const send=async(u,m,body,h)=>{w.resetRate();
   if(X.old){/* прежний сервер: частями не умеет, лишнее в адресе не замечает */if(u.pathname==='/api/state/delta')return{st:404,b:'{"error":"not_found"}'};u=new URL(u.origin+u.pathname)}
   const r=await w.worker.fetch(new Request(u,{method:m,headers:h,body:body||undefined}),env),b=await r.text();seen();return{st:r.status,b}};
  X.ai=async(name,args)=>{const r=await send(new URL('https://x/mcp/'+TOK),'POST',J({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}),{'Content-Type':'application/json'}),o=JSON.parse(r.b).result;ok(o&&!o.isError,'ИИ '+name+': '+r.b.slice(0,200))};
  X.join=pg=>pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),m=rq.method(),body=rq.postData(),st=/^\/api\/state/.test(u.pathname),f=st?X.fault:'';
   const h={'Content-Type':'application/json',Authorization:rq.headers().authorization||''};if(f==='before')return rt.abort();if(f==='500')return rt.fulfill({status:500,contentType:'application/json',body:'{"error":"server"}'});
   if(f==='slow')await new Promise(r=>setTimeout(r,120));let r=await send(u,m,body,h);if(f==='twice'&&m==='PUT')r=await send(u,m,body,h);
   if(st)X.log.push([m+' '+u.pathname.slice(5)+u.search,Buffer.byteLength(body||''),Buffer.byteLength(r.b),r.st]);if(f==='lost')return rt.abort();if(X.bend)r=X.bend(u,m,r)||r;
   return rt.fulfill({status:r.st,contentType:'application/json',body:r.b}).catch(()=>{})});
  return X};
 const link=(pg,seed)=>ev(pg,([t,seed])=>{if(seed)new Function(seed)();S.sync={url:SERVER,token:t,base:0};S.onb=true;save();saveFlush();clearTimeout(pushT)},[TOK,seed||'']);
 /* отправка руками: сама по таймеру она в проверках не уходит */
 const rest=pg=>ev(pg,async()=>{for(let i=0;i<200;i++){if(!syncBusy)return;await new Promise(r=>setTimeout(r,25))}});
 const push=async pg=>{await ev(pg,async()=>{saveFlush();clearTimeout(pushT);await push();clearTimeout(pushT)});await rest(pg)},pull=async pg=>{await ev(pg,async()=>{saveFlush();clearTimeout(pushT);await window.pull();clearTimeout(pushT)});await rest(pg)};
 const dt=pg=>ev(pg,()=>({v:DT.v,t:DT.t,base:S.sync.base,dirty:!!S.dirty,msg:syncMsg}));
 const same=async(X,pg,w)=>{const d=await dt(pg);X.ver();ok(d.v===d.base&&X.text[d.v]===d.t,(w||'')+' текст на телефоне не тот, что на сервере: '+J({v:d.v,base:d.base,msg:d.msg}));return d};
 const BIG=`for(let i=0;i<400;i++){const d=new Date(Date.now()-i*864e5).toLocaleDateString("sv");S.food.days[d]={water:1500,items:Array.from({length:5},(_,k)=>({id:'q'+i+'_'+k,t:'1'+k+':00',n:'Гречка с курицей '+i%7,kcal:300+i%90+k,p:20,f:9,c:40,g:250}))};
  if(i%3===1)S.hist.unshift({id:'h'+i,ts:Date.now()-i*864e5,date:d,title:'День '+i%4,dur:3000+i,ex:[1,2,3,4].map(k=>({id:'squat',target:12,sets:[1,2,3].map(z=>({reps:12-z,w:20+k}))}))})}`;

 await test('6.29: правка уходит на сервер частями, а данные там те же, что при отправке целиком',async pg=>{
  const X=await cloud();await X.join(pg);await link(pg,BIG);await push(pg);await same(X,pg,'первая отправка:');const all=X.log[0][1];ok(all>150000,'состояние маленькое: '+all);await push(pg);
  const E={water:()=>{foodDay(today()).water+=250},set:()=>{S.hist.at(-1).ex[1].sets.push({reps:9,w:32.5})},workout:()=>{S.hist.push({id:'нов',ts:Date.now(),date:today(),title:'Силовая 💪',dur:3200,ex:['bench','row','curl'].map(id=>({id,target:10,sets:[1,2,3].map(z=>({reps:10-z,w:20+z*2.5,rpe:8}))}))})},del:()=>{S.hist.splice(5,1);const D=S.food.days;delete D[Object.keys(D)[100]]}};
  for(const k in E){X.log.length=0;await ev(pg,f=>{(0,eval)('('+f+')()');save()},E[k].toString());const want=await ev(pg,()=>{const o=forServer();delete o.updated;return o});await push(pg);await same(X,pg,k+':');
   ok(X.log.length===1&&X.log[0][0]==='PUT state/delta'&&X.log[0][1]<all/40,k+': '+J(X.log)+' из '+all);if(process.env.DELTA_LOG)console.log('   ',k,'было',all,'стало',X.log[0][1]);
   const got=X.state();delete got.updated;ok(J([got.hist,got.food,got.tomb])===J([want.hist,want.food,want.tomb]),k+': на сервере не то, что на телефоне');ok(!(await dt(pg)).dirty,k+': не отправлено')}
  const h=X.T.rows('SELECT src, info FROM state_hist ORDER BY updated DESC');ok(h[0].src==='app'&&JSON.parse(h[0].info).hist===X.state().hist.length&&JSON.parse(h[0].info).food>300,'копия в облаке: '+J(h[0]));
  /* текст переживает перезапуск приложения */X.log.length=0;await ev(pg,()=>lastSaved);await pg.reload();await pg.waitForTimeout(500);await rest(pg);await ev(pg,()=>{S.notes.squat='ниже';save()});await push(pg);ok(X.log.every(x=>x[1]<all/40&&x[2]<all/40)&&X.log.some(x=>x[0]==='PUT state/delta'),'после перезапуска: '+J(X.log));ok(X.state().notes.squat==='ниже','заметка не дошла')});

 await test('6.29: открытие без новостей ничего не скачивает, правка ИИ и второго телефона приходит частями',async pg=>{
  const X=await cloud(),B=await fresh();try{await X.join(pg);await X.join(B);await link(pg,BIG+'S.share.edit=true;S.share.w_meas=true;S.share.w_food=true;');await push(pg);await ev(B,()=>{S.hist=[];S.meas=[];S.cx=[];S.food={days:{},goals:{},fav:[]};S.life=null;S.habits=null});await link(B);await ev(B,()=>{S.sync.take='server'});await pull(B);await same(X,B,'второй телефон:');
   X.log.length=0;await pull(pg);await pull(B);ok(X.log.every(x=>x[2]<200)&&X.log.length>=2,'без новостей: '+J(X.log));ok((await ev(pg,()=>syncMsg)).startsWith('Синхрон'),'сообщение');
   X.log.length=0;await X.ai('add_measurement',{weight:81.5,date:await ev(pg,()=>today())});await X.ai('log_food',{name:'Плов',kcal:500,date:await ev(pg,()=>today())});await pull(pg);await pull(B);ok(X.log.length&&X.log.every(x=>x[2]<9000),'правка ИИ: '+J(X.log));
   for(const p of[pg,B]){await same(X,p,'после ИИ:');ok(await ev(p,()=>S.meas.some(m=>m.weight===81.5)&&foodDay(today()).items.some(i=>i.n==='Плов')),'правки ИИ нет на телефоне')}
   /* оба правят не глядя: у второго конфликт, слияние тоже частями */await ev(pg,()=>{S.notes.bench='А';save()});await ev(B,()=>{S.notes.row='Б';save()});X.log.length=0;await push(pg);await push(B);await pull(pg);
   ok(X.log.some(x=>x[3]===409)&&X.log.every(x=>x[1]<20000&&x[2]<20000),'конфликт: '+J(X.log));ok(X.state().notes.bench==='А'&&X.state().notes.row==='Б','правка потеряна');await same(X,pg,'А');await same(X,B,'Б')}finally{await B.context().close()}});

 await test('6.29: прежний сервер, испорченный ответ и чужой текст: телефон сам переходит на обмен целиком',async pg=>{
  const X=await cloud();await X.join(pg);X.old=true;await link(pg,BIG);await push(pg);const note=t=>ev(pg,t=>{S.notes.squat=t;save()},t),has=t=>X.ver()&&X.state().notes.squat===t;
  await note('1');await push(pg);ok(has('1')&&X.log.every(x=>x[0].startsWith('PUT state?')),'прежний сервер: '+J(X.log));ok((await dt(pg)).v===0,'телефон решил, что сервер умеет частями');await pull(pg);
  /* сервер обновили, потом вернули прежний */X.old=false;await note('2');await push(pg);await same(X,pg,'новый сервер:');X.old=true;X.log.length=0;await note('3');await push(pg);ok(has('3'),'правка не дошла до прежнего сервера');X.old=false;await note('4');await push(pg);await note('5');X.log.length=0;await push(pg);ok(has('5')&&X.log[0][0]==='PUT state/delta','обмен частями не вернулся: '+J(X.log));
  /* на телефоне лежит не тот текст: сумма не сойдётся */await ev(pg,()=>{DT.t=DT.t.replace('Гречка','Кречка!')});await note('6');X.log.length=0;await push(pg);ok(has('6')&&X.log[0][3]===422&&X.log[1][0].startsWith('PUT state?'),'сумма: '+J(X.log));ok(!J(X.state()).includes('Кречка'),'на сервер попал испорченный текст');await same(X,pg,'после замены:');
  /* сервер ошибается только в новом обмене */X.bend=(u,m,r)=>u.pathname==='/api/state/delta'?{st:500,b:'{"error":"server"}'}:null;await note('7');await push(pg);ok(has('7')&&!(await dt(pg)).dirty,'ошибка сервера остановила отправку');X.bend=null;await ev(pg,()=>{DT.off=0});await note('8');await push(pg);await same(X,pg);
  /* отличия пришли испорченными: состояние берётся целиком */await X.ai('add_measurement',{weight:77,date:'2026-12-01'});X.bend=(u,m,r)=>/parts=1/.test(u.search)?{st:200,b:r.b.replace(/"sum":"\w\w/,'"sum":"zz')}:null;X.log.length=0;await pull(pg);ok(X.log.length===2&&X.log[1][2]>100000,'приём: '+J(X.log));await same(X,pg,'приём:');ok(await ev(pg,()=>S.meas.some(m=>m.weight===77)),'замер не пришёл');X.bend=null;
  /* два раза подряд нет ответа именно на отправку частями: третий раз целиком */await note('9');X.fault='before';await push(pg);await push(pg);X.fault='';X.log.length=0;await push(pg);ok(has('9')&&X.log[0][0].startsWith('PUT state?'),'третья попытка: '+J(X.log))});

 await test('6.29: пока считались отличия, вошли под другим аккаунтом: данные прежнего туда не уходят',async pg=>{
  const X=await cloud();await X.join(pg);await link(pg);await push(pg);X.log.length=0;
  await ev(pg,async()=>{S.notes.squat='моё';save();saveFlush();clearTimeout(pushT);const p=push();S.sync=Object.assign({},S.sync,{token:'z'.repeat(30),base:0});S.dirty=false;await p;clearTimeout(pushT)});ok(!X.log.some(x=>x[0].startsWith('PUT')),'отправлено: '+J(X.log))});

 /* ---------- случайная проверка: два телефона и ИИ, ответы теряются, повторяются, приходят не по порядку ---------- */
 const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
 /* одна правка на телефоне: k — вид, a, b, id — случайные числа и номер */
 const EDIT=([k,a,b,id])=>{const W=['Гречка','Суп «Том-ям» 🍲','Кофе с "молоком"','},{"n":1','Щи\\\n'],D=S.food.days,ds=Object.keys(D),day=n=>'2026-1'+(1+n%2)+'-'+String(1+n%28).padStart(2,'0'),pick=L=>L[a%L.length];
  if(k==='food'){const y=foodDay(day(a));y.items.push({id:'e'+id,t:String(b%24).padStart(2,'0')+':10',n:W[b%5],kcal:b,p:a%30,f:1,c:2})}
  else if(k==='foodEdit'||k==='foodDel'){const L=ds.sort().flatMap(d=>(D[d].items||[]).map(i=>[d,i])).filter(x=>/^e/.test(x[1].id)).sort((p,q)=>p[1].id<q[1].id?-1:1);if(L.length){const[d,i]=pick(L);if(k==='foodEdit')i.kcal=b;else D[d].items=D[d].items.filter(x=>x!==i)}}
  else if(k==='water')foodDay(day(a)).water=(foodDay(day(a)).water||0)+b;
  else if(k==='wo')S.hist.push({id:'w'+id,ts:Date.parse(day(a))+id,date:day(a),title:W[b%5],dur:b,ex:[{id:'squat',target:10,sets:[{reps:b%15,w:a%90}]}]});
  else if(k==='woEdit'||k==='woDel'){const L=S.hist.filter(h=>/^w/.test(h.id)).sort((p,q)=>p.id<q.id?-1:1);if(L.length){const h=pick(L);if(k==='woEdit')h.ex[0].sets.push({reps:b%15,w:b});else S.hist=S.hist.filter(x=>x!==h)}}
  else if(k==='meas'){const d=day(a),m=S.meas.find(x=>x.date===d);if(m)m.weight=b/10;else S.meas.push({date:d,weight:b/10})}
  else if(k==='note')S.notes['n'+a%6]=W[b%5]+b;else if(k==='noteDel')delete S.notes['n'+a%6];
  else if(k==='set')S.settings.rest=30+b;else if(k==='prof')S.profile.age=20+b%60;save();saveFlush();clearTimeout(pushT)};
 const KIND=['food','food','food','foodEdit','foodDel','water','wo','woEdit','woDel','meas','note','noteDel','set','prof'];
 /* то, что должно совпасть: без отметок времени, номеров, которые даёт сервер, и настроек одного телефона */
 const view=s=>{const cut=o=>{const r={...o};for(const k of['mt','ts','kcalSrc','wc','id'])if(k!=='id'||!/^[ew]\d+$/.test(o.id||''))delete r[k];return r},srt=L=>L.map(x=>J(x)).sort(),D={};for(const d in s.food.days){const y=s.food.days[d];if((y.items||[]).length||y.water)D[d]=[y.water||0,srt((y.items||[]).map(cut))]}
  const z=o=>Object.fromEntries(Object.entries(o||{}).sort((a,b)=>a[0]<b[0]?-1:1));return J([srt(s.hist.map(cut)),z(D),srt(s.meas.map(cut)),z(s.notes),s.settings.rest,s.profile.age,srt(((s.life||{}).mood||[]).map(cut))])};
 /* race: телефоны ходят в облако одновременно. Порядок запросов тогда случаен, а с ним и то, какую запись застанет следующая правка: сравнивать
    два прогона можно только без этого, а сходиться они обязаны всегда */
 const scene=async(seed,N,old,race)=>{const X=await cloud(),A=await fresh(),B=await fresh(),P=[A,B],R=rng(seed),r=n=>Math.floor(R()*n);X.old=old;let bytes=0;try{
   for(const p of P)await X.join(p);await link(A,"S.food.days={};S.meas=[];S.hist=[];S.share.edit=true;['w_meas','w_food','mood','w_mood'].forEach(k=>S.share[k]=true)");await push(A);
   await ev(B,()=>{S.hist=[];S.meas=[];S.cx=[];S.food={days:{},goals:{},fav:[]}});await link(B);await ev(B,()=>{S.sync.take='server'});await pull(B);
   for(const p of P)await ev(p,()=>{confSheet=()=>{syncConf.length=0}});
   /* в одновременном прогоне на втором телефоне прежняя версия приложения: шлёт и берёт всё целиком прежними запросами */
   if(race)await ev(B,()=>{dtPush=(j,f)=>api('/api/state',{method:'PUT',body:'{"state":'+j+',"base":'+(+S.sync.base||0)+',"force":'+!!f+'}'});dtPull=()=>api('/api/state')});X.log.length=0;
   for(let i=0;i<N;i++){const who=r(8),k=KIND[r(KIND.length)],a=r(900),b=1+r(900),act=r(6),f=['','','','lost','before','500','twice','slow'][r(8)];
    if(who===0)await X.ai('add_measurement',{date:'2026-10-'+String(1+a%28).padStart(2,'0'),weight:40+b%90});else if(who===1)await X.ai('log_food',{date:'2026-10-0'+(1+a%5),name:'ИИ '+i,kcal:b});else await ev(P[who%2],EDIT,[k,a,b,i]);
    X.fault=f;const p=P[r(2)];if(act<2)await push(p);else if(act===2)await pull(p);else if(act<5){const L=act===3?[()=>push(A),()=>push(B)]:[()=>pull(A),()=>push(B)];if(race)await Promise.all(L.map(f=>f()));else for(const f of L)await f()}X.fault='';
    /* главное: текст, от которого телефон считает отличия, всегда тот, что был у сервера на этой версии */
    if(f==='500')for(const q of P)await ev(q,()=>{DT.off=0});/* иначе десять минут шёл бы обмен целиком */
    for(const q of P){const d=await dt(q);if(d.v)ok(X.text[d.v]===d.t,`шаг ${i} (${seed}): телефон помнит не тот текст`)}}
   bytes=X.log.reduce((s,x)=>s+x[1]+x[2],0);for(let i=0;i<4;i++)for(const p of P){await pull(p);if((await dt(p)).dirty)await push(p)}
   for(const p of P){const d=await dt(p);ok(!d.dirty&&d.base===X.ver(),'не сошлись: '+J(X.log.slice(-14))+J({b:d.base,v:X.ver(),d:d.dirty,m:d.msg}))}const V=[X.state(),await ev(A,()=>forServer()),await ev(B,()=>forServer())].map(view);ok(V[0]===V[1]&&V[0]===V[2],'данные на телефонах и сервере разные ('+seed+')\n'+V.join('\n'));return{v:V[0],bytes,X}}finally{for(const p of P)await p.context().close()}};
 await test('6.29: случайные правки двух телефонов и ИИ с потерянными и повторными ответами сходятся и дают то же, что обмен целиком',async()=>{
  const N=+process.env.DELTA_N||40,from=+process.env.DELTA_SEED||1,L=process.env.DELTA_SEEDS?+process.env.DELTA_SEEDS:1;
  for(let s=from;s<from+L;s++){const full=!!process.env.DELTA_FULL/* проверка самой проверки: оба прогона целиком */,a=await scene(s,N,full),b=await scene(s,N,true);if(!full)await scene(s+1000,N,false,true);if(process.env.DELTA_LOG)console.log('   ',s,'частями',a.bytes,'целиком',b.bytes,J(a.X.log.reduce((o,x)=>{const k=x[0].replace(/\d+/,'N')+' '+x[3];o[k]=(o[k]||0)+1;return o},{})));
   ok(full||a.X.log.some(x=>x[0]==='PUT state/delta'&&x[3]===200)&&a.X.log.some(x=>x[0]==='PUT state/delta'&&x[3]===409),'частями почти не обменивались');ok(a.v===b.v,'итог отличается от обмена целиком ('+s+')\n'+a.v+'\n'+b.v)}});
};
