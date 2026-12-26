/* Как состояние лежит в базе (6.28). Строка D1 вмещает 2 МБ, а дневник за пару лет доходит до них, и синхронизация вставала.
   Поэтому большое состояние сжимается: «gz1:» и gzip в base64 (JSON дневника меньше в 3–4 раза). Маленькое и записанное раньше
   лежит обычным JSON, читаются оба вида. Уровень сжатия 1: на 1,7 МБ около 10 мс, уровень 6 втрое дольше, а выигрыш небольшой.
   base64, а не BLOB: BLOB из D1 приходит массивом чисел, его разбор дороже. */
import { gzipSync, gunzipSync } from 'node:zlib';
import { Buffer } from 'node:buffer';

/* пределы в байтах: само состояние (столько телефон и сервер ещё разбирают быстро) и строка в базе (предел D1 2 000 000 с запасом на другие поля) */
export const STATE_MAX = 4000000, ROW_MAX = 1900000;
/* сжимаем только то, что подходит к пределу строки: остальное лежит обычным текстом. С ключом (6.35) любое состояние лежит в шифре, seal.js: сервер старше 6.35 его не прочтёт, назад не откатываем */
const MARK = 'gz1:'; export const SMALL = 1400000;
export class TooBigError extends Error { constructor(n) { super('Данных слишком много для облака: ' + (n / 1e6).toFixed(2) + ' МБ из ' + (STATE_MAX / 1e6).toFixed(1) + '.'); this.tooBig = true; this.size = n; } }
/* ошибка самой базы о размере строки: то же, что наш предел */
export const isTooBig = e => /too ?big/i.test(String((e && e.message) || e));

/* текст JSON → то, что ложится в строку, и насколько занят предел, в процентах. Считаем байты: в кириллице их вдвое больше, чем букв */
/* raw: те же байты, если они уже посчитаны */
export function pack(j, raw = Buffer.from(j)) {
  if (raw.length < SMALL) return { text: j, fill: Math.round(raw.length / STATE_MAX * 100) };
  if (raw.length > STATE_MAX) throw new TooBigError(raw.length);
  const z = MARK + gzipSync(raw, { level: 1 }).toString('base64'), small = z.length < raw.length, size = small ? z.length : raw.length;
  if (size > ROW_MAX) throw new TooBigError(raw.length);
  return { text: small ? z : j, fill: Math.round(Math.max(raw.length / STATE_MAX, size / ROW_MAX) * 100) };
}
const packed = t => t.startsWith(MARK);
export const unpackBytes = t => (packed(t) ? gunzipSync(Buffer.from(t.slice(MARK.length), 'base64')) : Buffer.from(t));
export const unpack = t => (packed(t) ? unpackBytes(t).toString('utf8') : t);
export { packed };
