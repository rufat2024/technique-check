/* Ссылки на комплекс открывает приложение: node links.mjs <AndroidManifest.xml> <app.js>
   https://<сервер>/k/<код>: сервер берётся из SERVER в app.js, поэтому при переезде меняется в одном месте. Android 12+ открывает такую ссылку
   в приложении, только если сервер подтвердил подпись (/.well-known/assetlinks.json, server/src/cxlink.js), иначе остаётся браузер;
   nookfit://k/<код>: кнопка «Открыть в NookFit» на странице комплекса. Что с ссылкой делать, решает app/cxlink.js: без нажатия человека ничего не добавляется */
import fs from 'node:fs';
const [,, M, A] = process.argv, host = (/^const SERVER='https:\/\/([a-z0-9.-]+)'/m.exec(fs.readFileSync(A, 'utf8')) || [])[1];
if (!host) throw new Error('в app.js не найден адрес сервера (SERVER)');
const s = fs.readFileSync(M, 'utf8'), at = s.search(/<activity\b[^>]*android:name="[^"]*MainActivity"/), end = s.indexOf('</activity>', at);
if (at < 0 || end < 0) throw new Error('в манифесте не найден MainActivity');
if (s.includes('android:scheme="nookfit"')) throw new Error('ссылки уже в манифесте');
const f = (attr, data) => `    <intent-filter${attr}>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data ${data} />
            </intent-filter>
        `;
fs.writeFileSync(M, s.slice(0, end) + f(' android:autoVerify="true"', `android:scheme="https" android:host="${host}" android:pathPrefix="/k/"`) + f('', 'android:scheme="nookfit" android:host="k"') + s.slice(end));
console.log('ссылки: https://' + host + '/k/ и nookfit://k/');
