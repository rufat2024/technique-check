/* 6.30: политика содержимого страниц (app/build/csp.mjs): выполняется только наш код. Что она ничего не ломает, проверяют все остальные тесты: запрет попадает в ошибки страницы (e2e.mjs, open) */
import fs from 'fs';import path from 'path';import {withCsp,hashes} from '../../build/csp.mjs';
export default async({test,ok,ev,ROOT})=>{
 const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
 await test('6.30: политика страниц стоит первой, отпечатки встроенных скриптов свежие, обработчиков в разметке нет',async()=>{
  for(const f of['app/index.html','index.html']){const s=read(f);ok(withCsp(f,s)===s,f+': отпечатки устарели, запусти node app/build/csp.mjs');ok(/^<!DOCTYPE html>\s*<html[^>]*>\s*<head>\s*<meta charset="utf-8"><meta http-equiv="Content-Security-Policy"/i.test(s),f+': до политики стоит что-то ещё');ok(hashes(s).length===3,f+': встроенных скриптов '+hashes(s).length)}
  const js=fs.readdirSync(path.join(ROOT,'app')).filter(f=>f.endsWith('.js')),bad=[...js.map(f=>'app/'+f),'app/index.html','index.html'].filter(f=>/<[a-z][^<>]*\son[a-z]+=["'\\]/.test(read(f).replace(/onerror=null/g,'')));ok(!bad.length,'обработчик в разметке не сработает: '+bad)});
 await test('6.30: чужой код в тексте страницы не запускается: ни обработчик, ни скрипт с другого адреса, ни встроенный',async pg=>{
  const r=await ev(pg,async()=>{window.__x=0;const v=[];document.addEventListener('securitypolicyviolation',e=>v.push(e.effectiveDirective));const d=document.createElement('div');document.body.appendChild(d);
   d.innerHTML='<img src="img/нет.png" onerror="window.__x++"><svg onload="window.__x++"></svg><a href="javascript:window.__x++" id="xj">x</a><iframe srcdoc="<script>parent.__x++<\/script>"></iframe>';document.getElementById('xj').click();
   for(const o of[{textContent:'window.__x++'},{src:'https://evil.invalid/x.js'},{src:'data:text/javascript,window.__x++'}]){const s=document.createElement('script');Object.assign(s,o);d.appendChild(s)}await new Promise(q=>setTimeout(q,400));d.remove();return{x:window.__x,v}});
  ok(r.x===0&&r.v.length>=4,JSON.stringify(r));ok(pg.errs.length>=4&&pg.errs.every(e=>/Content Security Policy/.test(e)),'запреты не видны тестам: '+pg.errs);pg.errs.length=0});
 await test('6.30: в «Самочувствии» нет рисунка симптома: остаётся подпись, пустого места нет',async pg=>{
  const n=await ev(pg,async()=>{const d=document.createElement('div');d.innerHTML='<i><img src="img/cy/нет.webp" alt="" data-rmerr></i>';document.body.appendChild(d);await new Promise(q=>setTimeout(q,300));const n=d.querySelectorAll('img').length;d.remove();return n});ok(n===0,'битая картинка осталась')});
};
