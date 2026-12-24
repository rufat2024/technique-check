/* 6.27: переход со старой версии и чужой аккаунт: отметки правки появились не у всех разделов сразу */
export default async({test,ok,ev,SRVR,idle})=>{
const J=JSON.stringify,D='2026-12-01';
await test('6.27: правки, не ушедшие в облако до обновления, остаются: цели питания, дни цикла, привычки, планы',async pg=>{
 const srv={state:null,updated:5,puts:[]};await SRVR(pg,srv);
 await ev(pg,([D])=>{S.sync={url:SERVER,token:'t'.repeat(20),base:4};S.food={days:{},goals:{kcal:1700}};S.life={mood:[],intim:[],cycle:{periods:[],days:{[D]:{pain:3,sym:[]}},len:31}};S.habits={custom:[],days:{[D]:{alc:1}}};S.settings.plans=[{id:'p1',name:'Новое имя',at:D,week:{},cx:[]}];
  S.fmt={};S.dirty=true;S.updated=Date.now()-5000;try{rvTrack(S,'base')}catch(e){}persist();localStorage.removeItem('nf-rv27')},[D]);
 srv.state=await ev(pg,([D])=>{const o=JSON.parse(JSON.stringify(S));delete o.sync;delete o._rv;o.food.goals={kcal:2000};o.life.cycle.days[D].pain=1;o.life.cycle.len=28;o.habits.days={};o.settings.plans[0].name='Старое имя';o.notes={squat:'ИИ'};o.nmt={squat:Date.now()};return o},[D]);
 await pg.reload();await pg.waitForTimeout(500);await idle(pg);
 const r=await ev(pg,([D])=>[S.food.goals.kcal,S.life.cycle.days[D].pain,S.life.cycle.len,(S.habits.days[D]||{}).alc,S.settings.plans[0].name,S.notes.squat],[D]);
 ok(J(r)===J([1700,3,31,1,'Новое имя','ИИ']),'после обновления: '+J(r))});
await test('6.27: отмеченное заново на телефоне со старой версией не пропадает из-за прежней отметки удаления',async pg=>{
 const r=await ev(pg,([D])=>{const t=Date.now()-1e5,mk=()=>({v:2,hist:[],meas:[],cx:[],habits:{custom:[],days:{[D]:{alc:1,smoke:0}}},life:{mood:[],intim:[],cycle:{periods:[{s:'2026-11-20',e:null}],days:{[D]:{pain:2,sym:[]}}}},tomb:{['hb:'+D+'|alc']:t,['hb:'+D+'|smoke']:t,['cd:'+D]:t,'cp:2026-11-20':t}});
  const m=mergeAll(mk(),Object.assign(mk(),{habits:{custom:[],days:{}},life:{mood:[],intim:[],cycle:{periods:[],days:{}}},notes:{squat:'а'},nmt:{squat:Date.now()}}),0,[]);
  return[(m.habits.days[D]||{}).alc,!!(m.habits.days[D]||{}).smoke,!!m.life.cycle.days[D],m.life.cycle.periods.length,m.notes.squat]},[D]);
 ok(J(r)===J([1,false,true,1,'а']),'слияние: '+J(r))});
await test('6.27: «Объединить» при входе под другим аккаунтом не удаляет его записи за те же дни',async pg=>{
 const st={v:2,hist:[],meas:[{date:D,weight:70,mt:5}],cx:[],habits:{custom:[],days:{[D]:{alc:1}}},life:{mood:[],intim:[],cycle:{periods:[],days:{[D]:{pain:2,sym:[]}}}}};
 const srv={state:st,updated:9,puts:[],extra:u=>u.pathname==='/api/auth/google'?{o:{token:'n'.repeat(48),mcp:'M'.repeat(40),user:{email:'b@x.ru',name:'Б'},hasState:true,updated:9}}:null};await SRVR(pg,srv);
 await ev(pg,([D])=>{window.__gid=async()=>'x'.repeat(200);S.sync={url:'',token:'',base:0,last:{email:'a@x.ru',base:3}};const n=Date.now();S.hist=[{id:'h1',ts:1,date:D,title:'Моя',dur:600,ex:[]}];S.tomb={['hb:'+D+'|alc']:n,['cd:'+D]:n,['m:'+D]:n};save();saveFlush();window.LG=googleLogin()},[D]);
 await pg.click('#sheetIn [data-h=merge]');await ev(pg,()=>LG);await idle(pg);
 const r=await ev(pg,([D])=>[(S.habits.days[D]||{}).alc,!!S.life.cycle.days[D],S.meas.filter(m=>m.date===D).length,S.hist.length],[D]);ok(J(r)===J([1,true,1,1]),'после входа: '+J(r))});
};
