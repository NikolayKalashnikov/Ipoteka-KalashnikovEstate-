'use strict';
/* Питание: дневник по приёмам, база продуктов, штрихкод, динамика. */
/* ---------- питание ---------- */
const foodDate = () => foodDay || today();
const FZERO = () => ({ kcal: 0, p: 0, f: 0, c: 0 });
const fsum = (arr) => arr.reduce((a, f) => ({ kcal: a.kcal + f.kcal, p: a.p + f.p, f: a.f + f.f, c: a.c + f.c }), FZERO());
const fline = (t) => fint(t.kcal) + ' ккал · Б ' + fmt(t.p, 0) + ' · Ж ' + fmt(t.f, 0) + ' · У ' + fmt(t.c, 0);
const fleft = (t) => 'ккал ' + fint(t.kcal) + ' · Б ' + fmt(t.p, 0) + ' · Ж ' + fmt(t.f, 0) + ' · У ' + fmt(t.c, 0);
const fsub = (a, b) => ({ kcal: a.kcal - b.kcal, p: a.p - b.p, f: a.f - b.f, c: a.c - b.c });
const mealTitle = (n) => n === 5 ? 'Приём 5 · завершающий' : n === 6 ? 'Приём 6 · запас' : n === 0 ? 'Без номера приёма' : 'Приём ' + n;
function setMeal(n) { foodMeal = n; render(); }
/** Чем закрыть остаток: продукты из базы, которые добирают недостающий белок / углеводы / жиры и вписываются в остаток калорий */
function fillIdeas(R) {
  const out = [], need = { p: R.p, c: R.c, f: R.f }, th = { p: 10, c: 25, f: 8 }, fac = { p: 4, c: 4, f: 9 }, minShare = { p: 0.45, c: 0.65, f: 0.8 };
  ['p', 'c', 'f'].forEach((m) => {
    if (need[m] < th[m]) return;
    const list = [];
    (S.foods || []).forEach((x) => {
      if (['drink', 'sweet', 'other', 'dish'].includes(x.cat || 'other') && !x.rec) return;
      const kU = fdK(x) / (x.u === 'шт' ? 1 : 100), mU = x[m] / (x.u === 'шт' ? 1 : 100);
      if (!(kU > 0) || !(mU > 0) || (mU * fac[m]) / kU < minShare[m]) return;
      let amt = need[m] / mU; const cap = Math.max(0, (R.kcal + 50) / kU); amt = Math.min(amt, cap, (x.q || 100) * 1.5);
      amt = x.u === 'шт' ? Math.round(amt) : Math.round(amt / 5) * 5;
      if (amt < (x.u === 'шт' ? 1 : 10)) return;
      const r = fdCalc(x, amt); if (r[m] < 5) return;
      const over = Math.max(0, r.f - R.f - 3) * 9 + Math.max(0, r.c - R.c - 5) * 4;
      list.push({ m, x, amt, r, score: (mU * fac[m]) / kU - 0.5 * over / Math.max(1, r.kcal) + 0.3 * Math.min(1, r[m] / need[m]) });
    });
    list.sort((a, b) => b.score - a.score);
    out.push({ m, need: need[m], items: list.slice(0, m === 'p' ? 3 : 2) });
  });
  return out;
}
const MNAME = { p: 'белка', c: 'углеводов', f: 'жиров' };
function addIdea(fid, amt) { const x = S.foods.find((y) => y.id === fid); if (!x) return; pushFoodEntry(x, amt); save(); render(); toast('Добавлено: ' + x.n); }
function pushFoodEntry(x, a) {
  const r = fdCalc(x, a);
  S.food.push({ id: uid(), d: foodDate(), m: foodMeal, fid: x.id, amt: a, n: x.n.replace(/, (сырое|сухая|сухой|варёная|варёный)$/, ' ($1)') + ', ' + fmt(a, 1).replace(/,0$/, '') + ' ' + fdUnit(x), kcal: Math.round(r.kcal), p: rnd(r.p, 1), f: rnd(r.f, 1), c: rnd(r.c, 1) });
}
function vFoodDay() {
  const N = S.norms, d = foodDate(), items = S.food.filter((f) => f.d === d);
  const T = fsum(items), Nn = { kcal: N.kcal, p: N.p, f: N.f, c: N.c }, R = fsub(Nn, T);
  const bar = (name, v, n, u) => {
    const pct = Math.min(100, v / n * 100), cls = v > n * 1.05 ? 'over' : (v >= n * 0.95 ? 'ok' : '');
    const left = n - v;
    return '<div class="row"><b>' + name + '</b><span class="sp"></span><span><b>' + fint(v) + '</b> / ' + fint(n) + ' ' + u + '</span></div><div class="bar"><i class="' + cls + '" style="width:' + pct + '%"></i></div>' +
      '<div class="small-t mute" style="margin:-8px 0 10px">' + (left >= 0 ? 'осталось ' + fint(left) + ' ' + u : '<span style="color:var(--amber)">перебор ' + fint(-left) + ' ' + u + '</span>') + '</div>';
  };
  let h = '<div class="row" style="margin:6px 0"><button class="icon" onclick="foodShift(-1)">‹</button><div class="sp" style="text-align:center"><b>' + (d === today() ? 'Сегодня' : fdate(d)) + '</b> <span class="mute small-t">' + fdateY(d) + '</span></div><button class="icon" onclick="foodShift(1)">›</button></div>';
  h += '<div class="card"><h2>Итог дня</h2>' + bar('Калории', T.kcal, N.kcal, 'ккал') + bar('Белки', T.p, N.p, 'г') + bar('Жиры', T.f, N.f, 'г') + bar('Углеводы', T.c, N.c, 'г') + '</div>';
  /* приёмы 1–6 */
  const by = (m) => items.filter((f) => (f.m || 0) === m), m = foodMeal;
  const before = fsum(items.filter((f) => (f.m || 0) < m)), mt = fsum(by(m)), rb = fsub(Nn, before);
  const tgt = m <= 5 ? { kcal: rb.kcal / (6 - m), p: rb.p / (6 - m), f: rb.f / (6 - m), c: rb.c / (6 - m) } : rb;
  const lf = fsub(tgt, mt), after = fsub(Nn, fsum(items.filter((f) => (f.m || 0) <= m)));
  const pos = (t) => ({ kcal: Math.max(0, t.kcal), p: Math.max(0, t.p), f: Math.max(0, t.f), c: Math.max(0, t.c) });
  h += '<div class="card"><h2>Приёмы пищи</h2><div class="chips meals" style="margin-top:0">' + [1, 2, 3, 4, 5, 6].map((n) => { const t = fsum(by(n)); return '<button class="' + (n === m ? 'on' : '') + '" onclick="setMeal(' + n + ')" style="min-width:48px"><b>' + n + '</b><br><span class="small-t">' + (by(n).length ? fint(t.kcal) : '–') + '</span></button>'; }).join('') + '</div>' +
    '<div style="margin-top:10px"><b>' + mealTitle(m) + '</b> <span class="mute small-t">' + (m <= 5 ? '(' + (m === 5 ? 'добрать всё, что осталось за день' : 'остаток дня делится на приёмы ' + m + '–5') : 'на всякий случай, остаток после 1–5') + ')</span></div>' +
    '<div class="small-t" style="margin-top:6px">Ориентир на приём: <b>' + fleft(pos(tgt)) + '</b></div>' +
    '<div class="small-t">Набрано в приёме: ' + (by(m).length ? fline(mt) : 'пока ничего') + '</div>' +
    (!by(m).length && S.food.some((f) => f.d < d && (f.m || 0) === m) ? '<button class="line small" style="margin-top:6px" onclick="copyMeal()">↻ Повторить этот приём из прошлого дня</button>' : '') +
    '<div class="small-t" style="margin-top:4px;color:' + (lf.kcal >= -50 ? 'var(--gold)' : 'var(--amber)') + '">' + (lf.kcal >= -50 ? 'Ещё в этот приём: ' + fleft(pos(lf)) : 'Выше ориентира на ' + fint(-lf.kcal) + ' ккал, следующие приёмы пересчитаются') + '</div>' +
    '<div class="small-t mute" style="margin-top:4px">Останется на день после приёма ' + m + ': ' + (after.kcal >= 0 ? fleft(pos(after)) : '<span style="color:var(--amber)">калории выше нормы на ' + fint(-after.kcal) + '</span>') + '</div></div>';
  /* чем закрыть остаток */
  if (R.kcal > 60 || R.p > 8) {
    const ideas = fillIdeas(R).filter((g) => g.items.length);
    h += '<div class="card"><h2>Чем закрыть остаток</h2><div class="small-t mute">Осталось за день: ' + fleft(pos(R)) + '. Нажми «＋», чтобы добавить в приём ' + m + '.</div>' +
      (ideas.length ? ideas.map((g) => '<div style="margin-top:10px"><b class="small-t">Не хватает ' + MNAME[g.m] + ': ' + fint(g.need) + ' г</b>' + g.items.map((o) => '<div class="item" style="padding:7px 0"><div class="sp"><b>' + e(o.x.n) + '</b>, ' + fmt(o.amt, 0) + ' ' + fdUnit(o.x) + '<br><span class="small-t mute">+' + fmt(o.r[g.m], 0) + ' г ' + MNAME[g.m] + ' (из ' + fint(g.need) + ') · ' + fint(o.r.kcal) + ' ккал</span></div><button class="icon" onclick="addIdea(\'' + o.x.id + '\',' + o.amt + ')">＋</button></div>').join('') + '</div>').join('') : '<div class="small-t" style="margin-top:8px">По калориям почти всё выбрано, подбирать нечего. Если не добрал белок, замени часть углеводов или жиров на белковый продукт.</div>') + '</div>';
  } else if (items.length) h += '<div class="note good">День закрыт: калории и белок в норме.</div>';
  const recent = []; const seen = new Set();
  S.food.slice().reverse().forEach((f) => { const k = f.n.toLowerCase(); if (!seen.has(k) && recent.length < 12) { seen.add(k); recent.push(f); } });
  h += foodBaseCard();
  h += '<div class="card"><h2>Добавить вручную</h2>' +
    (recent.length ? '<div class="small-t mute">Недавние, нажми чтобы добавить сразу:</div><div class="chips">' + recent.map((f) => '<button onclick="quickFood(\'' + f.id + '\')">' + e(f.n) + ' <span class="mute small-t">' + fint(f.kcal) + '</span></button>').join('') + '</div>' : '') +
    '<label>Продукт / приём пищи</label><input id="fn" placeholder="Например: творог 5% 200 г"><div class="grid3" style="margin-top:8px"><div><label>Белки, г</label><input id="fp" inputmode="decimal" oninput="calcK()"></div><div><label>Жиры, г</label><input id="ff" inputmode="decimal" oninput="calcK()"></div><div><label>Углеводы, г</label><input id="fc" inputmode="decimal" oninput="calcK()"></div></div>' +
    '<label style="margin-top:8px">Калории, ккал <span class="mute">(если пусто, считаются по БЖУ: Б×4 + Ж×9 + У×4)</span></label><input id="fk" inputmode="numeric" placeholder="авто"><button class="block" style="margin-top:10px" onclick="addFood()">Добавить в приём ' + m + '</button></div>';
  /* записи по приёмам */
  h += '<div class="card"><h2>Записи за день</h2>';
  if (!items.length) h += '<div class="empty" style="padding:8px 0">Пока пусто.</div>';
  [0, 1, 2, 3, 4, 5, 6].forEach((n) => {
    const g = by(n); if (!g.length) return;
    const gt = fsum(g), aft = fsub(Nn, fsum(items.filter((f) => (f.m || 0) <= n)));
    h += '<div style="margin:8px 0 2px"><b>' + mealTitle(n) + '</b> <span class="mute small-t">· ' + fline(gt) + '</span></div>' +
      g.map((f) => '<div class="item"><div class="sp"><b>' + e(f.n) + '</b><br><small class="mute">' + fline(f) + '</small></div><button class="icon" title="Удалить" onclick="delFood(\'' + f.id + '\')">🗑</button></div>').join('') +
      (n ? '<div class="small-t mute" style="margin:2px 0 6px">после приёма осталось: ' + (aft.kcal >= 0 ? fleft(pos(aft)) : 'калории выше нормы на ' + fint(-aft.kcal)) + '</div>' : '');
  });
  h += '</div>';
  const kc = N.p * 4 + N.f * 9 + N.c * 4;
  h += '<div class="small-t mute" style="margin:6px 4px">Твоя норма: ' + N.kcal + ' ккал, Б ' + N.p + ' · Ж ' + N.f + ' · У ' + N.c + ' г (по БЖУ выходит ' + fint(kc) + ' ккал). Менять можно в разделе «Ещё».</div>';
  return h;
}
function foodShift(n) { foodDay = addDays(foodDate(), n); if (foodDay > today()) foodDay = today(); render(); }
function calcK() {
  const p = num($('#fp').value) || 0, f = num($('#ff').value) || 0, c = num($('#fc').value) || 0;
  $('#fk').placeholder = (p || f || c) ? String(Math.round(p * 4 + f * 9 + c * 4)) + ' (авто)' : 'авто';
}
function addFood() {
  const n = $('#fn').value.trim() || 'Без названия', p = num($('#fp').value) || 0, f = num($('#ff').value) || 0, c = num($('#fc').value) || 0;
  let k = num($('#fk').value); if (k == null) k = Math.round(p * 4 + f * 9 + c * 4);
  if (!(k > 0) && !(p || f || c)) return alert('Введи калории или БЖУ');
  S.food.push({ id: uid(), d: foodDate(), m: foodMeal, n, kcal: Math.round(k), p, f, c }); save(); render();
}
function quickFood(id) { const x = S.food.find((f) => f.id === id); if (!x) return; S.food.push({ id: uid(), d: foodDate(), m: foodMeal, fid: x.fid, amt: x.amt, n: x.n, kcal: x.kcal, p: x.p, f: x.f, c: x.c }); save(); render(); toast('Добавлено: ' + x.n); }
function delFood(id) { S.food = S.food.filter((f) => f.id !== id); save(); render(); }

/* ---------- база продуктов ---------- */
const fdK = (x) => Math.round(x.p * 4 + x.f * 9 + x.c * 4);
const fdUnit = (x) => x.u === 'шт' ? 'шт' : 'г';
function fdCalc(x, a) { const m = x.u === 'шт' ? a : a / 100; return { p: x.p * m, f: x.f * m, c: x.c * m, kcal: fdK(x) * m }; }
function foodBaseCard() {
  const x = S.foods.find((y) => y.id === foodSel);
  const fav = favFoods(), cats = FCATS.filter((c) => c[0] === 'all' || (c[0] === 'fav' ? fav.size : S.foods.some((y) => y.cat === c[0])) || (c[0] === 'dish'));
  if (!cats.some((c) => c[0] === foodCat)) foodCat = 'all';
  let h = '<div class="card"><h2>Из моей базы</h2><div class="chips cats" style="margin-top:0">' + cats.map((c) => '<button class="' + (c[0] === foodCat ? 'on' : '') + '" onclick="setFoodCat(\'' + c[0] + '\')">' + c[1] + '</button>').join('') + '</div>' +
    '<input id="fq" placeholder="Поиск по всей базе" oninput="foodFilter()"><div class="chips" id="fchips">' +
    S.foods.map((y) => '<button data-n="' + e(y.n.toLowerCase()) + '" data-c="' + (y.cat || 'other') + '" data-f="' + (fav.has(y.id) ? 1 : 0) + '" class="' + (y.id === foodSel ? 'on' : '') + '" onclick="pickFood(\'' + y.id + '\')">' + e(y.n) + '</button>').join('') + '</div>';
  if (x) {
    h += '<div style="margin-top:8px"><b>' + e(x.n) + '</b><div class="small-t mute">на ' + (x.u === 'шт' ? '1 шт' : '100 г') + ': ' + fdK(x) + ' ккал · Б ' + fmt(x.p) + ' · Ж ' + fmt(x.f) + ' · У ' + fmt(x.c) + '</div>' +
      (x.chk ? '<div class="small-t" style="color:var(--amber)">⚠ цифры примерные, сверь с упаковкой и поправь (✎)</div>' : '') +
      '<label>Сколько, ' + fdUnit(x) + '</label><input id="fa" inputmode="decimal" value="' + x.q + '" oninput="fdPrev()">' +
      '<div id="fprev" class="small-t" style="margin:8px 0;color:var(--gold)"></div>' +
      '<div class="row"><button class="sp" onclick="addFromBase()">Добавить</button><button class="ghost" onclick="' + (x.rec ? 'openDish(\'' + x.id + '\')' : 'openFoodEdit(\'' + x.id + '\')') + '">' + (x.rec ? '✎ Состав' : '✎') + '</button></div></div>';
  }
  h += '<div class="row" style="margin-top:10px"><button class="line sp" onclick="openScan()">📷 Штрихкод</button><button class="line sp" onclick="openFoodEdit()">＋ Новый продукт</button></div><button class="block" style="margin-top:8px" onclick="openDish()">🥗 Собрать салат / блюдо</button></div>';
  return h;
}
function favFoods() {
  const lim = addDays(today(), -30), cnt = {};
  S.food.forEach((f) => { if (f.fid && f.d >= lim) cnt[f.fid] = (cnt[f.fid] || 0) + 1; });
  return new Set(Object.keys(cnt).filter((k) => S.foods.some((y) => y.id === k)).sort((a, b) => cnt[b] - cnt[a]).slice(0, 10));
}
function setFoodCat(c) { foodCat = c; const q = $('#fq') ? $('#fq').value : ''; render(); if ($('#fq')) { $('#fq').value = q; foodFilter(); } }
function foodFilter() {
  const q = $('#fq').value.trim().toLowerCase();
  document.querySelectorAll('#fchips button').forEach((b) => {
    const inCat = foodCat === 'all' || (foodCat === 'fav' ? b.dataset.f === '1' : b.dataset.c === foodCat);
    b.style.display = (q ? b.dataset.n.includes(q) : inCat) ? '' : 'none';
  });
}
function copyMeal() {
  const d = foodDate(), src = [...new Set(S.food.filter((f) => f.d < d && (f.m || 0) === foodMeal).map((f) => f.d))].sort().pop();
  if (!src) return;
  S.food.filter((f) => f.d === src && (f.m || 0) === foodMeal).forEach((f) => { S.food.push(Object.assign({}, f, { id: uid(), d })); });
  save(); render(); toast('Скопировано из ' + fdate(src));
}
function pickFood(id) { foodSel = id; const q = $('#fq') ? $('#fq').value : ''; render(); if (q && $('#fq')) { $('#fq').value = q; foodFilter(); } fdPrev(); const a = $('#fa'); if (a) a.scrollIntoView({ block: 'center' }); }
function fdPrev() {
  const x = S.foods.find((y) => y.id === foodSel); if (!x || !$('#fa')) return;
  const a = num($('#fa').value) || 0, r = fdCalc(x, a);
  $('#fprev').textContent = '= ' + fint(r.kcal) + ' ккал · Б ' + fmt(r.p) + ' · Ж ' + fmt(r.f) + ' · У ' + fmt(r.c);
}
function addFromBase() {
  const x = S.foods.find((y) => y.id === foodSel), a = num($('#fa').value);
  if (!x || !(a > 0)) return alert('Введи количество');
  pushFoodEntry(x, a); save(); render(); toast('Добавлено в приём ' + foodMeal + ': ' + x.n);
}
function openFoodEdit(id, pre) {
  const x = S.foods.find((y) => y.id === id) || Object.assign({ n: '', u: 'g', p: '', f: '', c: '', q: 100 }, pre || {});
  const V = (v) => (v == null ? '' : v);
  openModal('<h3>' + (id ? 'Продукт' : 'Новый продукт') + '</h3>' + (pre && pre.found ? '<div class="note good">Нашёл по штрихкоду в открытой базе. Сверь цифры с упаковкой (на 100 г).</div>' : pre && pre.bc ? '<div class="note">' + (pre.offline ? 'Нет связи с базой штрихкодов.' : 'Такого штрихкода нет в открытой базе.') + ' Введи цифры с упаковки на 100 г. В следующий раз сканер найдёт продукт сам.</div>' : '') + '<label>Название</label><input id="fe_n" value="' + e(x.n) + '">' +
    '<label>Категория</label><select id="fe_cat">' + FCATS.filter((c) => c[0] !== 'fav' && c[0] !== 'all').map((c) => '<option value="' + c[0] + '"' + ((x.cat || guessCat(x.n)) === c[0] ? ' selected' : '') + '>' + c[1] + '</option>').join('') + '</select><label>Цифры указаны</label><select id="fe_u"><option value="g"' + (x.u === 'g' ? ' selected' : '') + '>на 100 г</option><option value="шт"' + (x.u === 'шт' ? ' selected' : '') + '>на 1 штуку</option></select>' +
    '<div class="grid3" style="margin-top:8px"><div><label>Белки, г</label><input id="fe_p" inputmode="decimal" value="' + V(x.p) + '"></div><div><label>Жиры, г</label><input id="fe_f" inputmode="decimal" value="' + V(x.f) + '"></div><div><label>Углеводы, г</label><input id="fe_c" inputmode="decimal" value="' + V(x.c) + '"></div></div>' +
    '<label>Порция по умолчанию (г или шт)</label><input id="fe_q" inputmode="decimal" value="' + x.q + '"><label>Штрихкод (необязательно)</label><input id="fe_bc" inputmode="numeric" value="' + e(x.bc || '') + '">' +
    '<button class="block" style="margin-top:12px" onclick="saveFoodEdit(\'' + (id || '') + '\')">Сохранить</button>' +
    (id ? '<button class="danger block" style="margin-top:8px" onclick="delFoodBase(\'' + id + '\')">Удалить из базы</button>' : '') +
    '<button class="line block" style="margin-top:8px" onclick="closeModal()">Отмена</button>');
}
function saveFoodEdit(id) {
  const n = $('#fe_n').value.trim(); if (!n) return alert('Введи название');
  const o = { n, u: $('#fe_u').value, p: num($('#fe_p').value) || 0, f: num($('#fe_f').value) || 0, c: num($('#fe_c').value) || 0, q: num($('#fe_q').value) || 100, cat: $('#fe_cat').value, bc: ($('#fe_bc').value || '').replace(/\D/g, '') || undefined };
  if (id) { const x = S.foods.find((y) => y.id === id); Object.assign(x, o); delete x.chk; } else { o.id = uid(); S.foods.push(o); foodSel = o.id; }
  save(); closeModal(); render(); fdPrev();
}
function delFoodBase(id) { if (!confirm('Удалить из базы? Записи в дневнике останутся.')) return; S.foods = S.foods.filter((y) => y.id !== id); if (foodSel === id) foodSel = null; save(); closeModal(); render(); }

/* ---------- штрихкод ---------- */
let zxReader = null;
function stopScan() { try { if (zxReader) zxReader.reset(); } catch (x) {} zxReader = null; }
function loadZX() { return window.ZXing ? Promise.resolve() : new Promise((res, rej) => { const el = document.createElement('script'); el.src = 'zxing.min.js'; el.onload = res; el.onerror = () => rej(new Error('lib')); document.head.appendChild(el); }); }
async function openScan() {
  openModal('<h3>Сканер штрихкода</h3><video id="scv" playsinline muted autoplay style="width:100%;border-radius:14px;background:#000;max-height:44vh"></video><div id="scs" class="small-t mute" style="margin:8px 0">Наведи камеру на штрихкод на упаковке…</div><label>Или введи номер штрихкода вручную</label><input id="scm" inputmode="numeric" placeholder="4600…"><button class="block" style="margin-top:8px" onclick="scanManual()">Найти</button><button class="line block" style="margin-top:8px" onclick="closeModal()">Закрыть</button>');
  try {
    await loadZX();
    const Z = window.ZXing, hints = new Map(); hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E, Z.BarcodeFormat.CODE_128]);
    zxReader = new Z.BrowserMultiFormatReader(hints, 250);
    await zxReader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, 'scv', (r) => { if (r) { const c = r.getText(); closeModal(); handleBarcode(c); } });
  } catch (x) { const el = $('#scs'); if (el) el.textContent = 'Камера недоступна (разреши доступ к камере для сайта в настройках Safari). Введи номер вручную.'; }
}
function scanManual() { const c = ($('#scm').value || '').replace(/\D/g, ''); if (c.length < 8) return alert('Введи номер штрихкода (8–13 цифр)'); closeModal(); handleBarcode(c); }
async function handleBarcode(code) {
  code = String(code).replace(/\D/g, '');
  const loc = S.foods.find((f) => f.bc === code);
  if (loc) { foodSel = loc.id; render(); fdPrev(); toast('Нашёл в твоей базе: ' + loc.n); return; }
  toast('Ищу штрихкод ' + code + '…');
  const pre = { bc: code };
  try {
    const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=product_name,brands,nutriments,serving_quantity');
    const j = await r.json();
    if (j && j.status === 1 && j.product) {
      const n = j.product.nutriments || {}, r1 = (v) => (v == null || v === '' ? undefined : rnd(+v, 1));
      pre.n = [j.product.product_name, j.product.brands && j.product.brands.split(',')[0]].filter(Boolean).join(' · ');
      pre.p = r1(n.proteins_100g); pre.f = r1(n.fat_100g); pre.c = r1(n.carbohydrates_100g);
      pre.q = +j.product.serving_quantity > 0 ? +j.product.serving_quantity : 100; pre.found = true;
    }
  } catch (x) { pre.offline = true; }
  openFoodEdit('', pre);
}

/* ---------- питание: динамика по дням ---------- */
function dayTot(iso) {
  const it = S.food.filter((f) => f.d === iso); if (!it.length) return null;
  return it.reduce((a, f) => ({ kcal: a.kcal + f.kcal, p: a.p + f.p, f: a.f + f.f, c: a.c + f.c }), { kcal: 0, p: 0, f: 0, c: 0 });
}
function foodStreak() { let d = today(), n = 0; if (!dayTot(d)) d = addDays(d, -1); while (dayTot(d)) { n++; d = addDays(d, -1); } return n; }
function barChart(vals, norm, kind) {
  const W = 600, H = 190, L = 42, R = 10, T = 18, B = 26, n = vals.length;
  const mx = Math.max(norm * 1.25, ...vals.map((x) => x.v || 0));
  const Y = (v) => T + (1 - v / mx) * (H - T - B);
  const bw = (W - L - R) / n, w = Math.min(34, bw * 0.68);
  let g = '', bars = '';
  [0, 0.5, 1].forEach((t) => { const v = mx * t, y = Y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#33252a"/><text x="' + (L - 6) + '" y="' + (y + 5) + '" text-anchor="end">' + fint(v) + '</text>'; });
  vals.forEach((x, k) => {
    const cx = L + bw * k + bw / 2;
    if (x.v != null) {
      const over = kind === 'kcal' && x.v > norm * 1.05, ok = kind === 'kcal' ? (x.v >= norm * 0.85 && !over) : x.v >= norm * 0.95;
      bars += '<rect x="' + (cx - w / 2).toFixed(1) + '" y="' + Y(x.v).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + (H - B - Y(x.v)).toFixed(1) + '" rx="3" fill="' + (over ? '#c8a45d' : ok ? '#b3304a' : '#5b3a43') + '"/>';
      if (n <= 14) bars += '<text x="' + cx.toFixed(1) + '" y="' + (Y(x.v) - 4).toFixed(1) + '" text-anchor="middle" style="font-size:12px;fill:#f4eeee">' + fint(x.v) + '</text>';
    }
    if (n <= 14 || k % 5 === 0 || k === n - 1) { const m = x.d.split('-'); bars += '<text x="' + cx.toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle" style="font-size:12px">' + pad(+m[2]) + '.' + m[1] + '</text>'; }
  });
  const ny = Y(norm);
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%">' + g + bars + '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + ny + '" y2="' + ny + '" stroke="#c8a45d" stroke-dasharray="6 5" stroke-width="1.5"/><text x="' + (W - R) + '" y="' + (ny - 5) + '" text-anchor="end" style="fill:#c8a45d">норма ' + fint(norm) + '</text></svg>';
}
function eduFood() {
  const N = S.norms, w = latestOf('weight'), bm = latestOf('bmr');
  const kc = N.p * 4 + N.f * 9 + N.c * 4;
  let t = '<li>Калории в граммах: белок и углеводы по 4 ккал, жиры 9 ккал. Твои 160/65/270 дают ' + fint(kc) + ' ккал.</li>';
  if (w) t += '<li>Белок: ' + N.p + ' г при весе ' + fmt(w.v) + ' кг это <b>' + fmt(N.p / w.v, 1) + ' г на кг</b>. Для сохранения мышц при сжигании жира ориентируются на 1,6–2,2 г на кг.</li>';
  if (bm) t += '<li>Обмен покоя по InBody ' + fint(bm.v) + ' ккал. С тренировками 3–4 раза в неделю расход ориентировочно ' + fint(bm.v * 1.55) + '–' + fint(bm.v * 1.65) + ' ккал, значит дефицит при норме ' + fint(N.kcal) + ' примерно ' + fint(bm.v * 1.55 - N.kcal) + '–' + fint(bm.v * 1.65 - N.kcal) + ' ккал в день. Это оценка, реальный расход покажет динамика веса за 2–3 недели.</li>';
  t += '<li>Цвет столбиков: бордовый — в норме, золотой — перебор калорий, тусклый — недобор. Дни без записей в среднем не учитываются.</li>';
  return '<details class="card"><summary style="font-size:15px;color:var(--text)">Как читать эти цифры</summary><ul class="edu">' + t + '</ul></details>';
}
function foodTopCard(ds, nDays) {
  const set = new Set(ds), items = S.food.filter((f) => set.has(f.d)); if (!items.length) return '';
  const agg = {}; let P = 0;
  items.forEach((f) => { const nm = f.n.replace(/,\s*[\d.,]+\s*(г|шт)$/, ''), k = f.fid || nm.toLowerCase(); const o = agg[k] || (agg[k] = { n: nm, c: 0, k: 0, p: 0, amt: 0, u: '' }); o.c++; o.k += f.kcal; o.p += f.p; P += f.p; if (f.amt) { o.amt += f.amt; const b = (S.foods || []).find((y) => y.id === f.fid); o.u = b ? fdUnit(b) : ''; } });
  const top = Object.values(agg).sort((a, b) => b.p - a.p).slice(0, 8);
  const N = S.norms; const lowP = ds.filter((d) => dayTot(d).p < N.p * 0.9).length, lowK = ds.filter((d) => dayTot(d).kcal < N.kcal * 0.85).length;
  let h = '<div class="card"><h2>Что ты ел</h2><div class="small-t mute">Главные источники белка за период (за ' + nDays + ' дн. с записями):</div>';
  h += top.map((o) => '<div class="item" style="padding:7px 0"><div class="sp"><b>' + e(o.n) + '</b><br><span class="small-t mute">' + o.c + ' раз' + (o.amt ? ' · всего ' + fint(o.amt) + ' ' + o.u : '') + ' · ' + fint(o.k / nDays) + ' ккал в день</span></div><div style="text-align:right"><b>' + fint(o.p / nDays) + ' г</b><br><span class="small-t mute">' + fint(o.p / Math.max(1, P) * 100) + '% белка</span></div></div>').join('');
  const mm = [1, 2, 3, 4, 5, 6].map((n) => { const v = ds.map((d) => fsum(S.food.filter((f) => f.d === d && f.m === n)).kcal).filter((x) => x > 0); return { n, v: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, days: v.length }; });
  if (mm.some((x) => x.v)) h += '<div style="margin-top:10px"><b class="small-t">В среднем по приёмам</b><div class="small-t mute">' + mm.filter((x) => x.v).map((x) => 'приём ' + x.n + ': ' + fint(x.v) + ' ккал (' + x.days + ' дн.)').join(' · ') + '</div></div>';
  h += '<div class="small-t" style="margin-top:10px;color:var(--gold)">Белка ниже 90% нормы: ' + lowP + ' из ' + nDays + ' дн. · калорий ниже 85% нормы: ' + lowK + ' из ' + nDays + ' дн.</div></div>';
  return h;
}
function vFoodStats() {
  const N = S.norms, n = foodRange;
  const days = Array.from({ length: n }, (_, k) => addDays(today(), -(n - 1 - k)));
  const tot = days.map((d) => ({ d, t: dayTot(d) })), logged = tot.filter((x) => x.t);
  let h = '<div class="chips">' + [7, 14, 30].map((k) => '<button class="' + (k === n ? 'on' : '') + '" onclick="foodRange=' + k + ';render()">' + k + ' дней</button>').join('') + '</div>';
  if (!logged.length) return h + '<div class="empty">За этот период нет записей. Добавляй еду на вкладке «День».</div>' + eduFood();
  const avg = (k) => logged.reduce((a, x) => a + x.t[k], 0) / logged.length;
  const ak = avg('kcal'), ap = avg('p');
  const inNorm = logged.filter((x) => x.t.kcal >= N.kcal * 0.85 && x.t.kcal <= N.kcal * 1.05 && x.t.p >= N.p * 0.9).length;
  const streak = foodStreak();
  h += '<div class="card"><h2>За ' + n + ' дней</h2><div class="grid2">' +
    '<div class="stat"><div class="v">' + fint(ak) + '</div><div class="l">ккал в день (норма ' + fint(N.kcal) + ')</div></div>' +
    '<div class="stat"><div class="v">' + fint(ap) + ' г</div><div class="l">белка в день (норма ' + N.p + ')</div></div>' +
    '<div class="stat"><div class="v">' + inNorm + ' из ' + logged.length + '</div><div class="l">дней в норме</div></div>' +
    '<div class="stat"><div class="v">' + streak + '</div><div class="l">дн. подряд с записями</div></div></div>';
  const notes = [];
  if (logged.length < n * 0.7) notes.push('Записано ' + logged.length + ' из ' + n + ' дней: чем реже записи, тем менее точная картина.');
  if (ap < N.p * 0.9) notes.push('Белка в среднем ' + Math.round(ap / N.p * 100) + '% нормы. Он защищает мышцы при сжигании жира: добавь порцию творога, яиц, рыбы или курицы.');
  if (ak > N.kcal * 1.05) notes.push('В среднем выше нормы на ' + fint(ak - N.kcal) + ' ккал. Для сжигания жира держи калории в коридоре нормы.');
  else if (ak < N.kcal * 0.85) notes.push('В среднем сильно ниже нормы (на ' + fint(N.kcal - ak) + ' ккал). Слишком глубокий дефицит бьёт по мышцам и силе, добавь еды.');
  h += notes.length ? notes.map((x) => '<div class="note">' + x + '</div>').join('') : '<div class="note good">Калории и белок в коридоре нормы. Так держать.</div>';
  h += '</div>';
  h += foodTopCard(logged.map((x) => x.d), logged.length);
  h += '<div class="card"><h2>Калории по дням</h2>' + barChart(tot.map((x) => ({ d: x.d, v: x.t ? x.t.kcal : null })), N.kcal, 'kcal') + '</div>';
  h += '<div class="card"><h2>Белок по дням, г</h2>' + barChart(tot.map((x) => ({ d: x.d, v: x.t ? x.t.p : null })), N.p, 'p') + '</div>';
  return h + eduFood();
}
