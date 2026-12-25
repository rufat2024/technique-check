/* 6.30: политика содержимого страниц. Выполняются только наши файлы и те встроенные скрипты, чьи отпечатки стоят в политике: код, попавший на страницу через чужой текст, не запустится.
   Поменял встроенный <script> в app/index.html или index.html: node app/build/csp.mjs, отпечатки перепишутся. Тест «6.30: политика страниц…» сверяет их.
   Стоит в <meta> сразу после charset: запасной скрипт Capacitor вставляется раньше, в самое начало <head>, и под неё не попадает. */
import crypto from 'crypto';import fs from 'fs';import path from 'path';import {fileURLToPath,pathToFileURL} from 'url';
export const PAGES={
 /* https: в connect-src нужен, потому что в «Облаке» можно указать свой сервер */
 'app/index.html':h=>`default-src 'self'; script-src 'self' ${h}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https: data: blob:; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`,
 /* 'unsafe-eval': без него WebView до 97-й версии не запускает WebAssembly, на котором работает распознавание */
 'index.html':h=>`default-src 'self'; script-src 'self' 'unsafe-eval' ${h}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`};
/* отпечатки считаются как в браузере: переводы строк Windows он приводит к обычным */
export const hashes=html=>[...html.replace(/\r\n?/g,'\n').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>`'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
const META=/<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
export function withCsp(name,html){const m=`<meta http-equiv="Content-Security-Policy" content="${PAGES[name](hashes(html).join(' '))}">`;
 if(META.test(html))return html.replace(META,()=>m);const c='<meta charset="utf-8">';if(!html.includes(c))throw new Error(name+': нет '+c);return html.replace(c,()=>c+m)}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
 for(const n of Object.keys(PAGES)){const f=path.join(root,n),a=fs.readFileSync(f,'utf8'),b=withCsp(n,a);if(a!==b)fs.writeFileSync(f,b);console.log(n,a===b?'без изменений':'отпечатки обновлены')}}
