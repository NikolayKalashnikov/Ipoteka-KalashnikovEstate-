'use strict';
/* Конструктор блюд и салатов: до 12 ингредиентов из базы (или вписать вручную), итог БЖУ, порции, сохранение в «Мои блюда». */
let dish = null;
const DISH_MAX = 12;
const dishNew = () => ({ id: '', name: '', portions: 1, rows: [{ fid: '', g: '' }, { fid: '', g: '' }, { fid: '', g: '' }, { fid: '', g: '' }] });
function openDish(id) {
  const x = id && S.foods.find((y) => y.id === id);
  dish = x && x.rec ? { id: x.id, name: x.n, portions: x.rec.portions || 1, rows: JSON.parse(JSON.stringify(x.rec.rows)) } : dishNew();
  dishDraw();
}
function dishRow(r) {
  if (r.man) {
    const m = r.man, m100 = { p: m.p || 0, f: m.f || 0, c: m.c || 0 }, a = num(r.g) || 0, k = a / 100;
    return { p: m100.p * k, f: m100.f * k, c: m100.c * k, kcal: (m100.p * 4 + m100.f * 9 + m100.c * 4) * k, w: a };
  }
  const x = S.foods.find((y) => y.id === r.fid); if (!x) return null;
  const a = num(r.g) || 0, c = fdCalc(x, a);
  return { p: c.p, f: c.f, c: c.c, kcal: c.kcal, w: x.u === 'шт' ? a * (x.wpc || 0) : a, pc: x.u === 'шт' && !x.wpc };
}
function dishTotals() {
  const t = { kcal: 0, p: 0, f: 0, c: 0, w: 0, pc: false };
  dish.rows.forEach((r) => { const v = dishRow(r); if (!v) return; t.kcal += v.kcal; t.p += v.p; t.f += v.f; t.c += v.c; t.w += v.w; if (v.pc) t.pc = true; });
  return t;
}
function dishPortions() {
  const ate = num(dish.ate) || 0;
  if (ate > 0) { const t = dishTotals(); if (t.w > 0 && !t.pc) return Math.max(0.05, t.w / ate); }
  return Math.max(0.25, num(dish.portions) || 1);
}
function dishSum() {
  const t = dishTotals(), n = dishPortions(), el = $('#dsum'); if (!el) return t;
  const per = { kcal: t.kcal / n, p: t.p / n, f: t.f / n, c: t.c / n };
  el.innerHTML = '<div><b>Всего:</b> ' + fline(t) + (t.w ? ' · вес ' + fint(t.w) + ' г' : '') + '</div>' +
    ((n !== 1 || num(dish.ate) > 0) ? '<div style="margin-top:4px;color:var(--gold)"><b>' + (num(dish.ate) > 0 && t.w > 0 && !t.pc ? 'Твоя порция (' + fint(num(dish.ate)) + ' г, ' + fint(100 / n) + '% блюда)' : '1 порция из ' + fmt(n, 2).replace(/,00$/, '').replace(/(,\d)0$/, '$1')) + ':</b> ' + fline(per) + '</div>' : '') +
    (t.w && !t.pc ? '<div class="mute small-t" style="margin-top:4px">На 100 г блюда: ' + fint(t.kcal / t.w * 100) + ' ккал · Б ' + fmt(t.p / t.w * 100, 1) + ' · Ж ' + fmt(t.f / t.w * 100, 1) + ' · У ' + fmt(t.c / t.w * 100, 1) + '</div>' : '');
  return t;
}
function dishDraw() {
  const opts = (sel) => '<option value="">— выбрать продукт —</option>' + FCATS.filter((c) => c[0] !== 'fav' && c[0] !== 'all' && c[0] !== 'dish').map((c) => {
    const l = S.foods.filter((y) => !y.rec && (y.cat || guessCat(y.n)) === c[0]); if (!l.length) return '';
    return '<optgroup label="' + c[1] + '">' + l.map((y) => '<option value="' + y.id + '"' + (y.id === sel ? ' selected' : '') + '>' + e(y.n) + '</option>').join('') + '</optgroup>';
  }).join('') + (S.foods.some((y) => !y.rec && !y.cat) ? '' : '') + '<option value="__man"' + (sel === '__man' ? ' selected' : '') + '>✎ Другое (вписать цифры)</option>';
  const rows = dish.rows.map((r, i) => {
    const x = r.fid && S.foods.find((y) => y.id === r.fid), u = x ? fdUnit(x) : 'г';
    return '<div class="drow"><div class="row" style="gap:6px"><select class="sp" onchange="dishPick(' + i + ',this.value)">' + opts(r.man ? '__man' : r.fid) + '</select>' +
      '<input id="dg' + i + '" inputmode="decimal" placeholder="' + u + '" value="' + e(r.g || '') + '" style="width:76px" oninput="dishG(' + i + ',this.value)">' +
      '<button class="icon" onclick="dishDel(' + i + ')">✕</button></div>' +
      (r.man ? '<div class="grid3" style="margin:6px 0"><div><label>Б / 100 г</label><input inputmode="decimal" value="' + e(r.man.p || '') + '" oninput="dishMan(' + i + ',\'p\',this.value)"></div><div><label>Ж / 100 г</label><input inputmode="decimal" value="' + e(r.man.f || '') + '" oninput="dishMan(' + i + ',\'f\',this.value)"></div><div><label>У / 100 г</label><input inputmode="decimal" value="' + e(r.man.c || '') + '" oninput="dishMan(' + i + ',\'c\',this.value)"></div></div>' : '') + '</div>';
  }).join('');
  openModal('<h3>' + (dish.id ? 'Состав блюда' : 'Собрать блюдо') + '</h3>' +
    '<label>Название</label><input id="dn" placeholder="Например: салат с тунцом" value="' + e(dish.name) + '" oninput="dish.name=this.value">' +
    '<label style="margin-top:8px">Ингредиенты <span class="mute">(вес в граммах, для штук — количество)</span></label>' + rows +
    (dish.rows.length < DISH_MAX ? '<button class="line small" style="margin-top:6px" onclick="dishAddRow()">＋ ингредиент (' + dish.rows.length + ' из ' + DISH_MAX + ')</button>' : '') +
    '<div class="grid2" style="margin-top:10px"><div><label>Порций в блюде</label><input inputmode="decimal" value="' + e(String(dish.portions).replace('.', ',')) + '" oninput="dish.portions=this.value;dishSum()"></div><div><label>или: сколько съел, г</label><input inputmode="decimal" placeholder="напр. 150" value="' + e(dish.ate || '') + '" oninput="dish.ate=this.value;dishSum()"></div></div><div class="small-t mute">Не знаешь порции: впиши, сколько примерно съел в граммах, доля посчитается от общего веса.</div>' +
    '<div id="dsum" class="card" style="margin:10px 0 6px;padding:10px"></div>' +
    '<button class="block" onclick="dishSave(true)">Сохранить в «Мои блюда» и добавить 1 порцию в приём ' + foodMeal + '</button>' +
    '<button class="line block" style="margin-top:8px" onclick="dishSave(false)">Только добавить в приём ' + foodMeal + ' (без сохранения)</button>' +
    (dish.id ? '<button class="ghost block" style="margin-top:8px" onclick="dishSave(\'only\')">Сохранить изменения состава</button><button class="danger block" style="margin-top:8px" onclick="delFoodBase(\'' + dish.id + '\')">Удалить блюдо</button>' : '') +
    '<button class="line block" style="margin-top:8px" onclick="closeModal()">Отмена</button>');
  dishSum();
}
function dishPick(i, v) {
  const r = dish.rows[i];
  if (v === '__man') { r.fid = ''; r.man = { n: '', p: '', f: '', c: '' }; dishDraw(); return; }
  r.man = null; r.fid = v;
  const x = S.foods.find((y) => y.id === v);
  if (x && !(num(r.g) > 0)) { r.g = String(x.q); const el = $('#dg' + i); if (el) el.value = r.g; }
  dishDraw();
}
function dishG(i, v) { dish.rows[i].g = v; dishSum(); }
function dishMan(i, k, v) { dish.rows[i].man[k] = num(v) || 0; dishSum(); }
function dishAddRow() { if (dish.rows.length < DISH_MAX) { dish.rows.push({ fid: '', g: '' }); dishDraw(); } }
function dishDel(i) { dish.rows.splice(i, 1); if (!dish.rows.length) dish.rows.push({ fid: '', g: '' }); dishDraw(); }
function dishSave(mode) {
  const t = dishTotals(), n = dishPortions(), name = (dish.name || '').trim() || 'Блюдо';
  if (!(t.kcal > 0)) return alert('Добавь хотя бы один ингредиент с весом');
  const per = { p: rnd(t.p / n, 1), f: rnd(t.f / n, 1), c: rnd(t.c / n, 1) };
  if (mode === false) {
    S.food.push({ id: uid(), d: foodDate(), m: foodMeal, n: name + ', 1 порция', kcal: Math.round(t.kcal / n), p: per.p, f: per.f, c: per.c });
    save(); closeModal(); render(); toast('Добавлено в приём ' + foodMeal); return;
  }
  const rec = { portions: n, rows: JSON.parse(JSON.stringify(dish.rows.filter((r) => (r.fid || r.man) && num(r.g) > 0))) };
  let x = dish.id && S.foods.find((y) => y.id === dish.id);
  if (x) Object.assign(x, { n: name, p: per.p, f: per.f, c: per.c, rec });
  else { x = { id: uid(), n: name, u: 'шт', p: per.p, f: per.f, c: per.c, q: 1, cat: 'dish', rec }; S.foods.push(x); }
  foodSel = x.id; foodCat = 'dish';
  if (mode === true) pushFoodEntry(x, 1);
  save(); closeModal(); render(); toast(mode === true ? 'Сохранено и добавлено' : 'Блюдо сохранено');
}
