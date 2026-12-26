/* 6.38: сервер переехал на api.nookfit.app. Прежний адрес в телефоне читается как новый, а если новый не открылся, приложение ходит через прежний */
const NEW='https://api.nookfit.app',WAS='https://podhod.rufat2005.workers.dev';
export default async({test,ok,ev,real})=>{
const page=async on=>{const pg=await real({at:'2026-12-27T10:00:00',demo:1}),L=[];const J=(rt,o,s=200)=>rt.fulfill({status:s,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(o)});
 await pg.route(NEW+'/**',rt=>{L.push(['new',rt.request().method(),new URL(rt.request().url()).pathname]);return on.up?J(rt,{at:'new'}):rt.abort()});
 await pg.route(WAS+'/**',rt=>{L.push(['was',rt.request().method(),new URL(rt.request().url()).pathname]);return on.was?J(rt,{at:'was'}):rt.abort()});
 await ev(pg,u=>{clearTimeout(pushT);window.schedulePush=()=>{};schedulePush=()=>{};S.sync={url:u,token:'t'.repeat(20),mcp:'m'.repeat(40),base:3};S.dirty=false},WAS);await pg.waitForTimeout(300);await ev(pg,()=>{srvOld=false});L.length=0;return{pg,L}};
await test('6.38: вход со старым адресом сам переходит на новый, токен и адрес MCP те же, свой сервер не меняется',async()=>{const{pg,L}=await page({up:1,was:1});
 const r=await ev(pg,async()=>({b:(await api('/api/me')).body.at,mcp:mcpUrl(),link:cxlParse('https://podhod.rufat2005.workers.dev/k/7k2m9xqa4hwt'),mine:cxlMine(),tok:S.sync.token.length}));
 ok(r.b==='new'&&r.mcp===NEW+'/mcp/'+'m'.repeat(40)&&r.link.at===NEW&&r.mine===NEW&&r.tok===20,JSON.stringify(r));ok(!L.some(x=>x[0]==='was'),'ходил на старый: '+JSON.stringify(L));
 ok(await ev(pg,()=>{S.sync.url='https://moj.example/';return apiUrl('/x')})==='https://moj.example/x','чужой адрес подменён')});
await test('6.38: новый адрес не открылся: чтение сразу идёт через старый, запись сама не повторяется, дальше всё через старый',async()=>{const{pg,L}=await page({up:0,was:1});
 let r=await ev(pg,async()=>{try{await api('/api/bond',{method:'POST',body:'{}'});return'прошло'}catch(e){return'сбой'}});ok(r==='сбой','запись');ok(!L.some(x=>x[0]==='was'&&x[1]==='POST'),'запись повторилась сама');
 r=await ev(pg,async()=>(await api('/api/bond',{method:'POST',body:'{}'})).body.at);ok(r==='was','вторая запись: '+r);
 await ev(pg,()=>{srvOld=false});r=await ev(pg,async()=>(await api('/api/me')).body.at);ok(r==='was','чтение: '+r);const n=L.filter(x=>x[0]==='new').length;await ev(pg,()=>api('/api/me'));ok(L.filter(x=>x[0]==='new').length===n,'снова стучался на новый')});
await test('6.38: нет связи совсем или запрос отменён: ошибка как раньше, на старый адрес не переключаемся',async()=>{const{pg}=await page({up:0,was:0});
 ok(await ev(pg,async()=>{let e1=0;try{await api('/api/me')}catch(e){e1=1}return e1&&!srvOld}),'переключился без ответа');
 ok(await ev(pg,async()=>{const f=window.fetch;window.fetch=(u,o)=>new Promise((q,no)=>o.signal.addEventListener('abort',()=>no(new DOMException('x','AbortError'))));let e1=0;try{await api('/api/me',{ms:200})}catch(e){e1=1}window.fetch=f;return e1&&!srvOld}),'отмена приняла за сбой адреса')});
};
