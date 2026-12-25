/* Приглашение в «Вызов с другом» открывает приложение: node duel-link.mjs <AndroidManifest.xml>
   nookfit://d/<код> — кнопка «Открыть в NookFit» на странице приглашения (server/src/duel.js, duelPage). Что делать с кодом, решает app/duel.js:
   без согласия человека вызов не принимается */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export function withDuel(s) {
  const at = s.search(/<activity\b[^>]*android:name="[^"]*MainActivity"/), end = s.indexOf('</activity>', at);
  if (at < 0 || end < 0) throw new Error('в манифесте не найден MainActivity');
  if (/android:scheme="nookfit" android:host="d"/.test(s)) throw new Error('ссылка на вызов уже в манифесте');
  return s.slice(0, end) + `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="nookfit" android:host="d" />
            </intent-filter>
        ` + s.slice(end);
}
if (process.argv[2] && import.meta.url === pathToFileURL(process.argv[1]).href) fs.writeFileSync(process.argv[2], withDuel(fs.readFileSync(process.argv[2], 'utf8')));
