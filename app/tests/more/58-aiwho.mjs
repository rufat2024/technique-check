/* 6.33: главный ИИ NookFit, свой ИИ по MCP рядом как второй вариант; галочки «Чем помогает мой ИИ» */
export default async({test,ok,ev})=>{
const J=JSON.stringify,on=pg=>ev(pg,()=>{S.sync={url:SERVER,base:4,at:Date.now(),google:true,token:'t'.repeat(48),user:{email:'a@example.com'},mcp:'x'};push=pull=async()=>true;api=async()=>({status:200,body:{on:true,left:9,max:15}});window.fetch=async(u,o)=>{(window.__f=window.__f||[]).push([String(u),o&&o.body]);return new Response('data: {"t":"Ответ."}\n\ndata: {"end":1,"left":8}\n\n',{headers:{'Content-Type':'text/event-stream'}})};window.open=u=>{window.__o=u};CH.on=true;S.settings.aiApp='claude'});

await test('Кто отвечает: по умолчанию ИИ NookFit, готовая просьба уходит ему, до согласия вопрос ждёт в поле',async pg=>{
 await on(pg);await ev(pg,()=>{show('sum');renderSum()});const B='#sumPage [data-blk=ai] ';ok(await pg.locator(B+'[data-aiby=nf].on').count()===1&&await pg.locator(B+'[data-openchat]').count()===1&&await pg.locator(B+'[data-ain]').count()===4&&!await pg.locator(B+'[data-aiq]').count(),'главный не наш: '+await pg.innerText(B));
 await pg.click(B+'[data-ain=week]');await pg.waitForSelector('#aich.on');ok(await ev(pg,()=>!(window.__f||[]).length&&/Разбери мою неделю/.test(CH.draft)),'ушло без согласия');await pg.click('#aich [data-ch=ok]');ok((await pg.inputValue('#chQ')).startsWith('Разбери мою неделю'),'вопрос потерялся');
 await ev(pg,()=>{closeFull('aich');CH.draft='';show('sum')});await pg.click(B+'[data-ain=eat]');await pg.waitForFunction(()=>CH.log.some(m=>m.r==='a'));const r=await ev(pg,()=>({q:JSON.parse(window.__f[0][1]).q,u:window.__f[0][0],o:window.__o||''}));ok(/ужин/.test(r.q)&&/api\/chat/.test(r.u)&&!r.o,J(r))});

await test('Кто отвечает: переключатель «мой ИИ» открывает своё приложение, выбор помнится, снятая галочка убирает дело',async pg=>{
 await on(pg);await ev(pg,()=>{show('sum');renderSum()});const B='#sumPage [data-blk=ai] ';await pg.click(B+'[data-aiby=own]');ok((await pg.innerText(B+'.aiws')).includes('Claude')&&await pg.locator(B+'[data-aiq]').count()===4&&!await pg.locator(B+'[data-openchat]').count(),'не переключилось');
 await pg.click(B+'[data-aiq="0"]');await pg.waitForFunction(()=>window.__o,null,{timeout:4000});ok(await ev(pg,()=>/^https:\/\/claude\.ai\//.test(window.__o||'')&&S.settings.aiBy==='own'),'своё приложение не открылось');
 await ev(pg,()=>{renderSum()});ok(await pg.locator(B+'[data-aiby=own].on').count()===1,'выбор забыт');
 await ev(pg,()=>{meGrp='cloud';show('me');renderCloud()});ok(await pg.locator('#aiwBox [role=switch]').count()===4&&(await pg.innerText('#aiwBox')).includes('Главный в приложении ИИ NookFit'),'нет галочек');await pg.click('#aiwBox [data-aiwt=photo]');ok(await pg.getAttribute('#aiwBox [data-aiwt=photo]','aria-checked')==='false','галочка');
 await ev(pg,()=>{show('sum');renderSum()});ok(await pg.locator(B+'[data-aiq="2"]').count()===0&&await pg.locator(B+'[data-aiq]').count()===3,'снятое дело осталось');
 await ev(pg,()=>{S.settings.aiTask={week:false,plan:false,photo:false,eat:false};renderSum()});ok(await pg.locator(B+'.aiws').count()===0&&await pg.locator(B+'[data-ain]').count()===4,'всё снято — остаётся наш')});

await test('Кто отвечает: наш ИИ выключен на сервере — остаются просьбы своему ИИ; узкий экран не ломает',async pg=>{
 await on(pg);await ev(pg,()=>{CH.on=false;show('sum');renderSum()});const B='#sumPage [data-blk=ai] ';ok(await pg.locator(B+'[data-aiq]').count()===4&&!await pg.locator(B+'[data-openchat]').count(),'выключенный предлагается');
 await ev(pg,()=>{CH.on=true;S.settings.aiBy='nf';renderSum()});await pg.setViewportSize({width:320,height:640});const w=await ev(pg,()=>{const e=document.querySelector('#sumPage .aiws');return[document.documentElement.scrollWidth,Math.min(...[...e.querySelectorAll('button')].map(b=>b.offsetHeight))]});ok(w[0]<=320&&w[1]>=44,J(w))});
};
