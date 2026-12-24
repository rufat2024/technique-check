/* 6.28: где выполнен вход, копии в облаке, место в облаке, адрес MCP своего сервера, отмена правок ИИ при неотправленных правках телефона.
   Отметки отмены ставит тот же код, что на сервере (server/src/hist.js) */
import {stampChanges,undoChanges} from '../../../server/src/hist.js';
export default async({test,ok,ev,SRVR,idle})=>{
const cl=o=>JSON.parse(JSON.stringify(o)),J=JSON.stringify;
const linked=async(pg,seed,sync)=>{const srv={state:null,updated:4,puts:[],log:[]};await SRVR(pg,srv);await ev(pg,seed||(()=>{}));
 srv.state=await ev(pg,sync=>{S.sync=Object.assign({url:SERVER,token:'t'.repeat(20),base:4,at:Date.now()},sync);save();const o=JSON.parse(JSON.stringify(forServer()));clearTimeout(pushT);S.dirty=false;persist();return o},sync||{});return srv};
const GOOGLE={google:true,mcp:'M'.repeat(40),user:{name:'Аня',email:'a@example.com'}};
const cloud=async pg=>{await pg.click('nav [data-v=me]');await ev(pg,()=>{meOpen('all');renderCloud()})};

await test('6.28: «Где выполнен вход»: чужой телефон закрывается, потом выход на остальных со сменой адреса MCP',async pg=>{
 const srv=await linked(pg,null,GOOGLE);let L=[{id:'a'.repeat(16),cur:true,seen:Date.now(),first:Date.now()-5*864e5,dev:'SM-S918B, Android 14'},{id:'b'.repeat(16),cur:false,seen:Date.now()-9*864e5,first:null,dev:'Redmi <i>9</i>'},{id:'c'.repeat(16),cur:false,seen:Date.now(),first:Date.now(),dev:''}];
 srv.extra=(u,rq)=>{const p=u.pathname,m=rq.method();if(p==='/api/sessions')return{o:{sessions:L,mcpSeen:Date.now()}};if(/^\/api\/sessions\//.test(p)&&m==='DELETE'){srv.log.push(p.slice(-16));L=L.filter(x=>x.id!==p.slice(-16));return{o:{ok:true,closed:1}}}if(p==='/api/auth/logout-all'){srv.log.push('all');L=L.filter(x=>x.cur);return{o:{ok:true,closed:1}}}if(p==='/api/mcp/rotate'){srv.log.push('rotate');return{o:{mcp:'N'.repeat(40)}}}return null};
 await cloud(pg);await pg.click('#seBtn');await pg.waitForSelector('#seL');let t=await pg.innerText('#sheetIn');ok(t.includes('SM-S918B, Android 14')&&t.includes('это устройство')&&t.includes('Redmi <i>9</i>')&&t.includes('Устройство')&&/ИИ по адресу MCP\s+последний раз: сегодня/.test(t),'список: '+t);ok(await pg.locator('#seL [data-sex]').count()===2,'кнопка у этого устройства');
 await pg.click(`#seL [data-sex="${'b'.repeat(16)}"]`);ok((await pg.innerText('#sheetIn')).includes('Выйти на устройстве «Redmi <i>9</i>»?'),'нет вопроса');await pg.click('#askY');await pg.waitForFunction(()=>/адрес MCP/.test(document.getElementById('sheetIn').innerText));await pg.click('#sheetIn .btn.sec');
 await pg.waitForFunction(()=>document.querySelectorAll('#seL [data-sex]').length===1);ok(J(srv.log)===J(['b'.repeat(16)]),'запросы: '+J(srv.log));
 await pg.click('#seAll');await pg.click('#askY');await pg.waitForFunction(()=>/Сменить и адрес/.test(document.getElementById('sheetIn').innerText));await pg.click('#askY');await pg.waitForFunction(()=>/других устройствах входа нет/.test(document.getElementById('sheetIn').innerText));
 ok(J(srv.log.slice(1))==='["all","rotate"]'&&await ev(pg,()=>S.sync.mcp==='N'.repeat(40)),'адрес не сменился: '+J(srv.log));await pg.click('#sheetIn [data-close]');ok((await pg.innerText('#cloudBox')).includes('N'.repeat(40)),'на экране прежний адрес')});

await test('6.28: «Копии в облаке»: копии стираются кнопкой, спасённая перед заменой копия подписана',async pg=>{
 const srv=await linked(pg,null,GOOGLE);let V=[{updated:Date.now(),src:'app',info:{hist:2}},{updated:Date.now()-1e6,src:'Перед заменой данных',info:{hist:7}}];srv.extra=(u,rq)=>u.pathname==='/api/versions'?(rq.method()==='DELETE'&&(srv.log.push('del'),V=[]),{o:{versions:V,ok:true}}):null;
 await ev(pg,()=>cloudVersions());let t=await pg.innerText('#sheetIn');ok(t.includes('Перед заменой данных · тренировок 7')&&!t.includes('последние 40'),t);await pg.click('#cvDel');await pg.click('#sheetIn [data-close], #sheetIn .btn.sec');ok(!srv.log.length,'стёрто без согласия');
 await ev(pg,()=>cloudVersions());await pg.click('#cvDel');await pg.click('#askY');await pg.waitForFunction(()=>/Копии удалены/.test(document.getElementById('toast').textContent));ok(srv.log.length===1,J(srv.log));await ev(pg,()=>cloudVersions());ok((await pg.innerText('#sheetIn')).includes('Копий пока нет')&&!await pg.locator('#cvDel').count(),'список не пуст')});

await test('6.28: когда место в облаке кончается, «Облако и ИИ» предупреждает заранее',async pg=>{
 const srv=await linked(pg,()=>{S.trash=[{id:'n:x',at:Date.now(),v:'x'.repeat(30000)}]},GOOGLE);let fill=40;srv.extra=(u,rq)=>u.pathname==='/api/state'&&rq.method()==='PUT'?(srv.updated++,{o:{updated:srv.updated,fill}}):null;const send=async()=>{await ev(pg,async()=>{S.notes.squat=String(Math.random());save();clearTimeout(pushT);await push()});await idle(pg)};
 await send();await cloud(pg);ok(!await pg.locator('#clFill').count(),'предупреждает зря');fill=74;await send();await cloud(pg);ok((await pg.innerText('#clFill')).includes('74%'),'нет предупреждения');
 await pg.click('#clFillB');const t=await pg.innerText('#sheetIn');ok(t.includes('Место в облаке заканчивается')&&t.includes('корзина')&&!t.includes('Попробовать ещё раз')&&!t.includes('не уходят'),t)});

await test('6.28: свой сервер получает отдельный адрес MCP вместо токена',async pg=>{
 const srv=await linked(pg);let me=0;srv.extra=u=>u.pathname==='/api/me'?(me++,{o:{user:null,mcp:'W'.repeat(40),owner:true}}):null;await cloud(pg);await pg.waitForFunction(()=>S.sync.mcp);const t=await pg.innerText('#cloudBox');ok(t.includes('/mcp/'+'W'.repeat(40))&&!t.includes('t'.repeat(20)),'в адресе токен сервера');ok(!await pg.locator('#seBtn').count(),'список входов у своего сервера');await ev(pg,()=>renderCloud());ok(me===1,'лишние запросы: '+me)});

await test('6.28: отменённая правка ИИ не возвращается с телефона, где есть неотправленные правки',async pg=>{
 const srv=await linked(pg,()=>{S.food={days:{},snaps:[{id:'ph1',ts:Date.now(),d:today(),st:'wait',data:'data:image/jpeg;base64,/9j/AAAA'},{id:'ph2',ts:Date.now(),d:today(),st:'wait',data:'data:image/jpeg;base64,/9j/BBBB'}]};S.himp={days:{'2025-01-01':{st:100},'2025-01-05':{st:7}},wo:[],ts:5};delete S.settings.hrBg;delete S.settings.pipA});
 const act=async(f,g)=>{const before=cl(srv.state);f(srv.state);const ch=stampChanges(srv.state,before,Date.now());srv.updated++;return cl(ch)},phone=async t=>{await ev(pg,async t=>{S.notes.squat=t;save();clearTimeout(pushT);await push()},t);await idle(pg)};
 const ch=await act(s=>{s.himp={days:{'2025-01-01':{st:100,sl:400},'2025-01-02':{st:200},'2025-01-05':{st:7}},wo:[{d:'2025-01-02',t:'бег',min:30}],ts:Date.now()};s.settings.hrBg=true;s.settings.pipA=50;s.food.snaps.forEach(q=>{q.st='done';q.kcal=400;q.n=1;delete q.data});s.food.aiph=[{id:'p1',n:'Плов',st:'wait',ts:Date.now(),data:''}]});
 await phone('а');let r=await ev(pg,()=>[S.settings.hrBg,S.settings.pipA,Object.keys(S.himp.days).length,S.himp.wo.length,S.food.snaps.map(x=>x.st).join(),S.food.aiph.length]);ok(J(r)==='[true,50,3,1,"done,done",1]','правка ИИ не дошла: '+J(r));
 await pg.waitForTimeout(20);const u=undoChanges(srv.state,ch,Date.now());srv.updated++;ok(u.done===ch.length&&!u.skipped,J(u));
 /* телефон отмены ещё не видел: у него своя правка, а второй снимок человек убрал */
 await ev(pg,()=>{const q=S.food.snaps.find(x=>x.id==='ph2');q.st='del';delete q.data});await phone('б');const f=()=>ev(pg,()=>({b:'hrBg'in S.settings,p:'pipA'in S.settings,d:Object.fromEntries(Object.entries(S.himp.days).sort()),w:S.himp.wo.length,s:S.food.snaps.map(x=>[x.id,x.st,!!x.data]),a:(S.food.aiph||[]).length,n:S.notes.squat}));
 const good=r=>!r.b&&!r.p&&J(r.d)==='{"2025-01-01":{"st":100},"2025-01-05":{"st":7}}'&&r.w===0&&J(r.s)==='[["ph1","wait",true],["ph2","del",false]]'&&r.a===0&&r.n==='б';r=await f();ok(good(r),'на телефоне: '+J(r));ok(!('hrBg'in srv.state.settings)&&!srv.state.himp.days['2025-01-02'],'вернулось в облако');
 /* человек сам включил настройку: следующие слияния её не трогают; ИИ загрузил день заново: он на месте */
 await ev(pg,()=>{S.settings.hrBg=true});await act(s=>{s.himp.days['2025-01-02']={st:9};s.himp.ts=Date.now()});await phone('в');r=await f();ok(r.b&&r.d['2025-01-02'].st===9&&r.n==='в','после отмены: '+J(r));await act(s=>{s.profile.age=33});await phone('г');ok((await f()).b,'своя настройка пропала')});

await test('6.28: путь тренировки, которую записал ИИ без упражнений, виден в итогах',async pg=>{
 await ev(pg,()=>{S.hist=[{id:'1',ts:Date.now()-36e5,date:today(),title:'Пробежка',dur:1800,ex:[],km:5.2,src:'ai'}];save();histView(0)});ok(/дистанция\s*5,2 км/.test(await pg.innerText('#sheetIn')),await pg.innerText('#sheetIn'))});
};
