/* Общие проверки исходников: то, что ломает приложение на старом движке (WebView 95) или молча */
export default async({test,ok,fs,path,ROOT})=>{
 await test('Исходники: каждый скрипт из index.html есть на месте, лишних нет',async()=>{
  const html=fs.readFileSync(path.join(ROOT,'app/index.html'),'utf8'),inc=[...html.matchAll(/<script src="([\w.]+\.js)"/g)].map(m=>m[1]);
  ok(inc.length>60&&new Set(inc).size===inc.length,'скрипт подключён дважды или список не прочитан: '+inc.length);
  for(const f of inc)ok(fs.existsSync(path.join(ROOT,'app',f)),'нет файла '+f)});
};
