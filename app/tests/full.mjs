// Полный прогон на компьютере: все тесты приложения частями параллельно и тесты сервера без ключа и с ключом.
// node app/tests/full.mjs [частей, по умолчанию 8] [--mark]
// Проверяется последний коммит, а не файлы на диске: каждая часть идёт в своей чистой копии.
// --mark: если всё зелёное, поставить на GitHub метку refs/tests/<дерево>. С ней сборка тех же файлов не гоняет тесты второй раз
// (.github/workflows/tests.yml): в частном репозитории минуты GitHub платные сверх 2000 в месяц.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const N = Math.max(1, Math.min(12, parseInt(process.argv[2]) || 8)), MARK = process.argv.includes('--mark');
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const top = git('rev-parse', '--show-toplevel'), head = git('rev-parse', 'HEAD'), tree = git('rev-parse', 'HEAD^{tree}');
if (git('-C', top, 'status', '--porcelain', '--untracked-files=no')) console.log('Есть правки без коммита: они не проверяются, проверяется ' + head.slice(0, 7));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-full-')), tar = 'src.tar';
const run = (cmd, args, cwd, env) => new Promise(done => { let out = ''; const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env } }); p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d); p.on('error', e => done({ code: 1, out: out + e.message })); p.on('close', code => done({ code, out })); });
let bad = 0; const again = []; // упавшие тесты приложения: перепроверим по одному, когда компьютер освободится
const show = (name, r, ok) => { if (r.code === 0 && ok.test(r.out)) return console.log('✓ ' + name + ': ' + ok.exec(r.out)[0]); bad++; const f = r.out.split('\n').filter((l, i, a) => /^✗|Error:/.test(l) || /^✗/.test(a[i - 1] || '')).slice(0, 40); console.log('✗ ' + name + '\n' + (f.length ? f : r.out.split('\n').slice(-15)).map(l => l.slice(0, 500)).join('\n')); };
const t0 = Date.now();
try {
  // без перевода строк под Windows: файлы те же, что увидит GitHub
  execFileSync('git', ['-C', top, '-c', 'core.autocrlf=false', 'archive', '--format=tar', '-o', path.join(tmp, tar), 'HEAD']);
  const copy = async n => { const d = path.join(tmp, n); fs.mkdirSync(d); const r = await run('tar', ['-xf', '../' + tar], d); if (r.code) throw new Error('не распаковалось: ' + r.out); return d; };
  const srv = async (n, env) => { const d = path.join(await copy(n), 'server'), sdk = path.join(d, 'node_modules/@anthropic-ai/sdk');
    // сам SDK тестам не нужен, хватает заглушки
    fs.mkdirSync(sdk, { recursive: true }); fs.writeFileSync(path.join(sdk, 'package.json'), '{"name":"@anthropic-ai/sdk","version":"0.0.0","type":"module","main":"index.js"}'); fs.writeFileSync(path.join(sdk, 'index.js'), 'export default class Anthropic{}');
    const g = await run('node', ['gen-data.mjs'], d); return g.code ? g : run('node', ['test.mjs'], d, env); };
  const env = { RETRY: '1' }; for (const k of ['ONLY', 'WIDE', 'CATCH', 'TKEY']) env[k] = '';
  await Promise.all([
    ...Array.from({ length: N }, (_, i) => copy('a' + (i + 1)).then(d => run('node', ['app/tests/e2e.mjs'], d, { ...env, SHARD: `${i + 1}/${N}` })).then(r => { const f = [...r.out.matchAll(/^✗ (.+?)\s*$/gm)].map(m => m[1]); if (r.code && f.length && f.length <= 3 && /тестов прошли/.test(r.out) && !/Проверено не всё/.test(r.out)) { again.push(...f); console.log(`? приложение ${i + 1}/${N}: ${r.out.match(/[^\n]*тестов прошли/)[0]}, перепроверю: ${f.join('; ')}`); } else show(`приложение ${i + 1}/${N}`, r, /[^\n]*тестов прошли[^\n]*/); })),
    srv('s1', { TKEY: '' }).then(r => show('сервер без ключа', r, /[^\n]+(?=\s*$)/)),
    srv('s2', { TKEY: '1' }).then(r => show('сервер с ключом', r, /[^\n]+(?=\s*$)/)),
  ]);
  // под нагрузкой тест может не дождаться экрана. Настоящая ошибка упадёт и здесь
  for (const name of again) show('ещё раз отдельно: ' + name, await run('node', ['app/tests/e2e.mjs'], path.join(tmp, 'a1'), { ...env, SHARD: '', RETRY: '', ONLY: name.replaceAll('|', '') === name ? name : name.split('|')[0] }), /[1-9]\d* из \d+ тестов прошли/);
} catch (e) { bad++; console.log('✗ ' + e.message); }
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
console.log(`${bad ? 'Есть провалы' : 'Всё зелёное'}, ${Math.round((Date.now() - t0) / 1000)} с, коммит ${head.slice(0, 7)}`);
if (!bad && MARK) { execFileSync('git', ['push', 'origin', `+${head}:refs/tests/${tree}`], { stdio: 'inherit' }); console.log('Метка «проверено» стоит'); }
process.exitCode = bad ? 1 : 0;
