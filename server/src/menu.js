/* Меню на неделю для ИИ, только чтение. Составляет и меняет его приложение (app/menu.js: там же описан вид S.food.menu).
   Состояние пишет телефон, поэтому каждое поле проверяем: битый день пропускаем, а не роняем весь дневник */
const ML = { b: 'завтрак', s: 'перекус', l: 'обед', af: 'полдник', d: 'ужин' };
const EX = { pork: 'свинина', meat: 'мясо и птица', fish: 'рыба', milk: 'молочное', glut: 'глютен', nut: 'орехи', egg: 'яйца' };
const own = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const sum = (L, k) => Math.round(L.reduce((a, i) => a + (+i[k] || 0), 0));
/* from — «сегодня» пользователя; дни раньше уже в дневнике */
export function menuView(food, from) {
  const M = food && food.menu; if (!obj(M) || !obj(M.d)) return undefined;
  const eaten = new Set(); for (const d in food.days || {}) for (const i of (food.days[d] && Array.isArray(food.days[d].items) ? food.days[d].items : [])) { const m = /^(mn\d{8}(?:b|s|l|af|d))\d$/.exec(i && typeof i.id === 'string' ? i.id : ''); if (m) eaten.add(m[1]); }
  const days = Object.keys(M.d).filter(d => /^\d{4}-\d\d-\d\d$/.test(d) && d >= from && obj(M.d[d]) && !M.d[d].del && Array.isArray(M.d[d].m)).sort().slice(0, 14).map(d => {
    const meals = M.d[d].m.filter(q => obj(q) && own(ML, q.m) && Array.isArray(q.i)).slice(0, 5).map(q => {
      const L = q.i.filter(i => Array.isArray(i) && typeof i[0] === 'string' && +i[1] > 0).slice(0, 8);
      return { meal: ML[q.m], dishes: L.map(i => i[0].slice(0, 60) + ', ' + Math.round(+i[1]) + ' г'), kcal: sum(L, 2), protein_g: sum(L, 3), fat_g: sum(L, 4), carbs_g: sum(L, 5), eaten: eaten.has('mn' + d.replace(/-/g, '') + q.m) || undefined, pinned: q.x ? true : undefined };
    }).filter(q => q.dishes.length);
    return { date: d, target_kcal: +M.d[d].k || undefined, target_protein_g: +M.d[d].p || undefined, kcal: meals.reduce((a, q) => a + q.kcal, 0), protein_g: meals.reduce((a, q) => a + q.protein_g, 0), meals };
  }).filter(d => d.meals.length);
  if (!days.length) return undefined;
  const o = obj(M.o) ? M.o : {}, ex = (Array.isArray(o.ex) ? o.ex : []).map(k => own(EX, k)).concat((Array.isArray(o.w) ? o.w : []).filter(x => typeof x === 'string').map(x => x.slice(0, 30))).filter(Boolean).slice(0, 20);
  return { days, excluded: ex.length ? ex : undefined, note: 'План, а не съеденное: в дневник попадает только то, что пользователь отметил. Меняется в приложении: Питание → Меню на неделю.' };
}
