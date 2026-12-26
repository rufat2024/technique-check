/* nookfit.app/apk/…: один файл Cloudflare бесплатно держит до 25 МБ, APK больше, поэтому лежит частями (build.mjs), а отдаётся целым.
   podhod-<номер>.apk — сборка для обновления, podhod-develop.apk — для проверки, nookfit.apk — последняя для всех, versions.json — что лежит */
export default {
  async fetch(req, env) {
    const url = new URL(req.url), no = (s, t) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
    if (req.method !== 'GET' && req.method !== 'HEAD') return no(405, 'Только чтение');
    const get = p => env.ASSETS.fetch(new Request(new URL(p, url.origin)));
    const m = /^\/apk\/(?:(versions\.json)|(nookfit)\.apk|podhod-(\d+|develop)\.apk)$/.exec(url.pathname); if (!m) return no(404, 'Нет такого файла');
    const r = await get('/apk/versions.json'); if (!r.ok) return no(503, 'Список версий не читается');
    const list = await r.json(); if (m[1]) return Response.json(list, { headers: { 'Cache-Control': 'no-store' } });
    const v = m[2] ? list.filter(x => x.id !== 'develop').sort((a, b) => b.id - a.id)[0] : list.find(x => String(x.id) === m[3]); if (!v) return no(404, 'Этой сборки уже нет');
    const headers = { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Length': String(v.size), 'Content-Disposition': `attachment; filename="nookfit-${v.ver}.apk"`, ETag: `"${v.sha256}"`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (req.method === 'HEAD') return new Response(null, { headers });
    /* длина объявлена заранее: не хватило части — телефон увидит обрыв, а не «скачано» */
    const { readable, writable } = new FixedLengthStream(v.size);
    (async () => { try { for (const p of v.parts) { const q = await get('/apk/parts/' + p); if (!q.ok) throw new Error('part ' + q.status); await q.body.pipeTo(writable, { preventClose: true }); } await writable.close(); } catch (e) { await writable.abort(e).catch(() => {}); } })();
    return new Response(readable, { headers });
  },
};
