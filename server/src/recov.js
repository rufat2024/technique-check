/* Восстановление мышц в процентах: та же формула, что recovery() в app/app.js. ИИ и человек должны видеть одни числа,
   поэтому правишь одну, правь и другую: тест «6.29: восстановление…» (app/tests/more/31-meta.mjs) сравнивает их на историях.
   ex(id) отдаёт упражнение, at(h) время тренировки в мс, если в записи его нет */
const rpeW = r => !r ? 1 : r <= 3 ? .3 : r <= 5 ? .5 : r <= 7 ? 1 : r === 8 ? 1.15 : 1.3;
/* час на велотренажёре равен четырём подходам, ходьба легче, бег и скакалка тяжелее */
const cardioLoad = (E, min) => Math.min(4, min / 12) * (E.met ? Math.min(1.4, E.met / 7) : /ходьб/i.test(E.n) ? .4 : /бег|спринт|скакалк|прыж/i.test(E.n) ? 1.4 : 1);
const isCardio = E => (E.k || (E.t === 'cardio' && E.p === 'bike' ? 'cardio' : 'reps')) === 'cardio';
export function recoveryPct(s, { MUS, ex, at, now = Date.now() }) {
  const fat = {}, vol = {}, few = [], ov = s.recOv || {};
  (s.hist || []).forEach(h => {
    const t = h.ts || at(h), age = (now - t) / 36e5; if (!(age <= 120 && age >= 0)) return;
    /* пара подходов за день мышцу не утомляет, с четырёх усталость считается полностью; день общий для всех его записей */
    const V = vol[h.date] = vol[h.date] || {};
    (h.ex || []).forEach(e => {
      const E = ex(e.id); if (E.t === 'stretch') return; const cardio = isCardio(E), sets = e.sets || [], rs = sets.map(x => x.rpe || e.rate || 0), known = rs.filter(Boolean);
      const load = cardio ? cardioLoad(E, sets.reduce((a, x) => a + (+x.reps || 0), 0)) : rs.reduce((a, r) => a + rpeW(r), 0);
      const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0, hk = avg >= 8 ? 1.3 : avg && avg <= 5 ? .7 : 1;
      const add = (m, k) => { if (!MUS[m] || (ov[m] && t <= ov[m])) return; V[m] = (V[m] || 0) + (cardio ? 4 : load * k); few.push([m, Math.min(1, load * k / 8) * Math.max(0, 1 - age / (MUS[m].h * hk)), V]); };
      (E.m || []).forEach(m => add(m, 1)); (E.m2 || []).forEach(m => add(m, .45));
    });
  });
  few.forEach(([m, v, V]) => { fat[m] = (fat[m] || 0) + v * Math.pow(Math.min(1, V[m] / 4), 1.5); });
  const r = {}; for (const m in MUS) r[m] = Math.round(100 * (1 - Math.min(1, fat[m] || 0))); return r;
}
