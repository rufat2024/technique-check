/* Обращения в техподдержку → issue на GitHub (.github/workflows/support.yml). Репозиторий может быть открытым, поэтому в issue только номер, вид, версия и есть ли журнал.
   Решено в приложении — issue закрывается; закрыли issue (руками или «Fixes #N» в коммите) — обращение становится решённым. */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const K = { bug: 'ошибка', idea: 'предложение', ask: 'вопрос', other: 'другое' }, LAB = { bug: 'bug', idea: 'enhancement', ask: 'question' }, RX = /^Обращение №(\d+):/;
export const issueOf = x => { const n = Math.floor(+x.n), ver = /^\d{1,3}(\.\d{1,3}){1,2}$/.test(x.ver) ? x.ver : 'не указана', k = Object.hasOwn(K, x.kind) ? K[x.kind] : K.other;
  return { label: Object.hasOwn(LAB, x.kind) ? LAB[x.kind] : '', title: `Обращение №${n}: ${k}`, body: `Вид: ${k}\nВерсия приложения: ${ver}\nОтладка: ${x.log ? 'приложена' : 'нет'}\n\nТекст и отладку видит только владелец в приложении: Аккаунт → Помощь → Написать в поддержку → Обращения людей, №${n}. Здесь их нет намеренно.` }; };
/* api(path, body?) → ответ сервера; gh: { list() → [{number,title,state}], create({title,body,label}) → номер, close(номер) } */
export async function run(api, gh) {
  const items = (await api('/api/support/feed')).items || [], done = { made: 0, closed: 0, solved: 0, failed: 0 }; if (!items.length) return done;
  const L = await gh.list(), by = new Map(); for (const i of L) { const m = RX.exec(i.title); if (m && !by.has(+m[1])) by.set(+m[1], i); }
  for (const x of items) try {
    let i = x.issue ? L.find(q => q.number === x.issue) || { number: x.issue, state: 'OPEN' } : by.get(x.n);
    if (!x.issue) { if (!i) { i = { number: await gh.create(issueOf(x)), state: 'OPEN' }; done.made++; } await api('/api/support/feed', { n: x.n, issue: i.number }); }
    if (String(i.state).toUpperCase() === 'CLOSED') { await api('/api/support/feed', { n: x.n, closed: true }); done.solved++; }
    else if (x.st) { /* issue убрали с GitHub: закрывать нечего */ try { await gh.close(i.number); } catch (e) { if (L.includes(i)) throw e; } await api('/api/support/feed', { n: x.n, closed: true }); done.closed++; }
  } catch (e) { /* одно обращение не должно держать остальные */ done.failed++; console.log('№' + x.n + ': ' + String(e.message).split('\n')[0]); }
  return done;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const URL0 = process.env.SERVER_URL, tok = process.env.PODHOD_TOKEN, sh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
  const api = async (p, b) => { const r = await fetch(URL0 + p, { method: b ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); if (r.status === 404) { console.log('Сервер ещё без техподдержки'); return {}; } if (!r.ok) throw new Error('сервер ответил ' + r.status); return r.json(); };
  const gh = { list: () => JSON.parse(sh('issue', 'list', '--label', 'support', '--state', 'all', '--limit', '1000', '--json', 'number,title,state')),
    create: x => { sh('label', 'create', 'support', '--force', '--description', 'Обращение из приложения', '--color', '5b6cf0'); if (x.label) try { sh('label', 'create', x.label); } catch (e) { /* метка уже есть */ } return +/\/issues\/(\d+)/.exec(sh('issue', 'create', '--label', 'support', ...(x.label ? ['--label', x.label] : []), '--title', x.title, '--body', x.body))[1]; }, close: n => sh('issue', 'close', String(n)) };
  const r = await run(api, gh); console.log(JSON.stringify(r)); if (r.failed) process.exitCode = 1;
}
