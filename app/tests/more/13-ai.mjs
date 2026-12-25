/* 6.27: данные от ИИ и из облака. Отметки правок ставит тот же код, что на сервере (server/src/hist.js), поэтому слияние проверяется целиком */
import {stampChanges,undoChanges} from '../../../server/src/hist.js';
export default async({test,ok,ev,mode,SRVR,idle})=>{
const cl=o=>JSON.parse(JSON.stringify(o)),J=JSON.stringify,dA=n=>{const d=new Date(Date.now()-n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
/* телефон, у которого всё отправлено, и облако с той же копией; seed задаёт начальные данные */
const linked=async(pg,seed,arg)=>{const srv={state:null,updated:4,puts:[]};await SRVR(pg,srv);await ev(pg,seed,arg);
 srv.state=await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:4,at:Date.now()};S.share=Object.assign(S.share,{mood:true});save();const o=JSON.parse(JSON.stringify(forServer()));clearTimeout(pushT);S.dirty=false;S.sync.at=Date.now();persist();return o});return srv};
/* правка ИИ в облаке, как её записал бы сервер */
const ai=(srv,f)=>{const before=cl(srv.state);f(srv.state);const ch=stampChanges(srv.state,before,Date.now());srv.updated++;return cl(ch)};
/* неотправленная правка телефона и обычная отправка: 409, слияние, повтор */
const phone=async(pg,f,arg)=>{await ev(pg,f,arg);await ev(pg,async()=>{save();clearTimeout(pushT);await push()});await idle(pg)};

await test('6.27: отметка самочувствия числом 1–5 и незнакомая не ломают «Самочувствие», «Здоровье» и «Сводку»',async pg=>{await mode(pg,'tabs');
 const srv=await linked(pg,()=>{S.settings.mods=Object.assign({},S.settings.mods,{mood:true,cycle:true,intim:true});S.life={mood:[],intim:[],cycle:{periods:[],days:{}}}});
 srv.state.life.mood=[{id:'a',d:dA(1),t:'10:00',m:4},{id:'b',d:dA(0),t:'09:00',m:'zzz'},{id:'c',d:dA(0),t:'10:00',m:2,note:'мало спал'}];srv.updated++;await ev(pg,()=>pull());await idle(pg);
 ok(J(await ev(pg,()=>S.life.mood.map(x=>x.m)))==='["happy","zzz","tired"]','оценки не переведены: '+J(await ev(pg,()=>S.life.mood.map(x=>x.m))));
 for(const v of ['hl','sum']){await pg.click(`nav [data-v=${v}]`);ok(await pg.locator(`#v-${v} [data-blk=mood]:visible`).count()===1&&(await pg.textContent(`#v-${v} [data-blk=mood]`)).includes('Устал'),v+': нет карточки самочувствия');ok(await pg.locator(`#v-${v} [data-life=cycle]`).count()>0&&await pg.locator(`#v-${v} [data-life=intim]`).count()>0,v+': пропали цикл и близость')}
 /* и запись, попавшая в состояние мимо приёма из облака */
 await ev(pg,()=>{S.life.mood.push({id:'q',d:today(),t:'11:00',m:'нет такого'});save()});
 await pg.click('#v-sum [data-blk=mood] .lnk[data-life=mood]');await pg.waitForTimeout(200);const t=await pg.innerText('#life');ok(t.includes('Устал')&&t.includes('мало спал')&&/из 5 за неделю/.test(t),'экран «Самочувствие»: '+t.slice(0,150));
 await pg.click(`#life [data-lday="${dA(0)}"]`);ok((await pg.innerText('#sheetIn')).includes('Устал'),'день в календаре не открылся')});

await test('6.27: текст на месте чисел, дат и названий из облака не становится разметкой',async pg=>{
 const srv=await linked(pg,([d1,d2])=>{S.meas=[{date:d1,weight:90},{date:d2,weight:89}];S.custom=[{id:'u1',n:'Моё',custom:true,m:['abs'],m2:[],eq:['none'],lv:1,t:'strength',p:'crunch',tips:[],bad:[]}];S.habits={custom:[{id:'h1',n:'Чтение'}],days:{[today()]:{h1:1}},since:d1}},[dA(5),dA(2)]);
 const Z='<i class="zz">1</i>',s=srv.state;s.profile.freq=Z;s.profile.age=Z;s.profile.height='181';s.settings.remind={on:true,time:'</select>'+Z};s.settings.goalWeight=Z;s.settings.rem={food:{on:false,t:['"'+Z]},weigh:{time:'">'+Z}};
 s.meas.push({date:Z,weight:80},{date:dA(1),weight:'88,5',waist:Z});s.custom[0].n='Моё '+Z;s.cx[0].items.push({ex:'u1',sets:3,reps:10,w:0,rest:60});s.habits.custom[0].n='Чтение '+Z;
 s.hist.push({id:'x1',ts:Date.now()-864e5,date:Z,title:'Чужая',dur:Z,kcal:Z,ex:[{id:'squat',sets:[{reps:Z,w:5}]}]});s.food={days:{[dA(0)]:{items:[{id:'f1',n:'Суп '+Z,kcal:Z,p:'5',t:Z}],water:Z},[Z]:{items:[]}}};
 srv.updated++;await ev(pg,()=>pull());await idle(pg);const zz=async w=>ok(await pg.locator('.zz').count()===0,'разметка из данных: '+w);
 for(const v of ['sum','hl','eat','me','home']){await pg.click(`nav [data-v=${v}]`);await pg.waitForTimeout(80);await zz(v)}
 await pg.click('#freeBtn');ok((await pg.innerText('#sheetIn')).includes('Моё'),'нет списка комплексов');await zz('Какой комплекс?');await ev(pg,()=>closeSheet());
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await zz('профиль');await pg.click('#meSet');await zz('настройки');ok(await pg.locator('#stTime option').count()===38,'время напоминания: '+await pg.locator('#stTime option').count());await pg.click('#stBack');
 await ev(pg,()=>openBody('weight'));await zz('замеры');
 const r=await ev(pg,()=>({p:[S.profile.freq,S.profile.age,S.profile.height],gw:S.settings.goalWeight,m:S.meas.map(m=>[m.date,m.weight,m.waist]),h:[S.hist[0].date,S.hist[0].dur,S.hist[0].ex[0].sets[0].w],f:S.food.days[today()].items[0],w:S.food.days[today()].water,days:Object.keys(S.food.days).length}));
 ok(J(r.p)==='[3,null,181]'&&r.gw===null,'профиль: '+J(r));ok(r.m.length===3&&r.m[2][1]===88.5&&r.m[2][2]==null,'замеры: '+J(r.m));ok(r.h[0]===dA(1)&&r.h[1]===undefined&&r.h[2]===5,'тренировка: '+J(r.h));ok(r.f.p===5&&r.f.kcal===undefined&&r.f.t===''&&r.w===0&&r.days===1&&r.f.n.includes('<i'),'еда: '+J(r))});

await test('6.27: верные данные чистка не меняет',async pg=>{
 const r=await ev(pg,()=>{const s=JSON.parse(JSON.stringify(S));s.meas=[{date:'2026-12-01',weight:80.5,src:{weight:'ble'},mt:5}];s.hist=[{id:'2026-12-01|Жим "узкий"',date:'2026-12-01',title:'Жим "узкий"',dur:600,ex:[{id:'bench',kind:'reps',target:12,rate:7,full:true,rp:90,sets:[{reps:12,w:20,rpe:8,rs:60,l:12,r:11,done:true}]}],mt:4}];
  s.food={days:{'2026-12-01':{items:[{id:'f',t:'08:10',n:'Сок "Добрый" <2%',kcal:50,p:0,f:0,c:12,g:200,ml:'br',mt:1}],water:300,wl:[{id:'w',t:'',ml:300}],w0:0}},ref:[{id:'r',n:'Плов',k:200,p:8,f:9,c:20,g:250,kind:'d',bc:'4600'}],goals:{kcal:2000}};
  s.life={mood:[{id:'m',d:'2026-12-01',t:'10:00',m:'calm',note:'<3'}],intim:[{id:'i',d:'2026-12-01',t:'23:00',type:'solo',n:1,feel:4,dur:15}],cycle:{periods:[{s:'2026-12-01',e:null}],days:{'2026-12-02':{pain:1,flow:2,sym:['head']}},len:28}};
  s.habits={since:'2026-12-01',custom:[{id:'h1',n:'Чай & кофе',bad:false}],days:{'2026-12-01':{alc:1,h1:1}}};s.settings.rem={food:{on:true,late:30,t:['09:00']},week:{on:true,time:'10:00'}};s.settings.mods={mood:true};const a=JSON.stringify(s);nzState(s);return[a,JSON.stringify(s)]});
 ok(r[0]===r[1],'изменилось: '+[...r[0]].findIndex((c,i)=>c!==r[1][i])+' '+r[1].slice(Math.max(0,[...r[0]].findIndex((c,i)=>c!==r[1][i])-60)).slice(0,160))});

await test('6.27: телефон с неотправленными правками принимает правки ИИ: удаления, цели, расписание, привычки, цикл',async pg=>{
 const srv=await linked(pg,([y,p1,p2])=>{S.custom=[{id:'u1',n:'Моё',custom:true,m:['abs'],m2:[],eq:['none'],lv:1,t:'strength',p:'crunch',tips:[],bad:[]}];S.cx[1].items.push({ex:'u1',sets:3,reps:10,w:0,rest:60,step:1});S.food={days:{},goals:{kcal:2000}};S.habits={custom:[],days:{[y]:{alc:1,smoke:1}},since:y};S.life={mood:[],intim:[],cycle:{periods:[{s:p1,e:null},{s:p2,e:null}],days:{}}};S.profile.age=30},[dA(1),dA(60),dA(30)]);
 await pg.waitForTimeout(20);
 ai(srv,s=>{s.cx=s.cx.filter(c=>c.id!=='c1');s.week[0]=null;s.custom=[];s.cx.forEach(c=>{c.items=c.items.filter(i=>i.ex!=='u1')});s.food.goals.kcal=2500;s.habits.days[dA(1)].alc=0;s.life.cycle.periods[1].e=dA(26);s.life.cycle.periods.shift();s.life.cycle.gone=[dA(60)];s.profile.age=41;s.settings.rest=60});
 await phone(pg,()=>{S.notes.squat='моя заметка';S.habits.days[today()]={fast:1}});
 const f=()=>ev(pg,([y])=>({cx:S.cx.map(c=>c.id).join(),it:S.cx.some(c=>c.items.some(i=>i.ex==='u1')),w:S.week[0],x:S.custom.length,g:S.food.goals.kcal,hb:S.habits.days[y],td:S.habits.days[today()],p:S.life.cycle.periods.map(p=>[p.s,p.e]),a:S.profile.age,r:S.settings.rest,n:S.notes.squat,dirty:S.dirty}),[dA(1)]);
 const good=r=>!r.cx.includes('c1')&&!r.it&&r.w===null&&r.x===0&&r.g===2500&&J(r.hb)==='{"smoke":1}'&&J(r.td)==='{"fast":1}'&&J(r.p)===J([[dA(30),dA(26)]])&&r.a===41&&r.r===60&&r.n==='моя заметка'&&!r.dirty;
 let r=await f();ok(srv.puts.length===2&&good(r),'правка ИИ откатилась: '+J([srv.puts.length,r]));ok(srv.state.food.goals.kcal===2500&&!srv.state.cx.some(c=>c.id==='c1')&&srv.state.notes.squat==='моя заметка','в облаке осталось прежнее');
 /* более поздняя правка человека сильнее правки ИИ */
 ai(srv,s=>{s.food.goals.kcal=1500;s.habits.days[dA(1)].smoke=0});await pg.waitForTimeout(20);await phone(pg,([y])=>{S.food.goals.kcal=2200;S.habits.days[y]={smoke:1,sweet:1}},[dA(1)]);r=await f();
 ok(r.g===2200&&J(r.hb)==='{"sweet":1}','поздняя правка: '+J([r.g,r.hb]))});

await test('6.27: отмена правки ИИ доходит до телефона с неотправленными правками',async pg=>{
 const srv=await linked(pg,([p])=>{S.custom=[];S.hist=[];S.food={days:{},goals:{kcal:2000}};S.life={mood:[],intim:[],cycle:{periods:[{s:p,e:null}],days:{}}};S.habits={custom:[],days:{},since:p}},[dA(30)]);const t=Date.now()-864e5;
 const ch=ai(srv,s=>{s.hist.push({id:String(t),date:dA(1),ts:t,title:'Лишняя',dur:2400,ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:20,done:true}],full:true}],src:'ai'});s.food.goals.kcal=2500;s.habits.days[dA(1)]={alc:1};s.life.cycle.periods[0].e=dA(26);s.cx=s.cx.filter(c=>c.id!=='c2')});
 await phone(pg,()=>{S.notes.squat='а'});ok(await ev(pg,()=>S.hist.length===1&&S.food.goals.kcal===2500&&!S.cx.some(c=>c.id==='c2')&&S.life.cycle.periods[0].e),'правка не дошла');
 /* телефон дописал тренировке свои расчётные калории */
 ok(srv.state.hist[0].kcal>0||await ev(pg,()=>{kcalFix();return S.hist[0].kcal>0}),'телефон не посчитал калории: проверка ничего не проверяет');await phone(pg,()=>{kcalFix();S.notes.squat='б'});
 await pg.waitForTimeout(20);const u=undoChanges(srv.state,ch,Date.now());srv.updated++;ok(u.done===ch.length&&!u.skipped,'отмена: '+J(u));
 await phone(pg,()=>{S.notes.squat='в'});const r=await ev(pg,([y])=>({h:S.hist.length,g:S.food.goals.kcal,hb:S.habits.days[y],e:S.life.cycle.periods[0].e,cx:S.cx.some(c=>c.id==='c2'),n:S.notes.squat}),[dA(1)]);
 ok(r.h===0&&r.g===2000&&!(r.hb&&r.hb.alc)&&r.e===null&&r.cx&&r.n==='в','отмена не принята: '+J(r))});

await test('6.27: «Правки ИИ»: если отменять нечего, видна причина и кнопка остаётся',async pg=>{
 const srv=await linked(pg,()=>{});let done=0;srv.extra=(u,rq)=>u.pathname==='/api/ai-edits'?{o:{edits:[{id:7,ts:Date.now(),tool:'log_mood',count:1,undone:done,lines:['+ самочувствие']}]}}:u.pathname==='/api/ai-edits/7/undo'?{o:{ok:true,done:0,skipped:1,why:'Этого уже нет: ты удалил сам'}}:null;
 await ev(pg,()=>renderCloud());await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#aiEdBtn');await pg.click('#sheetIn [data-aiu="7"]');await pg.waitForTimeout(300);
 const t=await pg.textContent('#toast');ok(/^Не отменено\. Этого уже нет/.test(t),'подсказка: '+t);ok(await pg.isVisible('#sheetIn [data-aiu="7"]'),'кнопка пропала')});

await test('6.27: выключил личный раздел — доступ ИИ к нему снят, повторное включение и копия его не возвращают',async pg=>{
 await ev(pg,()=>{S.settings.mods={mood:true,cycle:true};S.share=Object.assign(S.share,{cycle:true,w_cycle:true,mood:true,w_mood:true,photos:true,w_meas:true,set_look:true,w_set_look:true});S.hist=[{id:'h',ts:1,date:'2026-12-01',title:'А',dur:600,ex:[]}];save();window.STG_ALL=true;openFull('stg');renderSet()});
 const copy=await ev(pg,()=>stateFile());await pg.click('#lifeCard [data-lmod=cycle]');let r=await ev(pg,()=>[S.share.cycle,S.share.w_cycle,S.share.mood,S.share.w_mood]);ok(J(r)==='[false,false,true,true]','доступ остался: '+J(r));
 await pg.click('#lifeCard [data-lmod=cycle]');ok(await ev(pg,()=>S.settings.mods.cycle===true&&S.share.cycle===false),'включение раздела открыло доступ');
 await ev(pg,()=>{closeFull('stg');S.sync.url='https://x.invalid';S.sync.token='t';shSetR('photos',false);shSetW('meas',false);shSetR('set_look',false);save();renderCloud()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));
 ok(await ev(pg,()=>!document.querySelector('#cloudBox [data-share=cycle]').classList.contains('on')),'тумблер включён');await ev(pg,()=>{S.sync.url='';S.sync.token=''});
 await pg.setInputFiles('#impFile',{name:'k.json',mimeType:'application/json',buffer:Buffer.from(copy)});await pg.click('#askY');await pg.waitForTimeout(400);
 r=await ev(pg,()=>[S.settings.mods.cycle,S.share.cycle,S.share.w_cycle,S.share.photos,S.share.w_meas,S.share.meas,S.share.set_look,S.share.w_set_look,S.share.mood]);ok(J(r)==='[true,false,false,false,false,true,false,false,true]','копия вернула снятый доступ: '+J(r));
 /* у выключенного раздела доступ, оставшийся от прежней версии, снимается при запуске, а до этого строка видна */
 r=await ev(pg,()=>{S.settings.mods.cycle=false;S.share.cycle=true;S.share.w_cycle=true;const vis=shVis('cycle');fixSettings(S);return[vis,S.share.cycle,S.share.w_cycle,shVis('cycle')]});ok(J(r)==='[true,false,false,false]','старый доступ: '+J(r))});

await test('6.27: своё упражнение: угловые скобки в названии убираются',async pg=>{
 await ev(pg,()=>{newExercise()});await pg.fill('#nxN','Тяга <широкая>');await pg.locator('#sheetIn [data-g=m] .chip').first().click();await pg.click('#nxOk');ok(await ev(pg,()=>S.custom.some(e=>e.n==='Тяга широкая')),'название: '+J(await ev(pg,()=>S.custom.map(e=>e.n))))});
};
