/* Собирает site/dist для Cloudflare: node site/build.mjs [--apk файл --id номер|develop --ver X.Y]
   Выкладка заменяет сайт целиком, поэтому сборки, которые на нём уже лежат, скачиваем с него же, сверяем отпечаток и кладём обратно.
   Хранятся последняя для всех, одна перед ней (телефон мог узнать о ней до выкладки) и одна для проверки (develop). */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), PART = 20 * 1024 * 1024, KEEP = 2;
const SERVER = 'https://podhod.rufat2005.workers.dev';
export const SITES = ['https://nookfit.app', 'https://nookfit-site.rufat2005.workers.dev'];
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

/* какие сборки остаются на сайте: новая вытесняет самую старую, develop отдельно. told: сборка, которую сервер сейчас предлагает людям, остаётся всегда */
export function keep(have, add, told) {
  const all = have.filter(x => !add || String(x.id) !== String(add.id)).concat(add || []), num = all.filter(x => x.id !== 'develop').sort((a, b) => b.id - a.id).filter((x, i) => i < KEEP || x.id === told);
  return num.concat(all.filter(x => x.id === 'develop'));
}
/* что лежит на сайте сейчас. Последний адрес есть всегда, когда сайт выложен: его «не найдено» значит, что выкладки ещё не было, ответ null. Сайт не ответил: ошибка, иначе выкладка стёрла бы чужие сборки */
export async function live(get = fetch, sites = SITES) {
  for (const s of sites) { let r; try { r = await get(s + '/apk/versions.json', { cache: 'no-store' }); } catch (e) { continue; } if (r.status === 404 && s === sites.at(-1)) return null; if (!r.ok) continue; const list = await r.json(); if (!Array.isArray(list)) throw new Error(s + ': список сборок не читается'); return { site: s, list }; }
  throw new Error('Сайт не ответил, выкладка стёрла бы лежащие на нём APK');
}
export function parts(buf) { const h = sha(buf), out = []; for (let i = 0, n = 0; i < buf.length; i += PART, n++) out.push({ name: `${h.slice(0, 16)}-${n}.bin`, data: buf.subarray(i, i + PART) }); return out; }

/* папки картинок, которые приложение качает само (app/cat.js, MEDIA_BASE): анимации, кадры, рисунки, фото инвентаря и упражнений */
export const imgDirs = (img = path.join(ROOT, 'app/img')) => fs.readdirSync(img).filter(d => ['an', 'at', 'ex', 'eq'].includes(d) || fs.existsSync(path.join(img, d, '0.jpg')));

export async function build({ dist, apk, id, ver, now, told }) {
  fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(path.join(dist, 'apk/parts'), { recursive: true });
  fs.cpSync(path.join(HERE, 'pages'), dist, { recursive: true });
  const img = path.join(ROOT, 'app/img'), to = path.join(dist, 'app/img'); fs.mkdirSync(to, { recursive: true });
  for (const d of imgDirs(img)) fs.cpSync(path.join(img, d), path.join(to, d), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'app/privacypolicy.html'), path.join(dist, 'app/privacypolicy.html'));
  fs.writeFileSync(path.join(dist, '_headers'), '/app/img/*\n  Access-Control-Allow-Origin: *\n  Cache-Control: public, max-age=86400\n/*\n  X-Content-Type-Options: nosniff\n');
  const add = apk ? { id: id === 'develop' ? id : +id, ver, file: fs.readFileSync(apk) } : null;
  if (add) { if (add.id !== 'develop' && !(Number.isInteger(add.id) && add.id > 0)) throw new Error('Номер сборки: ' + id); if (!/^\d+(\.\d+){1,2}$/.test(ver || '')) throw new Error('Версия: ' + ver); if (add.file.length < 1e6) throw new Error('APK слишком мал'); }
  if (!now && !add) throw new Error('Сайта ещё нет: первая выкладка идёт вместе с APK');
  const list = [];
  for (const v of keep(now ? now.list : [], add, told)) {
    let b = v.file; if (!b) { const r = await fetch(`${now.site}/apk/podhod-${v.id}.apk`, { cache: 'no-store' }); if (!r.ok) throw new Error(`Сборка ${v.id} с сайта не скачалась: ${r.status}`); b = Buffer.from(await r.arrayBuffer()); if (sha(b) !== v.sha256) throw new Error(`Сборка ${v.id} на сайте повреждена`); }
    const P = parts(b); for (const p of P) fs.writeFileSync(path.join(dist, 'apk/parts', p.name), p.data);
    list.push({ id: v.id, ver: v.ver, size: b.length, sha256: sha(b), parts: P.map(p => p.name) });
  }
  fs.writeFileSync(path.join(dist, 'apk/versions.json'), JSON.stringify(list));
  let n = 0, size = 0; for (const f of fs.readdirSync(dist, { recursive: true, withFileTypes: true })) if (f.isFile()) { const s = fs.statSync(path.join(f.parentPath, f.name)).size; n++; size += s; if (s > 25 * 1024 * 1024) throw new Error(f.name + ' больше 25 МБ'); }
  if (n > 20000) throw new Error('Файлов больше 20000'); return { list, n, size };
}
/* после выкладки: сборка скачивается по адресу для телефонов и совпадает с тем, что собрали */
export async function check(file, id, site, get = fetch, tries = 12, wait = 5000) {
  const want = sha(fs.readFileSync(file)); let last = '';
  for (let i = 0; i < tries; i++) { if (i) await new Promise(r => setTimeout(r, wait)); try { const r = await get(`${site}/apk/podhod-${id}.apk`, { cache: 'no-store' }); if (!r.ok) { last = String(r.status); continue; } if (sha(Buffer.from(await r.arrayBuffer())) === want) return; last = 'отпечаток не сошёлся'; } catch (e) { last = String(e.message); } }
  throw new Error(`${site}: сборка ${id} не отдаётся (${last})`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
  if (a.check) { await check(a.check, a.id, a.site || SITES[0]); console.log('Сборка ' + a.id + ' отдаётся: ' + (a.site || SITES[0])); }
  else { const r = await build({ dist: path.join(HERE, 'dist'), apk: a.apk, id: a.id, ver: a.ver, now: await live(), told: await fetch(SERVER + '/api/app/latest').then(r => r.json()).then(j => j.rel.code) }); console.log(`Файлов ${r.n}, ${(r.size / 1e6).toFixed(1)} МБ. Сборки: ${r.list.map(x => x.id + ' (' + x.ver + ')').join(', ')}`); }
}
