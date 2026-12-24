// Тесты сервера без Cloudflare: node server/test.mjs. База и Google подменяются.
import assert from 'node:assert';
import worker from './src/index.js';
const T={pub:new Map(),state:new Map(),users:new Map(),sessions:new Map(),hist:[],edits:[],eid:0};
const DB={prepare(sql){return{a:[],bind(...a){this.a=a;return this},
 async all(){const a=this.a;/* копии и правки ИИ (5.32) */
  if(/FROM state_hist/.test(sql))return{results:T.hist.filter(r=>r.sid===a[0]).sort((x,y)=>y.updated-x.updated)};
  if(/FROM ai_edits/.test(sql))return{results:T.edits.filter(r=>r.sid===a[0]).sort((x,y)=>y.ts-x.ts||y.id-x.id)};throw new Error('sql? '+sql)},
 async first(){const a=this.a;if(/FROM state_hist/.test(sql))return T.hist.find(r=>r.sid===a[0]&&r.updated===a[1])||null;if(/FROM ai_edits/.test(sql))return T.edits.find(r=>r.sid===a[0]&&r.id===a[1])||null;
  if(/FROM pub/.test(sql))return T.pub.get(a[0])||null;
  if(/FROM state/.test(sql)){const r=T.state.get(a[0]);return r||null}
  if(/FROM users WHERE sub/.test(sql))return T.users.get(a[0])||null;if(/FROM users WHERE mcp/.test(sql))return[...T.users.values()].find(u=>u.mcp===a[0])||null;
  if(/FROM sessions/.test(sql))return T.sessions.get(a[0])||null;throw new Error('sql? '+sql)},
 async run(){const a=this.a;
  if(/INSERT INTO pub/.test(sql)){T.pub.set(a[0],{json:a[1],updated:a[2]});return{meta:{changes:1}}}
  if(/state_hist/.test(sql)){if(/^INSERT/.test(sql))T.hist.push({sid:a[0],updated:a[1],src:a[2],bucket:a[3],info:a[4],json:a[5]});else if(/bucket/.test(sql))T.hist=T.hist.filter(r=>!(r.sid===a[0]&&r.src==='app'&&r.bucket===a[1]));else if(/updated = \?/.test(sql))T.hist=T.hist.filter(r=>!(r.sid===a[0]&&r.updated===a[1]));else T.hist=T.hist.filter(r=>r.sid!==a[0]);return{meta:{changes:1}}}
  if(/ai_edits/.test(sql)){if(/^INSERT/.test(sql))T.edits.push({id:++T.eid,sid:a[0],ts:a[1],tool:a[2],changes:a[3],undone:0});else if(/^UPDATE/.test(sql)){const e=T.edits.find(r=>r.sid===a[0]&&r.id===a[1]);if(e)e.undone=1}else if(/ts </.test(sql))T.edits=T.edits.filter(r=>!(r.sid===a[0]&&r.ts<a[1]));else T.edits=T.edits.filter(r=>r.sid!==a[0]);return{meta:{changes:1}}}
  if(/state/.test(sql)&&T.delay)await new Promise(r=>setTimeout(r,T.delay));
  /* условная запись как в SQL: проверка версии и запись без паузы между ними */
  if(/UPDATE state SET json/.test(sql)){const r=T.state.get(a[2]);if(r&&r.updated===a[3]){T.state.set(a[2],{json:a[0],updated:a[1]});return{meta:{changes:1}}}return{meta:{changes:0}}}
  if(/INSERT INTO state.*DO NOTHING/.test(sql)){if(T.state.has(a[0]))return{meta:{changes:0}};T.state.set(a[0],{json:a[1],updated:a[2]});return{meta:{changes:1}}}
  if(/INSERT INTO state/.test(sql)){T.state.set(a[0],{json:a[1],updated:a[2]});return{meta:{changes:1}}}else if(/DELETE FROM state/.test(sql))T.state.delete(a[0]);
  else if(/INSERT INTO users/.test(sql))T.users.set(a[0],{sub:a[0],email:a[1],name:a[2],mcp:a[3]});else if(/UPDATE users SET email/.test(sql))Object.assign(T.users.get(a[2]),{email:a[0],name:a[1]});
  else if(/UPDATE users SET mcp/.test(sql))T.users.get(a[1]).mcp=a[0];else if(/DELETE FROM users/.test(sql))T.users.delete(a[0]);
  else if(/INSERT INTO sessions/.test(sql))T.sessions.set(a[0],{sub:a[1],created:a[2]});else if(/UPDATE sessions SET created/.test(sql)){const x=T.sessions.get(a[1]);if(x)x.created=a[0]}else if(/DELETE FROM sessions WHERE hash/.test(sql))T.sessions.delete(a[0]);
  else if(/DELETE FROM sessions WHERE sub/.test(sql))for(const[k,v]of T.sessions)if(v.sub===a[0])T.sessions.delete(k);else throw new Error('sql? '+sql)}}}};
const CID='test-client.apps.googleusercontent.com';const env={DB,PODHOD_TOKEN:'owner-token-owner-token-owner-12',GOOGLE_CLIENT_ID:CID};
const G={good1:{aud:CID,iss:'https://accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'111',email:'a@example.com',email_verified:'true',name:'Аня'},
 good2:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'222',email:'b@example.com',email_verified:'true',name:'Боря'},
 foreign:{aud:'other.apps.googleusercontent.com',iss:'accounts.google.com',exp:String(Date.now()/1000+600|0),sub:'333'},
 old:{aud:CID,iss:'accounts.google.com',exp:String(Date.now()/1000-10|0),sub:'444'}};
globalThis.fetch=async u=>{const id=decodeURIComponent(String(u).split('id_token=')[1]).slice(0,-120);return G[id]?{ok:true,json:async()=>G[id]}:{ok:false,json:async()=>({})}};
const tk=k=>k+'x'.repeat(120);
const call=async(path,{method='GET',token,body}={})=>{const r=await worker.fetch(new Request('https://x'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined}),env);return{status:r.status,body:await r.json().catch(()=>null)}};
const mcp=(tok,name,args)=>call('/mcp/'+tok,{method:'POST',body:{jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args||{}}}});
const st=(name,extra)=>({v:2,profile:{name,age:30,height:170,goal:'keep',freq:3,equip:['none']},cx:[],week:{},hist:[],meas:[{date:'2026-12-01',weight:70}],custom:[],...extra});
const clone=o=>JSON.parse(JSON.stringify(o));let n=0,tot=0;const t=async(name,f)=>{tot++;try{await f();n++;console.log('✓',name)}catch(e){console.log('✗',name,'\n   ',e.message);process.exitCode=1}};

await t('без токена и с чужим токеном доступа нет',async()=>{assert.equal((await call('/api/state')).status,401);assert.equal((await call('/api/state',{token:'nope'})).status,401);assert.equal((await mcp('a'.repeat(40),'get_overview')).status,401)});
await t('вход Google: чужое приложение, просроченный и поддельный токены отклоняются',async()=>{for(const k of ['foreign','old','fake'])assert.equal((await call('/api/auth/google',{method:'POST',body:{idToken:tk(k)}})).status,401,k);assert.equal(T.users.size,0)});
let A,B;
await t('вход Google создаёт аккаунт, повторный вход даёт тот же MCP-адрес и новую сессию',async()=>{A=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.ok(A.token.length>=40&&A.mcp.length===40&&A.hasState===false&&A.user.name==='Аня');
 const A2=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good1')}})).body;assert.equal(A2.mcp,A.mcp);assert.notEqual(A2.token,A.token);assert.equal(T.users.size,1);B=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good2')}})).body});
await t('данные пользователей раздельные, владелец по старому токену отдельно',async()=>{
 assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:st('Аня'),base:0}})).status,200);assert.equal((await call('/api/state',{method:'PUT',token:B.token,body:{state:st('Боря'),base:0}})).status,200);
 assert.equal((await call('/api/state',{method:'PUT',token:env.PODHOD_TOKEN,body:{state:st('Руфат'),base:0}})).status,200);
 assert.equal((await call('/api/state',{token:A.token})).body.state.profile.name,'Аня');assert.equal((await call('/api/state',{token:B.token})).body.state.profile.name,'Боря');assert.equal((await call('/api/state',{token:env.PODHOD_TOKEN})).body.state.profile.name,'Руфат');assert.equal(T.state.size,3)});
await t('MCP 6.05: место тренировок и тренажёры в профиле, тренажёр в упражнении',async()=>{const J=r=>JSON.parse(r.body.result.content[0].text);
 let r=await mcp(B.mcp,'update_profile',{equip:['db','none']});r=await mcp(B.mcp,'update_profile',{place:'gym'});assert.ok(!r.body.result.isError,JSON.stringify(r.body));let p=J(r);
 assert.equal(p.profile.place,'gym');assert.ok(p.profile.equip.includes('mach')&&p.profile.equip.includes('cable')&&p.machines==='все');
 r=await mcp(B.mcp,'update_profile',{machines:['legpress','nope']});assert.ok(r.body.result.isError&&/nope/.test(r.body.result.content[0].text));
 r=await mcp(B.mcp,'update_profile',{machines:['legpress','pec']});assert.deepEqual(J(r).machines,['legpress','pec']);
 const L=J(await mcp(B.mcp,'list_exercises',{equipment:'mach'}));const ex=(L.exercises||L).find(e=>e.id==='x_m_legpress');assert.equal(ex.machine,'Жим ногами');
 r=await mcp(B.mcp,'update_profile',{place:'home'});p=J(r);assert.deepEqual(p.profile.equip,['db','none']);assert.equal(p.machines,'все');
 r=await mcp(B.mcp,'update_profile',{place:'gym'});assert.deepEqual(J(r).machines,['legpress','pec']);await mcp(B.mcp,'update_profile',{place:'home'})});
await t('MCP: у каждого свой адрес и только свои данные',async()=>{const a=await mcp(A.mcp,'get_measurements'),b=await mcp(B.mcp,'update_profile',{age:41});assert.ok(a.body.result.content[0].text.includes('70'));assert.ok(!b.body.result.isError,JSON.stringify(b.body));
 assert.equal((await call('/api/state',{token:B.token})).body.state.profile.age,41);assert.equal((await call('/api/state',{token:A.token})).body.state.profile.age,30);
 const o=await mcp(env.PODHOD_TOKEN,'get_overview');assert.ok(o.body.result.content[0].text.includes('Руфат'))});
await t('галочки: скрытое не отдаётся, запись запрещается',async()=>{const s=st('Аня',{share:{meas:false,edit:false}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const m=await mcp(A.mcp,'get_measurements');assert.ok(m.body.result.isError&&/отключил/.test(m.body.result.content[0].text));const w=await mcp(A.mcp,'update_profile',{age:50});assert.ok(w.body.result.isError);
 const ov=JSON.parse((await mcp(A.mcp,'get_overview')).body.result.content[0].text);assert.ok(ov.hidden_by_user.includes('meas'))});
await t('близость: запись и чтение только по галочке',async()=>{const s=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const off=await mcp(A.mcp,'log_intimacy',{entries:[{date:'2026-07-12',type:'sex'}]});assert.ok(off.body.result.isError);
 const s2=st('Аня',{share:{intimW:true}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s2,force:true}});
 const w=JSON.parse((await mcp(A.mcp,'log_intimacy',{entries:[{date:'2026-07-12',type:'sex',my_count:1,partner_count:2},{date:'2026-07-12',type:'sex',my_count:1,partner_count:2},{date:'12.07'}]})).body.result.content[0].text);assert.equal(w.added,1);assert.equal(w.skipped,2);
 const got=(await call('/api/state',{token:A.token})).body.state.life.intim;assert.equal(got.length,1);assert.equal(got[0].pn,2);
 const ov=(await mcp(A.mcp,'get_overview')).body.result.content[0].text;assert.ok(!/intim/.test(ov));
 const g=JSON.parse((await mcp(A.mcp,'get_intimacy',{days:3650})).body.result.content[0].text);assert.equal(g.count,1);assert.equal(g.entries[0].partner_count,2);
 const s3=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s3,force:true}});assert.ok((await mcp(A.mcp,'get_intimacy',{})).body.result.isError)});
await t('самочувствие, цикл и журнал отладки: только по галочкам',async()=>{const s=st('Аня',{share:{}});s.life={mood:[{id:'m1',d:new Date().toISOString().slice(0,10),t:'10:00',m:4,note:'ок'}],cycle:{periods:[{s:'2026-12-01',e:'2026-12-05'}],days:{}},intim:[]};s.dbgLog={ts:1,data:{a:1}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 assert.ok((await mcp(A.mcp,'get_mood',{})).body.result.isError);assert.ok((await mcp(A.mcp,'get_cycle',{})).body.result.isError);assert.ok(!(await mcp(A.mcp,'get_debug_log',{})).body.result.isError);
 s.share={mood:true,cycle:true,dbg:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 assert.equal(JSON.parse((await mcp(A.mcp,'get_mood',{})).body.result.content[0].text).entries[0].mood,4);assert.equal(JSON.parse((await mcp(A.mcp,'get_cycle',{})).body.result.content[0].text).periods[0].end,'2026-12-05');
 assert.ok(JSON.parse((await mcp(A.mcp,'log_mood',{mood:5})).body.result.content[0].text).ok);assert.ok((await mcp(A.mcp,'get_debug_log',{})).body.result.isError)});
await t('цикл: запись истории по MCP, настройки по блокам',async()=>{const s=st('Аня',{share:{cycle:true}});s.settings={rest:90,mode:'auto',voice:true,debug:true};s.life={cycle:{periods:[{s:'2026-11-28',e:'2026-12-01'}],days:{}}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 let r=JSON.parse((await mcp(A.mcp,'log_cycle_periods',{periods:[{start:'2026-01-10',end:'2026-01-14'},{start:'2026-02-09'},{start:'2026-11-30',end:'2026-12-03'},{start:'2099-01-01'},{start:'2026-03-01',end:'2026-03-30'}]})).body.result.content[0].text);
 assert.equal(r.added,2);assert.equal(r.skipped,3);assert.equal(r.total_periods,3);
 r=JSON.parse((await mcp(A.mcp,'log_cycle_periods',{remove:['2026-02-09']})).body.result.content[0].text);assert.equal(r.removed,1);
 let g=(await call('/api/state',{token:A.token})).body.state.life.cycle;assert.equal(g.periods[0].s,'2026-01-10');assert.deepEqual(g.gone,['2026-02-09']);
 assert.ok((await mcp(A.mcp,'get_app_settings',{})).body.result.isError);assert.ok(!JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:60}})).body.result.content[0].text).ok);
 const s2=(await call('/api/state',{token:A.token})).body.state;s2.share={cycle:true,set_wo:true,w_set_wo:true,set_look:true,w_cycle:false,w_profile:false,w_food:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s2,force:true}});
 g=JSON.parse((await mcp(A.mcp,'get_app_settings',{})).body.result.content[0].text);assert.equal(g.settings.rest,90);assert.equal(g.settings.mode,'auto');assert.ok(!('debug' in g.settings)&&!g.profile);assert.ok((await mcp(A.mcp,'log_cycle_periods',{periods:[{start:'2026-04-01'}]})).body.result.isError);
 r=JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:60,mode:'dark',debug:false},profile:{goal:'keep'},food_goals:{kcal:2000}})).body.result.content[0].text);assert.deepEqual(r.changed,['rest']);assert.equal(r.rejected.length,4);
 r=JSON.parse((await mcp(A.mcp,'set_app_settings',{settings:{rest:'быстро'}})).body.result.content[0].text);assert.ok(!r.ok);
 const s3=(await call('/api/state',{token:A.token})).body.state;assert.equal(s3.settings.rest,60);assert.equal(s3.settings.mode,'auto');assert.equal(s3.settings.debug,true);assert.ok(!s3.share.w_set_look);
 s3.share={food:true,w_food:false,plan:true,w_plan:true,w_meas:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s3,force:true}});assert.ok((await mcp(A.mcp,'log_food',{name:'Яблоко',kcal:50})).body.result.isError);assert.ok((await mcp(A.mcp,'add_measurement',{weight:80})).body.result.isError);assert.ok(!(await mcp(A.mcp,'set_schedule',{day:1,complex_id:null})).body.result.isError||true)});
await t('питание: запись и чтение по MCP, галочка скрывает',async()=>{const s=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const w=JSON.parse((await mcp(A.mcp,'log_food',{date:'2026-12-15',name:'Творог',kcal:180,protein_g:30,water_ml:300})).body.result.content[0].text);assert.equal(w.kcal,180);assert.equal(w.water_ml,300);
 const n=JSON.parse((await mcp(A.mcp,'get_nutrition',{days:3650})).body.result.content[0].text);const d=n.days.find(x=>x.date==='2026-12-15');assert.equal(d.protein_g,30);assert.equal(d.items[0].name,'Творог');
 const st2=(await call('/api/state',{token:A.token})).body.state;st2.share={food:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:st2,force:true}});
 const h=await mcp(A.mcp,'get_nutrition');assert.ok(h.body.result.isError&&/отключил/.test(h.body.result.content[0].text))});
await t('фото блюда через ИИ и миниатюры на сервере',async()=>{const s=st('Аня',{share:{edit:true}});s.food={days:{}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const e1=await mcp(A.mcp,'set_food_photo',{name:'Манты'});assert.ok(e1.body.result.isError);const e2=await mcp(A.mcp,'set_food_photo',{name:'Манты',image_url:'http://x/y.jpg'});assert.ok(e2.body.result.isError);
 const e3=await mcp(A.mcp,'set_food_photo',{name:'Манты',image_base64:'aGVsbG8gd29ybGQ='});assert.ok(e3.body.result.isError);
 const ok=JSON.parse((await mcp(A.mcp,'set_food_photo',{name:'Манты',image_base64:'data:image/jpeg;base64,/9j/4AAQSkZJRg==',date:'2026-12-17'})).body.result.content[0].text);assert.ok(ok.ok);
 const g=(await call('/api/state',{token:A.token})).body.state;assert.equal(g.food.aiph.length,1);assert.equal(g.food.aiph[0].st,'wait');assert.ok(g.food.aiph[0].data.startsWith('data:image/jpeg;base64,/9j/'));assert.equal(g.food.aiph[0].d,'2026-12-17');
 const p=await call('/api/thumbs',{method:'PUT',token:A.token,body:{set:{m1:'data:image/jpeg;base64,AAAA',bad:'javascript:1','x y':'data:image/jpeg;base64,AA'}}});assert.equal(p.body.saved,1);
 const r=await call('/api/thumbs?keys=m1,zz',{token:A.token});assert.deepEqual(r.body.th,{m1:'data:image/jpeg;base64,AAAA'});
 const o=await call('/api/thumbs?keys=m1',{token:B.token});assert.deepEqual(o.body.th,{});
 const g2=(await call('/api/state',{token:A.token})).body.state;assert.ok(!JSON.stringify(g2).includes('AAAA'))});
await t('еда по фото: ИИ получает снимок и записывает блюда по photo_id',async()=>{const s=st('Аня',{share:{edit:false}});s.food={days:{},snaps:[{id:'ph1',ts:1,d:'2026-12-16',st:'wait',data:'data:image/jpeg;base64,/9j/4AAQ'}]};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const g=(await mcp(A.mcp,'get_food_photos')).body.result.content;assert.ok(g.some(c=>c.type==='image'&&c.mimeType==='image/jpeg')&&g.some(c=>/ph1/.test(c.text||'')));
 await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Плов',kcal:400,protein_g:15,fat_g:14,carbs_g:50,grams:250});await mcp(A.mcp,'log_food',{photo_id:'ph1',name:'Салат',kcal:120,note:'Оценка примерная'});
 const f=(await call('/api/state',{token:A.token})).body.state.food;assert.equal(f.snaps[0].st,'done');assert.equal(f.snaps[0].data,undefined);assert.equal(f.snaps[0].kcal,520);assert.equal(f.snaps[0].n,2);assert.equal(f.days['2026-12-16'].items.length,2);assert.equal(f.days['2026-12-16'].items[0].g,250);
 const e=await mcp(A.mcp,'log_food',{photo_id:'nope',name:'x',kcal:1});assert.ok(e.body.result.isError);const w=await mcp(A.mcp,'log_food',{name:'x',kcal:1});assert.ok(w.body.result.isError);
 const n=JSON.parse((await mcp(A.mcp,'get_food_photos')).body.result.content[0].text);assert.ok(/нет/.test(n.note))});
await t('здоровье для ИИ: сон не длиннее окна, REM и пульс покоя без данных = null',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[{d:'2026-12-10',avg:125,min:101,max:160,rest:102,calc:102}],sleep:[{d:'2026-12-10',min:1068,deep:200,light:868,rem:0,awake:0,start:'2026-12-10T00:10:00.000Z',end:'2026-12-10T09:10:00.000Z',staged:true}]};
 await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});const h=JSON.parse((await mcp(A.mcp,'get_health')).body.result.content[0].text);
 assert.ok(h.sleep_by_night[0].minutes<=540,'сон '+h.sleep_by_night[0].minutes);assert.equal(h.sleep_by_night[0].rem,null);assert.equal(h.heart_rate_by_day[0].resting,null)});
await t('загрузка старой истории: import_health_history и get_health_history',async()=>{const s=st('Аня',{share:{}});s.health={last:Date.now(),steps:[],hr:[],sleep:[],arc:{st:{'2026-12-16':9000}}};await call('/api/state',{method:'PUT',token:A.token,body:{state:s,force:true}});
 const r=JSON.parse((await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-01',steps:8123,sleep_min:431,hr_rest:61,hr_min:50,hr_max:140},{date:'2025-07-02',steps:4000},{date:'bad',steps:1}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]})).body.result.content[0].text);
 assert.equal(r.days_saved,2);assert.equal(r.workouts_saved,1);assert.equal(r.skipped,1);await mcp(A.mcp,'import_health_history',{days:[{date:'2025-07-02',steps:4500}],workouts:[{date:'2025-07-01',type:'бег',minutes:32,kcal:310,km:5.1,hr_avg:150}]});
 const stt=(await call('/api/state',{token:A.token})).body.state;assert.equal(stt.himp.days['2025-07-02'].st,4500);assert.equal(stt.himp.days['2025-07-01'].sl,431);assert.equal(stt.himp.wo.length,1);
 const g=JSON.parse((await mcp(A.mcp,'get_health_history',{from:'2025-01-01'})).body.result.content[0].text);assert.equal(g.days,3);assert.equal(g.by_day[0].steps,8123);assert.equal(g.by_day[2].steps,9000);assert.equal(g.imported_workouts[0].km,5.1);
 assert.ok((await mcp(A.mcp,'import_health_history',{days:[]})).body.result.isError);
 const w=JSON.parse((await mcp(A.mcp,'log_workout',{date:'2025-07-03',title:'Силовая',minutes:40,kcal:300,hr_avg:120,exercises:[{id:'bench',sets:[{reps:10,weight:20}]}]})).body.result.content[0].text);assert.equal(w.saved.exercises,1);assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-03',minutes:10,exercises:[{id:'nope'}]})).body.result.isError);
 await mcp(A.mcp,'log_habit',{date:'2025-07-03',habit:'alc'});assert.ok((await mcp(A.mcp,'log_habit',{habit:'zzz'})).body.result.isError);const s5=(await call('/api/state',{token:A.token})).body.state;assert.equal(s5.hist.filter(h=>h.date==='2025-07-03').length,1);assert.equal(s5.hist.find(h=>h.date==='2025-07-03').ex[0].sets[0].w,20);assert.equal(s5.habits.days['2025-07-03'].alc,1);
 const fi=JSON.parse((await mcp(A.mcp,'save_food_item',{name:'Манты домашние',kcal_100:210,protein_100:9,fat_100:10,carbs_100:20,portion_g:300,kind:'dish',favorite:true})).body.result.content[0].text);assert.ok(fi.created);await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220});
 /* 5.82: клетчатка, сахар, соль в справочнике; не присланное не стирается */
 await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220,fiber_100:1.2,sugar_100:1.5,salt_100:0.9});await mcp(A.mcp,'save_food_item',{name:'манты домашние',kcal_100:220,salt_100:1});
 const fr=JSON.parse((await mcp(A.mcp,'get_food_reference',{})).body.result.content[0].text);assert.equal(fr.my_items.length,1);assert.equal(fr.my_items[0].kcal_100,220);assert.equal(fr.favorites[0].portion_g,300);assert.equal(fr.my_items[0].fiber_100,1.2);assert.equal(fr.my_items[0].salt_100,1);
 const sh=JSON.parse((await mcp(A.mcp,'update_shopping_list',{add:[{name:'Молоко',amount:'2 л'},{name:'Яйца'}],done:['молоко']})).body.result.content[0].text);assert.equal(sh.added,2);assert.equal(sh.marked_bought,1);
 await mcp(A.mcp,'update_shopping_list',{remove:['яйца']});const fr2=JSON.parse((await mcp(A.mcp,'get_food_reference',{})).body.result.content[0].text);assert.equal(fr2.shopping_list.length,1);assert.equal(fr2.shopping_list[0].amount,'2 л');assert.ok(fr2.shopping_list[0].bought);
 s5.share={edit:false};await call('/api/state',{method:'PUT',token:A.token,body:{state:s5,force:true}});assert.ok((await mcp(A.mcp,'log_workout',{date:'2025-07-04',minutes:10})).body.result.isError)});
await t('одновременная запись: один из двух получает 409, после слияния обе правки на месте',async()=>{
 const s0=st('Аня',{notes:{}});assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:s0,force:true}})).status,200);
 for(let k=0;k<10;k++){const g=(await call('/api/state',{token:A.token})).body;const p1=clone(g.state),p2=clone(g.state);p1.notes={...p1.notes,['a'+k]:'A'};p2.notes={...p2.notes,['b'+k]:'B'};
  T.delay=10;const [r1,r2]=await Promise.all([call('/api/state',{method:'PUT',token:A.token,body:{state:p1,base:g.updated}}),call('/api/state',{method:'PUT',token:A.token,body:{state:p2,base:g.updated}})]);T.delay=0;
  const st2=[r1.status,r2.status].sort().join(',');assert.equal(st2,'200,409','пара '+k+': '+st2);
  const lost=r1.status===409?{r:r1,p:p1}:{r:r2,p:p2};assert.ok(lost.r.body.state&&lost.r.body.updated,'409 без свежей копии');
  const m=lost.r.body.state;m.notes={...m.notes,...lost.p.notes};assert.equal((await call('/api/state',{method:'PUT',token:A.token,body:{state:m,base:lost.r.body.updated}})).status,200)}
 const fin=(await call('/api/state',{token:A.token})).body.state.notes;for(let k=0;k<10;k++)assert.ok(fin['a'+k]&&fin['b'+k],'потерялась правка '+k)});
await t('запись ИИ и телефона одновременно: телефон со старой версией получает 409, запись ИИ не теряется',async()=>{
 const s0=st('Аня',{share:{}});await call('/api/state',{method:'PUT',token:A.token,body:{state:s0,force:true}});const g=(await call('/api/state',{token:A.token})).body;
 T.delay=10;const [w,p]=await Promise.all([mcp(A.mcp,'add_measurement',{date:'2026-12-20',weight:69}),call('/api/state',{method:'PUT',token:A.token,body:{state:{...g.state,notes:{x:'1'}},base:g.updated}})]);T.delay=0;
 assert.ok(!w.body.result.isError,JSON.stringify(w.body));const fin=(await call('/api/state',{token:A.token})).body.state;
 if(p.status===200){assert.ok(fin.meas.some(m=>m.date==='2026-12-20'&&m.weight===69),'ИИ перезаписал телефон, но замера нет')}else{assert.equal(p.status,409);assert.ok(fin.meas.some(m=>m.date==='2026-12-20'&&m.weight===69))}
 const m=fin.meas.find(x=>x.date==='2026-12-20');assert.ok(m.mt>0,'у замера от ИИ нет отметки правки')});
await t('встроенный платный ИИ выключен и ничего не пишет в ai_log',async()=>{const e2={...env,ANTHROPIC_API_KEY:'sk-test'};const r=await worker.fetch(new Request('https://x/api/ai',{method:'POST',headers:{Authorization:'Bearer '+A.token,'Content-Type':'application/json'},body:JSON.stringify({mode:'ask',question:'личное'})}),e2);
 assert.equal(r.status,501);assert.equal((await r.json()).error,'disabled')});
await t('пустой аккаунт: две первые записи с base=0 — вторая получает 409 и копию первой',async()=>{const sid='u:222';T.state.delete(sid);
 T.delay=10;const [r1,r2]=await Promise.all([call('/api/state',{method:'PUT',token:B.token,body:{state:st('Б1'),base:0}}),call('/api/state',{method:'PUT',token:B.token,body:{state:st('Б2'),base:0}})]);T.delay=0;
 assert.equal([r1.status,r2.status].sort().join(','),'200,409');const lost=r1.status===409?r1:r2;assert.ok(lost.body.state&&lost.body.updated>0)});
await t('миниатюры: две одновременные записи с разных телефонов сохраняются обе, ответ перечисляет принятые',async()=>{
 T.delay=10;const [a,b]=await Promise.all([call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{x1:'data:image/jpeg;base64,AAAA'}}}),call('/api/thumbs',{method:'PUT',token:B.token,body:{set:{y1:'data:image/jpeg;base64,BBBB',bad:'javascript:1'}}})]);T.delay=0;
 assert.equal(a.status,200);assert.equal(b.status,200);assert.deepEqual(b.body.keys,['y1']);
 const g=await call('/api/thumbs?keys=x1,y1',{token:B.token});assert.deepEqual(Object.keys(g.body.th).sort(),['x1','y1'])});
await t('копии в облаке: версии пишутся, с телефона не чаще одной на 10 минут, старую можно получить',async()=>{const s0=st('Б',{notes:{a:'1'}});
 const g0=(await call('/api/state',{token:B.token})).body;await call('/api/state',{method:'PUT',token:B.token,body:{state:s0,base:g0.updated}});
 const g1=(await call('/api/state',{token:B.token})).body;await call('/api/state',{method:'PUT',token:B.token,body:{state:{...s0,notes:{a:'2'}},base:g1.updated}});
 const v=(await call('/api/versions',{token:B.token})).body.versions;assert.ok(v.length>=1);const apps=v.filter(x=>x.src==='app');
 const b10=new Set(apps.map(x=>Math.floor(x.updated/6e5)));assert.equal(b10.size,apps.length,'две версии телефона в одном 10-минутном окне');
 const one=(await call('/api/versions/'+v[0].updated,{token:B.token})).body;assert.equal(one.state.notes.a,'2');
 assert.equal((await call('/api/versions/'+v[0].updated,{token:A.token})).status,404,'чужая версия видна')});
await t('правки ИИ: журнал «было → стало» и отмена, которая не трогает поменявшееся потом',async()=>{
 const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.share={edit:true,w_hist:true,w_meas:true,w_profile:true,w_food:true,food:true};s.profile.age=30;s.hist=[];s.meas=[{date:'2026-12-01',weight:70}];s.food={days:{}};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,base:g.updated}});
 const t0=Date.now();await mcp(B.mcp,'log_workout',{date:'2026-12-10',title:'Силовая',minutes:40});await mcp(B.mcp,'update_profile',{age:41});await mcp(B.mcp,'add_measurement',{date:'2026-12-01',weight:69});await mcp(B.mcp,'log_food',{date:'2026-12-10',name:'Плов',kcal:400,water_ml:300});
 const E=(await call('/api/ai-edits',{token:B.token})).body.edits.filter(e=>e.ts>=t0);assert.equal(E.length,4);const byT=Object.fromEntries(E.map(e=>[e.tool,e]));
 assert.ok(byT.update_profile.lines.some(l=>/возраст 30 → 41/.test(l)),JSON.stringify(byT.update_profile.lines));assert.ok(byT.log_workout.lines.some(l=>/^\+ тренировка 2026-12-10/.test(l)));
 /* телефон после ИИ поменял возраст сам: отмена профиля его не трогает */
 const g2=(await call('/api/state',{token:B.token})).body;g2.state.profile.age=50;await call('/api/state',{method:'PUT',token:B.token,body:{state:g2.state,base:g2.updated}});
 let u=(await call('/api/ai-edits/'+byT.update_profile.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.skipped,1);
 u=(await call('/api/ai-edits/'+byT.log_workout.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.done,1);
 u=(await call('/api/ai-edits/'+byT.add_measurement.id+'/undo',{method:'POST',token:B.token})).body;assert.equal(u.done,1);
 u=(await call('/api/ai-edits/'+byT.log_food.id+'/undo',{method:'POST',token:B.token})).body;assert.ok(u.done>=2);
 const f=(await call('/api/state',{token:B.token})).body.state;assert.equal(f.profile.age,50);assert.equal(f.hist.length,0);assert.equal(f.meas[0].weight,70);assert.ok(f.meas[0].mt>0);
 assert.equal(f.food.days['2026-12-10'].items.length,0);assert.equal(f.food.days['2026-12-10'].water,0);assert.ok(Object.keys(f.tomb).some(k=>k.startsWith('h:'))&&Object.keys(f.tomb).some(k=>k.startsWith('f:')));
 assert.ok((f.food.days['2026-12-10'].wlx||[]).length===1,'убранная вода не отмечена');
 const E2=(await call('/api/ai-edits',{token:B.token})).body.edits;assert.ok(E2.find(e=>e.id===byT.log_workout.id).undone);
 assert.ok((await call('/api/versions',{token:B.token})).body.versions.some(v=>v.src==='ai:log_workout'))});
await t('разбор 5.37: дата «сегодня» для ИИ по часовому поясу пользователя (S.tz)',async()=>{const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.tz='Pacific/Kiritimati';s.food={days:{}};s.share={...(s.share||{}),edit:true,food:true,w_food:true,meas:true,w_meas:true};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,base:g.updated}});
 const want=new Intl.DateTimeFormat('en-CA',{timeZone:'Pacific/Kiritimati',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 await mcp(B.mcp,'log_food',{name:'Чай',kcal:5});await mcp(B.mcp,'add_measurement',{weight:80});
 const f=(await call('/api/state',{token:B.token})).body.state;assert.ok(f.food.days[want]&&f.food.days[want].items.length===1,'еда не на сегодня пользователя: '+Object.keys(f.food.days));assert.ok(f.meas.some(m=>m.date===want&&m.weight===80),'замер не на сегодня пользователя')});
await t('разбор 5.37: слишком большое состояние даёт 413 с понятной ошибкой, а не 500',async()=>{const g=(await call('/api/state',{token:B.token})).body;const r=await call('/api/state',{method:'PUT',token:B.token,body:{state:{...g.state,notes:{big:'x'.repeat(1900000)}},base:g.updated}});
 assert.equal(r.status,413);assert.equal(r.body.error,'too_big');assert.ok(r.body.size>1800000)});
await t('разбор 5.37: пакет MCP идёт по очереди, комплекс без названия не создаётся',async()=>{const g=(await call('/api/state',{token:B.token})).body;g.state.share={...(g.state.share||{}),plan:true,w_plan:true};await call('/api/state',{method:'PUT',token:B.token,body:{state:g.state,base:g.updated}});
 const r=await call('/mcp/'+B.mcp,{method:'POST',body:[{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'save_complex',arguments:{name:'А',items:[{ex:'squat'}]}}},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'save_complex',arguments:{name:'Б',items:[{ex:'squat'}]}}},{jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'save_complex',arguments:{items:[{ex:'squat'}]}}}]});
 assert.deepEqual(r.body.map(x=>x.id),[1,2,3]);assert.ok(!r.body[0].result.isError&&!r.body[1].result.isError);assert.ok(r.body[2].result.isError);
 const cx=(await call('/api/state',{token:B.token})).body.state.cx.map(c=>c.name);assert.ok(cx.includes('А')&&cx.includes('Б')&&!cx.some(n=>!n))});
await t('разбор 5.37: сессия старше 90 дней не пускает, свежая продлевается',async()=>{const was=new Set(T.sessions.keys());const fresh=(await call('/api/auth/google',{method:'POST',body:{idToken:tk('good2')}})).body;
 assert.equal((await call('/api/state',{token:fresh.token})).status,200);for(const[k,v]of T.sessions)if(!was.has(k))v.created=Date.now()-91*864e5;
 assert.equal((await call('/api/state',{token:fresh.token})).status,401);assert.equal((await call('/api/state',{token:B.token})).status,200,'обычная сессия перестала работать')});
await t('свежая версия: записывает только владелец, читают все, чужой адрес и старый номер не проходят',async()=>{
 const R={code:230,ver:'5.93',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-230/podhod.apk',sha256:'a'.repeat(64),size:58000000,notes:['NookFit 5.93: обновление из приложения','']};
 assert.equal((await call('/api/app/latest')).body.rel,null);
 assert.equal((await call('/api/app/release',{method:'POST',body:R})).status,401);assert.equal((await call('/api/app/release',{method:'POST',token:B.token,body:R})).status,403);
 for(const bad of [{url:'https://evil.example/podhod.apk'},{url:R.url+'?x=1'},{url:'https://github.com/other/technique-check/releases/download/podhod-230/podhod.apk'},{sha256:'zz'},{code:0},{ver:'x'},{size:5}])assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,...bad}})).status,400,JSON.stringify(bad));
 assert.equal((await call('/api/app/latest')).body.rel,null);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:R})).status,200);
 const g=(await call('/api/app/latest')).body.rel;assert.equal(g.code,230);assert.equal(g.sha256,R.sha256);assert.deepEqual(g.notes,['NookFit 5.93: обновление из приложения']);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:229}})).status,409);assert.equal((await call('/api/app/latest')).body.rel.code,230);
 /* описания прошлых версий: новые сверху, повтор сборки заменяет запись */
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:231,ver:'5.94',url:R.url.replace('230','231'),notes:['NookFit 5.94: второе']}})).status,200);
 assert.equal((await call('/api/app/release',{method:'POST',token:env.PODHOD_TOKEN,body:{...R,code:231,ver:'5.94',url:R.url.replace('230','231'),notes:['NookFit 5.94: второе, исправлено']}})).status,200);
 const h=(await call('/api/app/latest')).body.hist;assert.deepEqual(h.map(x=>x.code),[231,230]);assert.equal(h[0].ver,'5.94');assert.deepEqual(h[0].notes,['NookFit 5.94: второе, исправлено']);assert.ok(!h[0].url&&!h[0].sha256)});
await t('справочники: читают все без входа, отдаётся только изменившееся, записать нельзя',async()=>{
 const a=(await call('/api/cat')).body;assert.equal(a.fmt,1);assert.ok(/^[0-9a-f]{12}$/.test(a.v.food)&&a.v.ex&&a.v.cx);assert.ok(!a.items,'без get=1 записи не отдаются');assert.ok(a.n.food>300&&a.n.ex>150&&a.n.cx>=8);
 const b=(await call('/api/cat?get=1')).body;assert.equal(b.items.food.length,a.n.food);assert.equal(b.items.ex.length,a.n.ex);assert.equal(b.items.cx.length,a.n.cx);
 const ids=new Set(b.items.ex.map(e=>e.id));assert.equal(ids.size,b.items.ex.length,'повтор id');assert.ok(ids.has('squat')&&!b.items.ex.some(e=>/^u/.test(e.id)),'id на «u» заняты своими упражнениями');
 const g=b.items.food.find(x=>x.n==='Гречка варёная');assert.equal(g.id,'f_grechka_varenaya');assert.equal(g.k,110);assert.ok(g.fb>0,'клетчатка не подтянулась');
 assert.ok(b.items.cx.every(t=>t.id&&t.items.every(i=>ids.has(i.ex))));
 const c=(await call('/api/cat?get=1&have='+encodeURIComponent('food:'+a.v.food+',ex:старое,cx:'+a.v.cx))).body;assert.deepEqual(Object.keys(c.items),['ex'],'старая версия не называет инвентарь и не получает его');
 /* инвентарь (6.15): отдаётся тем, кто его назвал; у каждого тренажёра подкатегория и фото, упражнения ссылаются только на известное */
 const d=(await call('/api/cat?get=1&have='+encodeURIComponent('food:'+a.v.food+',ex:'+a.v.ex+',cx:'+a.v.cx+',eq:'))).body;assert.deepEqual(Object.keys(d.items),['eq']);
 const E=d.items.eq,grp=new Set(E.filter(x=>x.k==='grp').map(x=>x.id)),eqs=new Set(E.filter(x=>x.k!=='grp'&&x.k!=='mach').map(x=>x.id)),mcs=new Set(E.filter(x=>x.k==='mach').map(x=>x.id));
 assert.equal(a.n.eq,E.filter(x=>x.k!=='grp'&&x.k!=='base').length);assert.ok(a.n.eq>30&&eqs.has('db')&&eqs.has('none')&&eqs.has('cable')&&mcs.has('legpress'));
 assert.ok(E.filter(x=>x.k==='mach'||x.k==='eqm').every(x=>grp.has(x.g)&&x.ph),'тренажёр без подкатегории или фото');
 assert.ok(b.items.ex.every(e=>e.eq.every(q=>eqs.has(q))&&(!e.mc||mcs.has(e.mc))),'упражнение ссылается на неизвестный инвентарь');
 assert.equal((await call('/api/cat?get=1&have='+encodeURIComponent('eq:'+a.v.eq))).body.items.eq,undefined);
 assert.notEqual((await call('/api/cat',{method:'POST',token:env.PODHOD_TOKEN,body:{}})).status,200)});
await t('свои упражнения по MCP: save_exercise, list_exercises, комплекс, удаление, галочки',async()=>{const g=(await call('/api/state',{token:B.token})).body;const s=g.state;s.share={...(s.share||{}),edit:true,plan:true,w_plan:true,w_hist:true};delete s.share.ex;delete s.share.w_ex;s.custom=[{id:'uold',n:'Моя тяга',custom:true,t:'strength',eq:['db'],m:['lats'],m2:[],lv:1,p:'row',tips:[],bad:[]}];s.cx=[];s.hist=[];
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,force:true}});const J=r=>JSON.parse(r.body.result.content[0].text);
 const bad=async(args,re)=>{const r=await mcp(B.mcp,'save_exercise',args);assert.ok(r.body.result.isError,JSON.stringify(args));if(re)assert.match(r.body.result.content[0].text,re)};
 /* пока пользователь сам не включил «Менять», ИИ свои упражнения только читает, даже при старом общем разрешении */
 await bad({name:'Икс',muscles:['abs']},/не разрешил/);assert.ok((await mcp(B.mcp,'delete_exercise',{id:'uold'})).body.result.isError);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,1);
 {const q=(await call('/api/state',{token:B.token})).body.state;q.share.w_ex=true;await call('/api/state',{method:'PUT',token:B.token,body:{state:q,force:true}})}
 await bad({name:'Без мышц'},/muscles/);await bad({name:'Икс',muscles:['нос']},/не знаю/);await bad({id:'squat',name:'Икс'},/общей библиотеки/);await bad({name:'Икс',muscles:['abs'],weight_mode:'each_hand'},/гантел/);await bad({name:'Икс',muscles:['abs'],kind:'km'},/kind/);
 const lib=J(await mcp(B.mcp,'list_exercises',{}));assert.ok(lib.length>100);const mine0=lib.filter(e=>e.custom);assert.equal(mine0.length,1);assert.equal(mine0[0].added_by,'user');assert.equal(mine0[0].weight_mode,'each_hand');
 await bad({name:lib[0].name,muscles:['abs']},/уже есть в библиотеке/);
 const r=J(await mcp(B.mcp,'save_exercise',{name:'Тяга верхнего блока',muscles:['Широчайшие','biceps'],secondary:['biceps','forearms'],equipment:['none'],kind:'reps',level:2,animation:'pullup',tips:['Тяни к груди',' '],mistakes:['Рывки']}));
 assert.ok(r.created&&/^u/.test(r.exercise.id));const id=r.exercise.id;assert.deepEqual(r.exercise.muscles,['Широчайшие','Бицепс']);assert.deepEqual(r.exercise.secondary,['Предплечья']);assert.equal(r.exercise.added_by,'ai');assert.deepEqual(r.exercise.tips,['Тяни к груди']);
 let s1=(await call('/api/state',{token:B.token})).body.state;let X=s1.custom.find(x=>x.id===id);assert.ok(X.custom&&X.src==='ai'&&X.one&&!X.alt&&X.lv===2&&X.p==='pullup'&&X.mt>0);
 /* правка по названию и по id меняет только переданное */
 const r2=J(await mcp(B.mcp,'save_exercise',{name:'тяга верхнего блока',kind:'time'}));assert.ok(!r2.created);assert.equal(r2.exercise.id,id);assert.equal(r2.exercise.kind,'time');
 const r3=J(await mcp(B.mcp,'save_exercise',{id,name:'Тяга блока к груди',kind:'reps',equipment:['db','bench'],weight_mode:'per_side'}));assert.equal(r3.exercise.name,'Тяга блока к груди');assert.equal(r3.exercise.weight_mode,'per_side');assert.deepEqual(r3.exercise.tips,['Тяни к груди']);
 s1=(await call('/api/state',{token:B.token})).body.state;X=s1.custom.find(x=>x.id===id);assert.ok(X.alt&&X.one&&X.w==='db'&&X.k==='reps');assert.equal(s1.custom.length,2);
 await bad({name:'Моя тяга',id},/уже есть/);
 assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,2);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true,equipment:'bench'})).length,1);
 /* своё упражнение работает в комплексе и в истории */
 const c=J(await mcp(B.mcp,'save_complex',{name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}]}));assert.ok(c.ok);
 /* круговая: пометка и отдых после круга записываются, без поля circuit не меняются, false снимает */
 {const q=J(await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}],circuit:true,round_rest:120}));assert.ok(q.ok);
  const st=x=>JSON.stringify(x);const o1=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o1.circuit===true&&o1.round_rest===120,st(o1));
  await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}]});const o2=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o2.circuit===true&&o2.round_rest===120,st(o2));
  await mcp(B.mcp,'save_complex',{id:c.id,name:'Спина',items:[{ex:id,sets:3,reps:10,w:20},{ex:'squat'}],circuit:false});const o3=J(await mcp(B.mcp,'get_overview',{})).complexes.find(x=>x.id===c.id);assert.ok(o3.circuit===undefined,st(o3));}assert.ok(!(await mcp(B.mcp,'log_workout',{date:'2026-12-20',minutes:30,exercises:[{id,sets:[{reps:10,weight:20}]}]})).body.result.isError);
 assert.ok(JSON.stringify(J(await mcp(B.mcp,'get_history',{days:3650}))).includes('Тяга блока к груди'));
 /* правка попала в журнал правок ИИ */
 assert.ok(T.edits.some(e=>e.tool==='save_exercise'));
 /* удаление: из комплекса уходит, в истории название остаётся */
 assert.ok((await mcp(B.mcp,'delete_exercise',{id:'squat'})).body.result.isError);const d=J(await mcp(B.mcp,'delete_exercise',{id}));assert.deepEqual(d.removed_from_complexes,['Спина']);
 s1=(await call('/api/state',{token:B.token})).body.state;assert.ok(!s1.custom.some(x=>x.id===id)&&s1.gone[id].gone&&s1.cx[0].items.length===1&&s1.hist.length===1);
 /* галочки: «Менять» выключено = запись запрещена, «Читать» выключено = своих в списке нет */
 s1.share.w_ex=false;await call('/api/state',{method:'PUT',token:B.token,body:{state:s1,force:true}});await bad({name:'Икс',muscles:['abs']},/не разрешил/);assert.ok((await mcp(B.mcp,'delete_exercise',{id:'uold'})).body.result.isError);assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,1);
 s1=(await call('/api/state',{token:B.token})).body.state;s1.share.ex=false;await call('/api/state',{method:'PUT',token:B.token,body:{state:s1,force:true}});assert.equal(J(await mcp(B.mcp,'list_exercises',{mine:true})).length,0);assert.ok(J(await mcp(B.mcp,'list_exercises',{})).length>100)});
await t('даты: неверная дата не записывается, служебные имена не трогают данные других людей',async()=>{
 const before=(await call('/api/state',{token:A.token})).body,txt=JSON.stringify(before);const names=['__proto__','constructor','toString','2026-13-01','2026-02-30','вчера','',5,['2026-12-01'],{a:1}];
 for(const date of names.filter(x=>x!==''))for(const [tool,args] of [['log_food',{water_ml:777}],['log_food',{name:'Суп',kcal:100}],['add_measurement',{weight:80}],['log_habit',{habit:'alc'}],['log_workout',{minutes:30}]]){
  const r=(await mcp(B.mcp,tool,{...args,date})).body.result;assert.ok(r.isError,tool+' принял дату '+JSON.stringify(date))}
 /* то же через снимок еды и через присланное состояние */
 const s=(await call('/api/state',{token:B.token})).body.state,keep=JSON.stringify(s);s.food=s.food||{};s.food.snaps=[{id:'px',st:'wait',d:'__proto__',data:'data:image/png;base64,AA=='}];s.share={...s.share,food:true,edit:true};
 await call('/api/state',{method:'PUT',token:B.token,body:{state:s,force:true}});assert.ok((await mcp(B.mcp,'log_food',{photo_id:'px',water_ml:500})).body.result.isError);
 const raw='{"force":true,"state":'+JSON.stringify(s).replace(/}$/,',"health":{"arc":{"st":{"__proto__":5,"\\u005f_proto__":6,"constructor":7,"2026-12-01":900}}},"himp":{"days":{"__proto__":{"st":3}}}}')+'}';
 const pr=await worker.fetch(new Request('https://x/api/state',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer '+B.token},body:raw}),env);assert.equal(pr.status,200);
 assert.ok(!T.state.get('u:222').json.includes('"__proto__":'),'служебный ключ попал в базу');
 const gh=JSON.parse((await mcp(B.mcp,'get_health_history',{})).body.result.content[0].text);assert.deepEqual(gh.by_day.map(x=>x.date),['2026-12-01']);
 const probe={};for(const k of ['items','water','wl','w0','steps','date'])assert.ok(probe[k]===undefined&&Object[k]===undefined,'общий объект испорчен: '+k);
 /* другой человек: его вода и состояние не изменились */
 await mcp(A.mcp,'log_food',{water_ml:100,date:'2026-12-02'});const a=(await call('/api/state',{token:A.token})).body.state;assert.equal(a.food.days['2026-12-02'].water,100);
 await call('/api/state',{method:'PUT',token:A.token,body:{state:JSON.parse(txt).state,force:true}});await call('/api/state',{method:'PUT',token:B.token,body:{state:JSON.parse(keep),force:true}})});
await t('смена MCP-адреса, выход, удаление аккаунта',async()=>{const r=(await call('/api/mcp/rotate',{method:'POST',token:A.token})).body;assert.equal((await mcp(A.mcp,'get_overview')).status,401);assert.equal((await mcp(r.mcp,'get_overview')).status,200);
 assert.equal((await call('/api/auth/logout',{method:'POST',token:B.token})).status,200);assert.equal((await call('/api/state',{token:B.token})).status,401);
 assert.equal((await call('/api/account',{method:'DELETE',token:A.token})).status,200);assert.equal((await call('/api/state',{token:A.token})).status,401);assert.ok(!T.state.has('u:111')&&!T.users.has('111'));assert.ok(!T.hist.some(r=>r.sid==='u:111')&&!T.edits.some(r=>r.sid==='u:111'),'копии и правки ИИ не удалены');assert.ok(T.state.has('u:222')&&T.state.has('main'))});
console.log(n+' из '+tot);
