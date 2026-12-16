'use strict';
/* ====================== Мой прогресс · DDX ====================== */
const KEY = 'gym_v1';
const TABS = [['train', '🏋️', 'Тренировка'], ['prog', '📈', 'Прогресс'], ['cal', '📅', 'Календарь'], ['food', '🍽️', 'Питание'], ['more', '⚙️', 'Ещё']];
let calMonth = '', foodMeal = 1, tab = 'train', openSess = {}, foodDay = '', foodSel = null, measSel = 'weight', deferredInstall = null;
let progSub = 'body', strSel = '', strMetric = 'w', foodSub = 'day', foodRange = 7, progSel = [], progPhotos = [];
try { tab = sessionStorage.getItem('tab') || 'train'; } catch (x) {}

/* ---------- утилиты ---------- */
const $ = (s) => document.querySelector(s);
const e = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoOf(new Date());
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
const tms = (iso) => new Date(iso + 'T12:00:00').getTime();
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const fdate = (iso) => { const [y, m, d] = iso.split('-'); return +d + ' ' + MON[+m - 1]; };
const fdateY = (iso) => { const [y, m, d] = iso.split('-'); return pad(+d) + '.' + m + '.' + y.slice(2); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const num = (v) => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const rnd = (n, d = 1) => Math.round(n * Math.pow(10, d)) / Math.pow(10, d);
const fmt = (n, d = 1) => (n == null || !isFinite(n)) ? '–' : String(rnd(n, d)).replace('.', ',');
const fint = (n) => Math.round(n).toLocaleString('ru-RU');
const sgn = (n, d = 1) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), d);

/* ---------- состояние ---------- */
function defaults() {
  return {
    v: 1, seeded: false, lastBackup: null,
    profile: { height: 180, birth: '1983-12-15', goalFat: 15 },
    norms: { kcal: 2300, p: 160, f: 65, c: 270 },
    settings: { rest: 90 },
    links: {}, notes: {}, eq: {}, sched: { mode: 'every', every: 2, days: [1, 3, 5] }, slots: { A: PROGRAM.A.list.slice(), B: PROGRAM.B.list.slice() },
    custom: { exs: [] }, absLib: [],
    sessions: [], activeId: null, body: [], food: [],
  };
}
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (x) {}
  const def = defaults();
  if (!d) d = def;
  const EQ_DEF = { hack: 'mach', ldbp: 'db', fly: 'db', face: 'cable', calf: 'mach', sldl: 'bb', slc: 'mach', pullup: 'bw', row: 'bb', prayer: 'cable', dblr: 'db', incurl: 'db', skull: 'bb', dips: 'bw', janicki: 'db', defpu: 'bw', llc: 'mach', superman: 'cable', ghr: 'bw' };
  if (d.dbx && !d.eq) { d.eq = {}; Object.keys(d.dbx).forEach((k) => { if (d.dbx[k]) d.eq[k] = 'db'; }); }
  for (const k of Object.keys(def)) if (d[k] == null) d[k] = def[k];
  if (!d.sched.mode) { d.sched.mode = 'every'; d.sched.every = 2; }
  Object.keys(EQ_DEF).forEach((k) => { if (d.eq[k] == null && !(d.dbx && k in d.dbx)) d.eq[k] = EQ_DEF[k]; });
  d.profile = Object.assign({}, def.profile, d.profile);
  d.norms = Object.assign({}, def.norms, d.norms);
  d.settings = Object.assign({}, def.settings, d.settings);
  d.slots = Object.assign({}, def.slots, d.slots);
  d.custom = Object.assign({ exs: [] }, d.custom);
  if (!Array.isArray(d.foods)) d.foods = FOODS_SEED.map((x, i) => Object.assign({ id: 'fd' + i }, x));
  if (!d.seeded) {
    // Базовый замер из отчёта InBody от 23.10.2026
    if (!d.body.some((b) => b.d === '2026-10-23'))
      d.body.push({ id: uid(), d: '2026-10-23', src: 'inbody', weight: 78.3, fatPct: 21.4, fatMass: 16.8, smm: 35.2, bmi: 24.4, bmr: 1699, visceral: 7, whr: 0.96, score: 76 });
    d.seeded = true;
  }
  return d;
}
let S = load();
let saveFail = false;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); saveFail = false; }
  catch (x) { if (!saveFail) alert('Не удалось сохранить данные: память браузера заполнена или запрещена. Сделай резервную копию (Ещё → Резервная копия).'); saveFail = true; }
}
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (x) {}

/* ---------- IndexedDB для фото InBody ---------- */
let _db = null;
const idb = () => _db || (_db = new Promise((res, rej) => {
  const q = indexedDB.open('gym_photos', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('p', { keyPath: 'id' });
  q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
}));
const idbReq = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('p', mode); const r = fn(t.objectStore('p')); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); }); };
const photoPut = (p) => idbReq('readwrite', (s) => s.put(p)).catch(() => {});
const photoGet = (id) => idbReq('readonly', (s) => s.get(id)).catch(() => null);
const photoDel = (id) => idbReq('readwrite', (s) => s.delete(id)).catch(() => {});
const photoAll = () => idbReq('readonly', (s) => s.getAll()).catch(() => []);
const photoClear = () => idbReq('readwrite', (s) => s.clear()).catch(() => {});

/* ---------- упражнения ---------- */
function getEx(id) {
  const c = S.custom.exs.find((x) => x.id === id);
  const b = c || EXERCISES[id];
  if (!b) return { id, ru: id, sub: '', sets: 3, lo: 8, hi: 12, inc: 2.5, link: '' };
  return Object.assign({ id, alts: [], bw: false, muscles: '', tip: '' }, b, { link: S.links[id] != null ? S.links[id] : (b.link || '') });
}
const allExIds = () => Object.keys(EXERCISES).concat(S.custom.exs.map((x) => x.id));
const absUnit = (name) => /планк|удерж|стойк/i.test(name) ? 'sec' : 'reps';

/* ---------- тренировки: данные ---------- */
const active = () => S.sessions.find((s) => s.id === S.activeId) || null;
const newSet = () => ({ w: null, r: null, done: false });
const finished = () => S.sessions.filter((s) => s.finishedAt).sort((a, b) => (b.date + b.startedAt).localeCompare(a.date + a.startedAt, 'en', { numeric: true }));
const nextType = () => { const l = finished()[0]; return l ? (l.type === 'A' ? 'B' : 'A') : 'A'; };

function exInfo(grp, blk) {
  if (grp === 'a') return { ru: blk.name, sub: 'Пресс', sets: 3, lo: null, hi: null, inc: 0, bw: true, abs: true, unit: blk.unit, link: '', muscles: '', tip: '', alts: [] };
  return getEx(blk.ex);
}
const keyOf = (grp, blk) => grp === 'a' ? 'abs:' + blk.name.toLowerCase() : blk.ex;
const blkOf = (s, grp, i) => grp === 'a' ? s.abs[i] : s.exs[i];
function validSets(info, blk) {
  return blk.sets.filter((x) => !x.wu && x.r > 0 && (x.w != null || info.bw)).map((x) => ({ w: x.w == null ? 0 : x.w, r: x.r }));
}
const e1rm = (x) => x.w * (1 + x.r / 30);
const betterSet = (a, b) => !a || b.w > a.w || (b.w === a.w && b.r > a.r) ? b : a;
/** Гантели: в дневнике пишем вес одной гантели, тоннаж считается ×2 для упражнений с отметкой S.dbx */
const EQ = [['db', 'Гантели', 'вес одной гантели, тоннаж ×2'], ['kb2', 'Две гири', 'вес одной гири, тоннаж ×2'], ['kb', 'Гиря (одна)', 'вес гири'], ['bb', 'Штанга', 'вес на штанге, с грифом'], ['smith', 'Смит', 'вес на штанге в Смите'], ['mach', 'Тренажёр', 'вес по стеку / блины'], ['cable', 'Блок / кроссовер', 'вес по стеку'], ['bw', 'Свой вес', 'доп. вес, если есть'], ['oth', 'Другое', 'резинка, диск и т.п.']];
const eqName = (ex) => { const q = EQ.find((x) => x[0] === (S.eq || {})[ex]); return q ? q[1] : null; };
const dbm = (ex) => (ex && S.eq && (S.eq[ex] === 'db' || S.eq[ex] === 'kb2')) ? 2 : 1;
const eqKey = (grp, blk) => grp === 'a' ? 'abs:' + blk.name.toLowerCase() : blk.ex;
function tonnage(info, blk) { return dbm(blk.ex || (blk.name ? 'abs:' + blk.name.toLowerCase() : '')) * validSets(info, blk).reduce((a, x) => a + (x.w > 0 ? x.w * x.r : 0), 0); }
function openEq(grp, i) {
  const b = blkOf(active(), grp, i), k = eqKey(grp, b), cur = (S.eq || {})[k];
  openModal('<h3>Каким снарядом делаешь?</h3><div class="small-t mute" style="margin-bottom:8px">«Гантели»: пиши вес одной гантели, тоннаж посчитается ×2. Остальное считается как записано.</div>' +
    EQ.map((q) => '<button class="' + (cur === q[0] ? '' : 'ghost ') + 'block" style="margin:5px 0;text-align:left" onclick="setEq(\'' + k.replace(/'/g, '') + '\',\'' + q[0] + '\')">' + (cur === q[0] ? '✓ ' : '') + '<b>' + q[1] + '</b><br><small class="mute">' + q[2] + '</small></button>').join('') +
    '<button class="line block" style="margin-top:8px" onclick="setEq(\'' + k.replace(/'/g, '') + '\',\'\')">Не указывать</button>');
}
function setEq(ex, v) { if (!S.eq) S.eq = {}; S.eq[ex] = v || 'none'; save(); closeModal(); render(); toast(dbm(ex) === 2 ? eqName(ex) + ': тоннаж ×2' : (v ? 'Снаряд: ' + eqName(ex) : 'Снаряд не указан')); }

/** История упражнения из завершённых тренировок (новые сверху), без текущей */
function history(key) {
  const out = [];
  for (const s of finished()) {
    if (s.id === S.activeId) continue;
    const list = key.startsWith('abs:') ? s.abs.filter((a) => 'abs:' + a.name.toLowerCase() === key) : s.exs.filter((x) => x.ex === key);
    for (const blk of list) {
      const info = key.startsWith('abs:') ? { bw: true } : getEx(blk.ex);
      const v = validSets(info, blk);
      if (v.length) out.push({ date: s.date, sets: v });
    }
  }
  return out;
}
function bestOf(h) { let b = null; h.forEach((x) => x.sets.forEach((st) => { b = betterSet(b, st); })); return b; }
function lastInfo(key) {
  const h = history(key);
  if (!h.length) return null;
  const cut = addDays(today(), -14);
  const recent = h.filter((x) => x.date >= cut);
  const best = recent.length ? bestOf(recent) : null;
  return { h, last: h[0], best, recent: recent.length > 0, old: !recent.length ? bestOf([h[0]]) : null, oldDate: h[0].date };
}
/** Застой: за последние 3 тренировки лучший подход не стал лучше, чем в самой старой из них (допуск 1%) */
function stallInfo(key, info) {
  if (info.abs || !info.hi) return null;
  const h = history(key); if (h.length < 3) return null;
  const m = (x) => { const b = bestOf([x]); return b.w > 0 ? e1rm(b) : b.r; };
  const e0 = m(h[0]), e1 = m(h[1]), e2 = m(h[2]);
  return (e0 <= e2 * 1.01 && e1 <= e2 * 1.01) ? { n: 3 } : null;
}
function setStr(info, st) {
  if (info.unit === 'sec') return (st.w > 0 ? fmt(st.w) + ' кг × ' : '') + st.r + ' сек';
  if (st.w === 0) return 'свой вес × ' + st.r;
  return fmt(st.w) + ' кг × ' + st.r;
}
function targetFor(info, b) {
  if (!b || info.abs || !info.hi) return null;
  if (b.r >= info.hi) return { w: b.w + info.inc, r: info.lo, up: true };
  return { w: b.w, r: b.r + 1, up: false };
}
const workIdx = (blk, j) => blk.sets.slice(0, j).filter((x) => !x.wu).length;
const ph = (li, j) => { if (!li) return null; const a = li.last.sets; return a[j] || a[a.length - 1]; };

function startSession(type) {
  const exs = S.slots[type].map((id) => ({ ex: id, sets: Array.from({ length: getEx(id).sets }, newSet) }));
  const l = finished()[0];
  const abs = ((l && l.abs) || []).map((a) => ({ name: a.name, unit: a.unit, sets: Array.from({ length: Math.max(1, a.sets.length) }, newSet) }));
  const s = { id: uid(), date: today(), type, startedAt: Date.now(), finishedAt: null, exs, abs };
  S.sessions.push(s); S.activeId = s.id; save(); render(); window.scrollTo(0, 0);
}
function discardSession() {
  const s = active(); if (!s) return;
  if (!confirm('Удалить эту тренировку без сохранения?')) return;
  S.sessions = S.sessions.filter((x) => x.id !== s.id); S.activeId = null; stopRest(); save(); render();
}
function finishSession() {
  const s = active(); if (!s) return;
  let n = 0;
  s.exs.forEach((b) => { n += validSets(getEx(b.ex), b).length; });
  s.abs.forEach((b) => { n += validSets({ bw: true }, b).length; });
  if (!n) { if (confirm('Нет ни одного заполненного подхода. Удалить тренировку?')) discardSession(); return; }
  // рекорды: лучший e1RM сегодня против всей истории до этого
  const prs = [];
  s.exs.forEach((b) => {
    const info = getEx(b.ex), v = validSets(info, b);
    if (!v.length) return;
    const hist = history(b.ex);
    if (!hist.length) return;
    const topToday = v.reduce((a, x) => (e1rm(x) > e1rm(a) ? x : a), v[0]);
    const topBefore = hist.reduce((m, x) => Math.max(m, ...x.sets.map(e1rm)), 0);
    if (e1rm(topToday) > topBefore + 0.01) prs.push({ name: info.ru, st: setStr(info, topToday) });
  });
  s.finishedAt = Date.now(); S.activeId = null; stopRest(); save();
  openSummary(s, prs); render(); window.scrollTo(0, 0);
}
function reopenSession(id) {
  if (active()) { alert('Сначала заверши текущую тренировку.'); return; }
  const s = S.sessions.find((x) => x.id === id); if (!s) return;
  s.finishedAt = null; S.activeId = s.id; save(); render(); window.scrollTo(0, 0);
}
function delSession(id) {
  if (!confirm('Удалить эту тренировку из истории?')) return;
  S.sessions = S.sessions.filter((x) => x.id !== id); save(); render();
}

/* ---------- ввод подходов ---------- */
function setVal(grp, i, j, f, v) {
  const s = active(); if (!s) return;
  const st = blkOf(s, grp, i).sets[j];
  st[f] = num(v); save(); updTon(grp, i);
}
function updTon(grp, i) {
  const s = active(); const blk = blkOf(s, grp, i); const info = exInfo(grp, blk);
  const el = document.getElementById('ton_' + grp + i); if (!el) return;
  const t = tonnage(info, blk);
  el.innerHTML = t > 0 ? 'Тоннаж: <b>' + fint(t) + ' кг</b>' : (validSets(info, blk).length ? 'Подходов: <b>' + validSets(info, blk).length + '</b>' : '');
}
function toggleDone(grp, i, j) {
  const s = active(); const blk = blkOf(s, grp, i); const st = blk.sets[j]; const info = exInfo(grp, blk);
  if (!st.done) {
    const li = lastInfo(keyOf(grp, blk)); const p = st.wu ? null : ph(li, workIdx(blk, j));
    if (st.r == null && p) st.r = p.r;
    if (st.w == null && p) st.w = p.w;
    if (st.w == null && info.bw) st.w = 0;
    if (!(st.r > 0)) { toast('Введи повторы (или хотя бы один подход в прошлый раз)'); return; }
    st.done = true; save(); startRest(); beep(false);
  } else { st.done = false; save(); }
  render();
}
function toggleWu(grp, i, j) { const s = active(); const st = blkOf(s, grp, i).sets[j]; st.wu = !st.wu; save(); render(); }
function addWarm(grp, i) { const s = active(); blkOf(s, grp, i).sets.unshift({ w: null, r: null, done: false, wu: true }); save(); render(); }
function editNote(grp, i) {
  const s = active(); const key = keyOf(grp, blkOf(s, grp, i));
  const v = prompt('Заметка к упражнению (настройки тренажёра, ощущения). Пусто = удалить:', S.notes[key] || '');
  if (v == null) return;
  if (v.trim()) S.notes[key] = v.trim(); else delete S.notes[key];
  save(); render();
}
function openProgIdx(grp, i) { const s = active(); strSel = keyOf(grp, blkOf(s, grp, i)); strMetric = 'w'; progSub = 'str'; go('prog'); }
function addSet(grp, i) { const s = active(); blkOf(s, grp, i).sets.push(newSet()); save(); render(); }
function delSet(grp, i) { const s = active(); const b = blkOf(s, grp, i); if (b.sets.length > 1) { b.sets.pop(); save(); render(); } }
function fillLast(grp, i) {
  const s = active(); const blk = blkOf(s, grp, i); const li = lastInfo(keyOf(grp, blk)); if (!li) return;
  blk.sets.forEach((st, j) => { const p = st.wu ? null : ph(li, workIdx(blk, j)); if (p) { if (st.w == null) st.w = p.w; if (st.r == null) st.r = p.r; } });
  save(); render();
}
function fillTarget(grp, i) {
  const s = active(); const blk = blkOf(s, grp, i); const info = exInfo(grp, blk); const li = lastInfo(keyOf(grp, blk));
  const t = li && targetFor(info, li.best || li.old); if (!t) return;
  blk.sets.forEach((st) => { if (!st.wu) { st.w = t.w; st.r = null; } });
  save(); render(); toast('Подставил вес ' + fmt(t.w) + ' кг во все подходы. Повторы впиши сам');
}
function removeEx(i) {
  const s = active(); const id = s.exs[i].ex; if (!confirm('Убрать «' + getEx(id).ru + '» из этой тренировки?')) return;
  s.exs.splice(i, 1);
  if (S.slots[s.type].includes(id) && confirm('Убрать «' + getEx(id).ru + '» из программы ' + s.type + ' насовсем?\n\nОК: насовсем (на следующих тренировках не будет)\nОтмена: только сегодня')) S.slots[s.type] = S.slots[s.type].filter((x) => x !== id);
  save(); render();
}
function swapEx(i) {
  const s = active(); const cur = getEx(s.exs[i].ex); const alts = cur.alts || [];
  if (!alts.length) return;
  openModal('<h3>Заменить упражнение</h3><p class="mute small-t">Замена запоминается для следующих тренировок ' + s.type + '.</p>' +
    alts.map((id) => '<button class="ghost block" style="margin:6px 0;text-align:left" onclick="doSwap(' + i + ",'" + id + "')\"><b>" + e(getEx(id).ru) + '</b><br><small class="mute">' + e(getEx(id).sub) + ' · ' + getEx(id).sets + ' × ' + getEx(id).lo + '–' + getEx(id).hi + '</small></button>').join('') +
    '<button class="line block" style="margin-top:8px" onclick="closeModal()">Отмена</button>');
}
function doSwap(i, id) {
  const s = active(); const old = s.exs[i].ex; const ex = getEx(id);
  s.exs[i] = { ex: id, sets: Array.from({ length: ex.sets }, newSet) };
  const k = S.slots[s.type].indexOf(old); if (k >= 0) S.slots[s.type][k] = id;
  save(); closeModal(); render();
}
function openAdd() {
  const s = active(); const have = new Set(s.exs.map((x) => x.ex));
  const opts = allExIds().filter((id) => !have.has(id));
  openModal('<h3>Добавить упражнение</h3>' +
    opts.map((id) => '<button class="ghost block" style="margin:5px 0;text-align:left" onclick="doAdd(\'' + id + '\')"><b>' + e(getEx(id).ru) + '</b><br><small class="mute">' + e(getEx(id).sub) + '</small></button>').join('') +
    '<label style="display:flex;gap:10px;align-items:center;margin:12px 0 4px;color:var(--text);font-size:15px"><input type="checkbox" id="add_keep" checked style="width:24px;min-height:24px;flex:0 0 24px"> Оставить в программе тренировки ' + s.type + ' навсегда</label>' +
    '<details style="margin-top:10px"><summary>Своё упражнение</summary><label>Название</label><input id="cx_n" placeholder="Например: Жим в тренажёре"><div class="grid3" style="margin-top:8px"><div><label>Подходов</label><input id="cx_s" inputmode="numeric" value="3"></div><div><label>Повт. от</label><input id="cx_lo" inputmode="numeric" value="8"></div><div><label>Повт. до</label><input id="cx_hi" inputmode="numeric" value="12"></div></div><button class="block" style="margin-top:10px" onclick="doAddCustom()">Создать и добавить</button></details>' +
    '<button class="line block" style="margin-top:10px" onclick="closeModal()">Закрыть</button>');
}
function doAdd(id) {
  const s = active(); const keep = $('#add_keep') ? $('#add_keep').checked : false;
  const item = { ex: id, sets: Array.from({ length: getEx(id).sets }, newSet) };
  const ci = s.exs.length && s.exs[s.exs.length - 1].ex === 'calf' ? s.exs.length - 1 : -1;   // икры остаются последними
  if (ci >= 0) s.exs.splice(ci, 0, item); else s.exs.push(item);
  if (keep && !S.slots[s.type].includes(id)) {
    const sl = S.slots[s.type], k = sl[sl.length - 1] === 'calf' ? sl.length - 1 : sl.length;
    sl.splice(k, 0, id);
  }
  save(); closeModal(); render();
}
function doAddCustom() {
  const n = $('#cx_n').value.trim(); if (!n) return alert('Введи название');
  const id = 'c_' + uid();
  S.custom.exs.push({ id, ru: n, sub: 'Своё упражнение', sets: Math.max(1, num($('#cx_s').value) || 3), lo: num($('#cx_lo').value) || 8, hi: num($('#cx_hi').value) || 12, inc: 2.5, link: '' });
  doAdd(id);
}
function openAbsAdd() {
  const s = active(); const have = new Set(s.abs.map((a) => a.name.toLowerCase()));
  const lib = ABS_PRESETS.concat(S.absLib).filter((n, k, a) => a.indexOf(n) === k && !have.has(n.toLowerCase()));
  openModal('<h3>Добавить на пресс</h3><div class="chips">' + lib.map((n) => '<button onclick="doAbs(\'' + e(n).replace(/'/g, '') + '\')">' + e(n) + '</button>').join('') + '</div>' +
    '<label style="margin-top:10px">Своё упражнение</label><div class="row"><input id="abs_n" placeholder="Название" style="flex:1"><button onclick="doAbs()">Добавить</button></div><p class="mute small-t">Если в названии есть «планка» или «удержание», подходы считаются в секундах.</p>' +
    '<button class="line block" onclick="closeModal()">Закрыть</button>');
}
function doAbs(name) {
  name = (name || ($('#abs_n') && $('#abs_n').value) || '').trim(); if (!name) return;
  const s = active();
  if (s.abs.some((a) => a.name.toLowerCase() === name.toLowerCase())) { closeModal(); return; }
  s.abs.push({ name, unit: absUnit(name), sets: [newSet(), newSet(), newSet()] });
  if (!ABS_PRESETS.includes(name) && !S.absLib.includes(name)) S.absLib.push(name);
  save(); closeModal(); render();
}
function removeAbs(i) { const s = active(); if (!confirm('Убрать «' + s.abs[i].name + '»?')) return; s.abs.splice(i, 1); save(); render(); }

/* ---------- видео ---------- */
function videoBtn(id) {
  const ex = getEx(id);
  return ex.link ? '<a href="' + e(ex.link) + '" target="_blank" rel="noopener"><button class="icon" title="Видео">▶</button></a>'
    : '<button class="icon" title="Добавить ссылку на видео" onclick="askLink(\'' + id + '\')">＋▶</button>';
}
function askLink(id) {
  const v = prompt('Ссылка на видео «' + getEx(id).ru + '» (например, из Telegram-канала):', getEx(id).link || '');
  if (v == null) return;
  S.links[id] = v.trim(); save(); render();
}

/* ---------- таймер отдыха ---------- */
let rest = { end: 0, int: null, ring: false };
let actx = null;
function beep(long) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = long ? 880 : 600; g.gain.value = 0.08; o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + (long ? 0.45 : 0.08));
  } catch (x) {}
}
function startRest(sec) {
  sec = sec || S.settings.rest || 90;
  rest.end = Date.now() + sec * 1000; rest.ring = false;
  $('#rest').style.display = 'block'; document.body.classList.add('rest-on'); tickRest();
  if (!rest.int) rest.int = setInterval(tickRest, 250);
}
function tickRest() {
  const left = Math.ceil((rest.end - Date.now()) / 1000);
  const el = $('#rest'); if (!el) return;
  const t = left > 0 ? Math.floor(left / 60) + ':' + pad(left % 60) : 'Пора!';
  el.innerHTML = '<div class="in"><div class="t ' + (left <= 0 ? 'end' : '') + '">' + (left > 0 ? '⏱ ' : '✅ ') + t + '</div><button class="icon" onclick="restAdd(-15)">−15</button><button class="icon" onclick="restAdd(15)">+15</button><button class="icon" onclick="stopRest()">✕</button></div>';
  if (left <= 0 && !rest.ring) { rest.ring = true; try { navigator.vibrate && navigator.vibrate([250, 100, 250]); } catch (x) {} beep(true); setTimeout(() => { if (Date.now() - rest.end > 4000) stopRest(); }, 6000); }
  if (left <= -8) stopRest();
}
function restAdd(s) { rest.end += s * 1000; rest.ring = false; tickRest(); }
function stopRest() { clearInterval(rest.int); rest.int = null; document.body.classList.remove('rest-on'); const el = $('#rest'); if (el) { el.style.display = 'none'; el.innerHTML = ''; } }

/* ---------- экран: тренировка ---------- */
function exCard(s, grp, i) {
  const blk = blkOf(s, grp, i), info = exInfo(grp, blk), key = keyOf(grp, blk);
  const li = lastInfo(key);
  const nDone = blk.sets.filter((x) => x.done).length;
  const allDone = nDone === blk.sets.length && nDone > 0;
  const unit = info.unit === 'sec' ? 'сек' : 'повт';
  const wl = info.bw ? 'кг (доп.)' : 'кг';
  let lastHtml = '';
  if (li) {
    const b = li.best || li.old;
    const when = li.recent ? 'за 14 дней' : fdate(li.oldDate) + ', давно';
    const lastSession = li.last.sets.map((x) => (info.unit === 'sec' ? x.r : (x.w === 0 && info.bw ? '' : fmt(x.w) + '×') + x.r)).join(' · ');
    const t = targetFor(info, b);
    lastHtml = '<div class="last">Прошлый раз <span class="mute">(' + when + ')</span>: <b>' + setStr(info, b) + '</b>' +
      (t ? '<br><span class="tg">Цель: ' + (t.w > 0 ? fmt(t.w) + ' кг × ' : '') + t.r + (t.up ? ' · прибавь вес!' : ' · на повтор больше') + '</span>' : '') +
      '<br><span class="mute small-t">Последняя (' + fdate(li.last.date) + '): ' + e(lastSession) + '</span></div>';
  } else lastHtml = '<div class="last mute">Прошлый раз: пока нет записей. Первый раз просто запиши свои веса.</div>';
  const stall = stallInfo(key, info);
  if (stall) lastHtml += '<div class="tipbox" style="border-color:var(--amber);margin-top:8px">⚠ <b>Застой:</b> 3 тренировки подряд без роста. Попробуй: 1) снять вес на 10% и сделать все повторы чисто, 2) отдых между подходами 2–3 минуты, 3) проверь сон и калории, 4) если не помогает, замени упражнение (⇄) на пару недель.</div>';
  let wn = 0;
  const rows = blk.sets.map((st, j) => {
    const p = st.wu ? null : ph(li, wn);
    if (!st.wu) wn++;
    const pw = p ? (p.w === 0 && info.bw ? '0' : fmt(p.w)) : '';
    const pr = p ? String(p.r) : '';
    return '<button class="nob ' + (st.wu ? 'wu' : '') + '" title="Нажми, чтобы отметить разминочный подход" onclick="toggleWu(\'' + grp + '\',' + i + ',' + j + ')">' + (st.wu ? 'Р' : wn) + '</button>' +
      '<input class="' + (st.done ? 'dn' : '') + '" inputmode="decimal" placeholder="' + pw + '" value="' + (st.w == null ? '' : String(st.w).replace('.', ',')) + '" onfocus="this.select()" oninput="setVal(\'' + grp + '\',' + i + ',' + j + ',\'w\',this.value)">' +
      '<input class="' + (st.done ? 'dn' : '') + '" inputmode="numeric" placeholder="' + pr + '" value="' + (st.r == null ? '' : st.r) + '" onfocus="this.select()" oninput="setVal(\'' + grp + '\',' + i + ',' + j + ',\'r\',this.value)">' +
      '<button class="chk ' + (st.done ? 'on' : '') + '" onclick="toggleDone(\'' + grp + '\',' + i + ',' + j + ')">✓</button>';
  }).join('');
  const noteHtml = S.notes[key] ? '<div class="tipbox note-b" onclick="editNote(\'' + grp + '\',' + i + ')">📝 ' + e(S.notes[key]) + '</div>' : '';
  const range = info.lo ? info.sets + ' × ' + info.lo + '–' + info.hi : '';
  const tools = grp === 'a'
    ? '<button class="icon" title="Убрать" onclick="removeAbs(' + i + ')">🗑</button>'
    : (info.alts.length ? '<button class="icon" title="Заменить" onclick="swapEx(' + i + ')">⇄</button>' : '') + videoBtn(blk.ex) + '<button class="icon" title="Убрать" onclick="removeEx(' + i + ')">🗑</button>';
  const tip = grp === 'x' && (info.tip || info.muscles) ? '<details><summary>Техника</summary><div class="tipbox"><b>' + e(info.muscles) + '</b><br>' + e(info.tip) + '</div></details>' : '';
  return '<div class="card ex"><div class="ex-h"><div class="ex-n ' + (allDone ? 'done' : '') + '">' + (allDone ? '✓' : i + 1) + '</div>' +
    '<div class="ex-t"><b>' + e(info.ru) + '</b><small>' + e(info.sub) + (range ? ' · ' + range : '') + '</small></div><div class="ex-tools">' + tools + '</div></div>' +
    lastHtml + noteHtml + tip +
    '<div class="sets" style="margin-top:8px"><div class="hd">№</div><div class="hd">' + wl + '</div><div class="hd">' + unit + '</div><div></div>' + rows + '</div>' +
    '<div class="ex-f"><button class="ghost small" onclick="addSet(\'' + grp + '\',' + i + ')">+ подход</button><button class="ghost small" onclick="addWarm(\'' + grp + '\',' + i + ')">+ разминка</button>' +
    (blk.sets.length > 1 ? '<button class="ghost small" onclick="delSet(\'' + grp + '\',' + i + ')">− подход</button>' : '') +
    (li ? '<button class="ghost small" onclick="fillLast(\'' + grp + '\',' + i + ')">Как в прошлый раз</button>' : '') +
    (li && targetFor(info, li.best || li.old) ? '<button class="ghost small" onclick="fillTarget(\'' + grp + '\',' + i + ')">Вес по цели</button>' : '') +
    '<button class="ghost small" style="' + (eqName(key) ? '' : 'border-color:var(--gold)') + '" onclick="openEq(\'' + grp + '\',' + i + ')">🛠 ' + (eqName(key) ? eqName(key) + (dbm(key) === 2 ? ' ×2' : '') : 'снаряд?') + '</button>' +
    '<button class="ghost small" onclick="editNote(\'' + grp + '\',' + i + ')">' + (S.notes[key] ? '✎ заметка' : '📝 заметка') + '</button><button class="ghost small" onclick="openProgIdx(\'' + grp + '\',' + i + ')">📈 график</button>' +
    '<span class="ton" id="ton_' + grp + i + '"></span></div></div>';
}
function vTrain() {
  const s = active();
  if (!s) return vTrainHome();
  const t = new Date(s.startedAt);
  let h = '<div class="sbar"><h3>' + PROGRAM[s.type].title + ' <span class="mute small-t">· ' + fdate(s.date) + ', с ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + '</span></h3><button class="small" onclick="finishSession()">Завершить</button></div>';
  h += '<div class="small-t mute" style="margin:6px 2px">' + e(PROGRAM[s.type].focus) + '. ✓ без ввода подставляет значения «прошлого раза» и запускает таймер отдыха.</div>';
  s.exs.forEach((_, i) => { h += exCard(s, 'x', i); });
  h += '<h2 style="margin:18px 4px 0;font-size:13px;color:var(--mute);text-transform:uppercase;letter-spacing:.06em">Пресс</h2>' + (s.abs.length ? '' : '<div class="card"><div class="empty" style="padding:4px 0">Добавь упражнения на пресс кнопкой ниже</div></div>');
  s.abs.forEach((_, i) => { h += exCard(s, 'a', i); });
  h += '<div class="row" style="margin:6px 0"><button class="ghost sp" onclick="openAbsAdd()">+ Пресс</button><button class="ghost sp" onclick="openAdd()">+ Упражнение</button></div>';
  h += '<button class="block" style="margin-top:8px;min-height:56px" onclick="finishSession()">Завершить тренировку</button>';
  h += '<button class="danger block" style="margin-top:10px" onclick="discardSession()">Удалить без сохранения</button>';
  return h;
}
function sessStats(s) {
  let ton = 0, sets = 0;
  s.exs.forEach((b) => { const i = getEx(b.ex); ton += tonnage(i, b); sets += validSets(i, b).length; });
  s.abs.forEach((b) => { sets += validSets({ bw: true }, b).length; });
  return { ton, sets };
}
function vTrainHome() {
  const nx = nextType(), ot = nx === 'A' ? 'B' : 'A', nxp = nextPlanned();
  const fin = finished();
  const wk = fin.filter((s) => s.date >= addDays(today(), -6)).length;
  let h = '<div class="note" style="margin-top:6px">По очереди: <b>тренировка ' + nx + '</b>' + (nxp && nxp.d !== today() ? ', по расписанию ' + DOW[wdOf(nxp.d)] + ' ' + fdate(nxp.d) : '') + '. За 7 дней: ' + wk + ' ' + (wk === 1 ? 'тренировка' : wk >= 2 && wk <= 4 ? 'тренировки' : 'тренировок') + '.</div>';
  [nx, ot].forEach((t, k) => {
    h += '<button class="pick ' + (k === 0 ? 'next' : 'other') + '" onclick="startSession(\'' + t + '\')"><b>' + PROGRAM[t].title + (k === 0 ? ' · начать' : '') + '</b><span>' + e(PROGRAM[t].focus) + ' · ' + S.slots[t].length + ' упражнений</span></button>';
  });
  if (fin.length) {
    h += '<div class="card"><h2>История</h2>';
    fin.slice(0, 15).forEach((s) => {
      const st = sessStats(s), open = openSess[s.id];
      const dur = s.finishedAt && s.startedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null;
      h += '<div class="item" style="flex-wrap:wrap"><div class="sp" onclick="openSess[\'' + s.id + '\']=!openSess[\'' + s.id + '\'];render()" style="cursor:pointer"><b>' + s.type + ' · ' + fdate(s.date) + '</b> <small class="mute">' + st.sets + ' подх. · ' + fint(st.ton) + ' кг' + (dur && dur < 300 ? ' · ' + dur + ' мин' : '') + '</small></div><span class="mute">' + (open ? '▲' : '▼') + '</span>';
      if (open) {
        h += '<div style="width:100%" class="small-t">';
        s.exs.forEach((b) => { const i = getEx(b.ex), v = validSets(i, b); if (v.length) h += '<div style="margin:5px 0"><b>' + e(i.ru) + '</b><br><span class="mute">' + v.map((x) => e(setStr(i, x))).join(' · ') + '</span></div>'; });
        s.abs.forEach((b) => { const v = validSets({ bw: true }, b); if (v.length) h += '<div style="margin:5px 0"><b>Пресс: ' + e(b.name) + '</b><br><span class="mute">' + v.map((x) => e(setStr({ unit: b.unit }, x))).join(' · ') + '</span></div>'; });
        h += '<div class="row" style="margin-top:8px"><button class="ghost small" onclick="reopenSession(\'' + s.id + '\')">Исправить</button><button class="danger small" onclick="delSession(\'' + s.id + '\')">Удалить</button></div></div>';
      }
      h += '</div>';
    });
    h += '</div>';
  } else h += '<div class="empty">Пока нет тренировок. Выбери A или B и начни.</div>';
  return h;
}
function openSummary(s, prs) {
  const st = sessStats(s);
  const dur = Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000));
  let h = '<h3>Тренировка ' + s.type + ' завершена 💪</h3><div class="grid3"><div class="stat"><div class="v">' + st.sets + '</div><div class="l">подходов</div></div><div class="stat"><div class="v">' + fint(st.ton) + '</div><div class="l">кг тоннаж</div></div><div class="stat"><div class="v">' + (dur < 300 ? dur : '–') + '</div><div class="l">минут</div></div></div>';
  if (prs.length) h += '<div class="note good"><b>🏆 Новые рекорды</b><br>' + prs.map((p) => e(p.name) + ': ' + e(p.st)).join('<br>') + '</div>';
  else h += '<div class="note">Рекордов сегодня нет. Это нормально: главное, что ты стабильно приходишь.</div>';
  h += '<button class="block" style="margin-top:12px" onclick="closeModal()">Готово</button>';
  openModal(h);
}

/* ---------- замеры и InBody ---------- */
const MET = {
  weight: { n: 'Вес', u: 'кг', d: 1, good: -1 }, fatPct: { n: '% жира', u: '%', d: 1, good: -1 }, smm: { n: 'Мышцы', u: 'кг', d: 1, good: 1 },
  fatMass: { n: 'Масса жира', u: 'кг', d: 1, good: -1 }, waist: { n: 'Талия', u: 'см', d: 1, good: -1 }, chest: { n: 'Грудь', u: 'см', d: 1, good: 1 }, hip: { n: 'Бедро', u: 'см', d: 1, good: 0 },
  visceral: { n: 'Висц. жир', u: '', d: 0, good: -1 }, bmr: { n: 'Обмен BMR', u: 'ккал', d: 0, good: 0 }, bmi: { n: 'ИМТ', u: '', d: 1, good: -1 }, whr: { n: 'Талия/бедра', u: '', d: 2, good: -1 }, score: { n: 'Оценка InBody', u: '/100', d: 0, good: 1 },
};
const bodySorted = () => S.body.slice().sort((a, b) => a.d.localeCompare(b.d));
function series(k) { return bodySorted().filter((b) => b[k] != null).map((b) => ({ d: b.d, v: b[k] })); }
function latestOf(k) { const s = series(k); return s.length ? s[s.length - 1] : null; }
function age() {
  const b = new Date(S.profile.birth + 'T12:00:00'), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
/** Безжировая масса из последнего замера, где есть вес и жир */
function leanBase() {
  const arr = bodySorted().filter((b) => b.weight != null && (b.fatMass != null || b.fatPct != null));
  if (!arr.length) return null;
  const b = arr[arr.length - 1];
  const fm = b.fatMass != null ? b.fatMass : b.weight * b.fatPct / 100;
  return { d: b.d, lean: b.weight - fm, fat: fm, w: b.weight, pct: fm / b.weight * 100 };
}
function goalCalc() {
  const lb = leanBase(); if (!lb) return null;
  const goal = S.profile.goalFat;
  const targetW = lb.lean / (1 - goal / 100);
  const cw = latestOf('weight');
  const curW = cw ? cw.v : lb.w;
  const estPct = (curW - lb.lean) / curW * 100;
  const base = (series('fatPct')[0] || { v: lb.pct }).v;
  const measured = latestOf('fatPct');
  const isEst = cw && cw.d > lb.d;
  const cur = isEst ? estPct : (measured ? measured.v : lb.pct);
  const prog = base > goal ? Math.max(0, Math.min(1, (base - cur) / (base - goal))) : (cur <= goal ? 1 : 0);
  return { lb, targetW, curW, cur, isEst, base, goal, prog, toLose: Math.max(0, curW - targetW) };
}
function weightTrend() {
  const ws = series('weight'); if (ws.length < 3) return null;
  const last = ws[ws.length - 1], lt = tms(last.d);
  const win = ws.filter((x) => tms(x.d) >= lt - 14 * 864e5);
  if (win.length < 3) return null;
  const span = (lt - tms(win[0].d)) / 864e5; if (span < 5) return null;
  const n = win.length, xs = win.map((x) => tms(x.d) / 864e5), mx = xs.reduce((a, b) => a + b, 0) / n, my = win.reduce((a, b) => a + b.v, 0) / n;
  let sxy = 0, sxx = 0; win.forEach((x, i) => { sxy += (xs[i] - mx) * (x.v - my); sxx += (xs[i] - mx) * (xs[i] - mx); });
  if (!sxx) return null;
  const kg = sxy / sxx * 7; return { kg, pct: kg / last.v * 100 };
}
function trendNote() {
  const t = weightTrend();
  if (!t) return '<div class="note">Для оценки темпа нужно минимум 3 взвешивания за 5+ дней. Взвешивайся утром натощак.</div>';
  const txt = 'Темп: <b>' + sgn(t.kg, 2) + ' кг/нед</b> (' + sgn(t.pct, 2) + '% веса в неделю).';
  if (t.pct <= -0.8) return '<div class="note bad">' + txt + ' Слишком быстро: растёт риск потерять мышцы. Добавь 100–150 ккал в день.</div>';
  if (t.pct <= -0.1) return '<div class="note good">' + txt + ' Нормальный темп для жиросжигания с сохранением мышц.</div>';
  if (t.pct < 0.1) return '<div class="note">' + txt + ' Вес стоит. Для рекомпозиции это нормально, смотри на талию и рабочие веса. Если 3+ недели без изменений талии, убавь 100–150 ккал.</div>';
  return '<div class="note bad">' + txt + ' Вес растёт. Если цель сжечь жир, убавь 100–150 ккал и проверь талию.</div>';
}
function deltaHtml(k, cur, prev) {
  if (prev == null || cur == null) return '';
  const d = cur - prev, m = MET[k];
  if (Math.abs(d) < Math.pow(10, -m.d) / 2) return '<span class="neu"> ±0</span>';
  const good = m.good === 0 ? null : (d * m.good > 0);
  return '<span class="' + (good == null ? 'neu' : good ? 'up' : 'down') + '"> ' + sgn(d, m.d) + '</span>';
}
function chart(pts, o) {
  o = o || {};
  if (pts.length < 2) return '<div class="empty">Для графика нужно минимум 2 записи</div>';
  const W = 600, H = 230, L = 46, R = 16, T = 14, B = 28;
  const xs = pts.map((p) => tms(p.d)), ys = pts.map((p) => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (o.goal != null) { y0 = Math.min(y0, o.goal); y1 = Math.max(y1, o.goal); }
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const pd = (y1 - y0) * 0.15; y0 -= pd; y1 += pd;
  const X = (x) => L + (x1 === x0 ? 0 : (x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
  let g = '';
  for (let i = 0; i <= 3; i++) { const v = y0 + (y1 - y0) * i / 3, yy = Y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '" stroke="#2a2a31"/><text x="' + (L - 6) + '" y="' + (yy + 4) + '" text-anchor="end">' + fmt(v, o.d == null ? 1 : o.d) + '</text>'; }
  const path = pts.map((p, i) => (i ? 'L' : 'M') + X(tms(p.d)).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  const dots = pts.map((p) => '<circle cx="' + X(tms(p.d)).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="4" fill="#d4566b"/>').join('');
  const last = pts[pts.length - 1];
  const lab = '<text x="' + Math.min(W - R, X(tms(last.d)) + 2) + '" y="' + (Y(last.v) - 9) + '" text-anchor="end" style="fill:#f2f2f4;font-weight:700;font-size:13px">' + fmt(last.v, o.d == null ? 1 : o.d) + '</text>';
  const goal = o.goal != null ? '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(o.goal) + '" y2="' + Y(o.goal) + '" stroke="#c8a45d" stroke-dasharray="6 5" stroke-width="1.5"/><text x="' + (W - R) + '" y="' + (Y(o.goal) - 5) + '" text-anchor="end" style="fill:#c8a45d">цель ' + fmt(o.goal, 1) + '</text>' : '';
  const dl = (iso) => { const [y, m, d] = iso.split('-'); return pad(+d) + '.' + m; };
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%">' + g + goal + '<path d="' + path + '" fill="none" stroke="#d4566b" stroke-width="2.5"/>' + dots + lab + '<text x="' + L + '" y="' + (H - 7) + '">' + dl(pts[0].d) + '</text><text x="' + (W - R) + '" y="' + (H - 7) + '" text-anchor="end">' + dl(last.d) + '</text></svg>';
}
function vProgBody() {
  const g = goalCalc();
  let h = '';
  const w = latestOf('weight'), fp = latestOf('fatPct'), sm = latestOf('smm');
  const sw = series('weight'), sf = series('fatPct'), ss = series('smm');
  const prevOf = (s) => (s.length > 1 ? s[s.length - 2].v : null);
  if (w || fp || sm) {
    h += '<div class="card"><h2>Сейчас</h2><div class="grid3">' +
      '<div class="stat"><div class="v">' + fmt(w && w.v) + '</div><div class="l">вес, кг' + deltaHtml('weight', w && w.v, prevOf(sw)) + '</div></div>' +
      '<div class="stat"><div class="v">' + fmt(fp && fp.v) + '</div><div class="l">жир, %' + deltaHtml('fatPct', fp && fp.v, prevOf(sf)) + '</div></div>' +
      '<div class="stat"><div class="v">' + fmt(sm && sm.v) + '</div><div class="l">мышцы, кг' + deltaHtml('smm', sm && sm.v, prevOf(ss)) + '</div></div></div>';
    if (g) {
      h += '<div style="margin-top:14px"><div class="row"><b>Цель: ' + g.goal + '% жира</b><span class="sp"></span><span class="mute small-t">' + (g.isEst ? 'оценка ' : '') + fmt(g.cur) + '% сейчас</span></div><div class="bar"><i class="' + (g.prog >= 1 ? 'ok' : '') + '" style="width:' + Math.round(g.prog * 100) + '%"></i></div>' +
        '<div class="small-t mute">При сохранении мышц цель достигается примерно при весе <b style="color:#fff">' + fmt(g.targetW) + ' кг</b>' + (g.toLose > 0.05 ? ', осталось сбросить ≈ <b style="color:#fff">' + fmt(g.toLose) + ' кг</b> жира' : ', цель достигнута 🎉') + '. ' +
        (g.isEst ? 'Процент жира между замерами InBody оценён по весу (если безжировая масса не менялась): сделай новый InBody для точных данных.' : '') + '</div></div>';
    }
    h += trendNote() + '</div>';
  }
  h += '<div class="card"><h2>Фото InBody</h2><p class="mute small-t" style="margin:0 0 10px">Сфотографируй лист целиком, ровно и при хорошем свете. Вес, жир, мышцы и остальное распознаются сами, ты проверишь и сохранишь.</p>' +
    '<input type="file" id="ibf" accept="image/*" style="display:none" onchange="onInbody(this.files[0]);this.value=\'\'"><button class="block" style="min-height:56px" onclick="$(\'#ibf\').click()">📷 Загрузить фото InBody</button></div>';
  h += '<div class="card"><h2>Новый замер вручную</h2><label>Дата</label><input type="date" id="md" value="' + today() + '" style="margin-bottom:8px">' +
    '<div class="grid2">' + [['weight', 'Вес, кг'], ['fatPct', '% жира'], ['smm', 'Мышцы, кг'], ['chest', 'Грудь, см'], ['waist', 'Талия, см'], ['hip', 'Бедро, см']].map(([k, n]) => '<div><label>' + n + '</label><input id="m_' + k + '" inputmode="decimal"></div>').join('') + '</div>' +
    '<button class="block" style="margin-top:10px" onclick="saveManual()">Сохранить</button><div class="mute small-t" style="margin-top:6px">Можно заполнить только часть полей. Если на эту дату уже есть замер, значения дополнят его.</div></div>';
  const chips = ['weight', 'fatPct', 'smm', 'waist', 'chest', 'hip', 'fatMass', 'visceral'];
  const avail = chips.filter((k) => series(k).length);
  if (!avail.includes(measSel)) measSel = avail[0] || 'weight';
  h += '<div class="card"><h2>Графики</h2><div class="chips">' + avail.map((k) => '<button class="' + (k === measSel ? 'on' : '') + '" onclick="measSel=\'' + k + '\';render()">' + MET[k].n + '</button>').join('') + '</div>';
  const pts = series(measSel);
  if (pts.length) {
    const f = pts[0], l = pts[pts.length - 1];
    h += '<div class="stat"><span class="v">' + fmt(l.v, MET[measSel].d) + ' ' + MET[measSel].u + '</span> <small class="mute">' + (pts.length > 1 ? sgn(l.v - f.v, MET[measSel].d) + ' с ' + fdate(f.d) : '') + '</small></div>';
  }
  h += chart(pts, { goal: measSel === 'fatPct' ? S.profile.goalFat : (measSel === 'weight' && g ? g.targetW : null), d: MET[measSel].d }) + '</div>';
  const bs = bodySorted().reverse();
  if (bs.length) {
    h += '<div class="card"><h2>История замеров</h2>';
    bs.forEach((b) => {
      const parts = ['weight', 'fatPct', 'smm', 'fatMass', 'bmi', 'visceral', 'bmr', 'whr', 'score', 'chest', 'waist', 'hip'].filter((k) => b[k] != null).map((k) => MET[k].n + ' ' + fmt(b[k], MET[k].d) + (MET[k].u && MET[k].u !== '/100' ? ' ' + MET[k].u : ''));
      h += '<div class="item" style="align-items:flex-start"><div class="sp"><b>' + fdateY(b.d) + '</b> ' + (b.src === 'inbody' ? '<small class="mute">InBody</small>' : '') + '<br><small class="mute">' + e(parts.join(' · ')) + '</small></div>' +
        (b.photo ? '<button class="icon" onclick="showPhoto(\'' + b.photo + '\')">🖼</button>' : '') + '<button class="icon" onclick="delBody(\'' + b.id + '\')">🗑</button></div>';
    });
    h += '</div>';
  }
  return h;
}
function saveManual() {
  const d = $('#md').value; if (!d) return alert('Выбери дату');
  const vals = {}; ['weight', 'fatPct', 'smm', 'chest', 'waist', 'hip'].forEach((k) => { const v = num($('#m_' + k).value); if (v != null) vals[k] = v; });
  if (!Object.keys(vals).length) return alert('Введи хотя бы одно значение');
  if (vals.weight != null && (vals.weight < 30 || vals.weight > 250)) return alert('Проверь вес');
  mergeBody(d, vals, 'manual'); toast('Замер сохранён'); render();
}
function mergeBody(d, vals, src, photo) {
  let b = S.body.find((x) => x.d === d);
  if (!b) { b = { id: uid(), d, src }; S.body.push(b); }
  Object.assign(b, vals); if (src === 'inbody') b.src = 'inbody';
  if (photo) b.photo = photo;
  if (b.weight != null && b.fatPct != null && b.fatMass == null) b.fatMass = rnd(b.weight * b.fatPct / 100);
  save(); return b;
}
async function delBody(id) {
  if (!confirm('Удалить этот замер?')) return;
  const b = S.body.find((x) => x.id === id); if (b && b.photo) await photoDel(b.photo);
  S.body = S.body.filter((x) => x.id !== id); save(); render();
}
async function showPhoto(id) {
  const p = await photoGet(id);
  if (!p) return toast('Фото не найдено');
  openModal('<img class="thumb" style="max-height:none" src="' + p.data + '"><button class="block" style="margin-top:10px" onclick="closeModal()">Закрыть</button>');
}

/* ---------- InBody: фото -> OCR -> проверка ---------- */
const FIELDS = [
  ['weight', 'Вес', 'кг'], ['fatPct', 'Процент жира', '%'], ['smm', 'Скелетная мускулатура', 'кг'], ['fatMass', 'Масса жира', 'кг'],
  ['bmi', 'ИМТ', ''], ['visceral', 'Висцеральный жир', 'уровень'], ['bmr', 'Базальный обмен', 'ккал'], ['whr', 'Индекс талия/бёдра', ''], ['score', 'Оценка InBody', '/100'],
];
function loadScript(src) { return new Promise((res, rej) => { if (document.querySelector('script[data-s="' + src + '"]')) return res(); const s = document.createElement('script'); s.src = src; s.dataset.s = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
function loadImage(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => res({ im, u }); im.onerror = () => rej(new Error('img')); im.src = u; }); }
/** Подготовка кадра: серый + выравнивание освещения (делит на размытый фон). mode 'flat' | 'plain' */
function prepCanvas(im, mode, target, div) {
  const nw = im.naturalWidth, nh = im.naturalHeight, long = Math.max(nw, nh);
  const k = Math.min(1.8, Math.max(0.5, (target || 3600) / long));
  const W = Math.round(nw * k), H = Math.round(nh * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, W, H);
  const id = x.getImageData(0, 0, W, H), d = id.data, n = W * H;
  const gray = new Uint8ClampedArray(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) gray[i] = (d[p] * 299 + d[p + 1] * 587 + d[p + 2] * 114) / 1000;
  let out = gray;
  if (mode === 'flat') {
    // фон = размытое изображение (3 прохода box-blur на уменьшенной копии ≈ гауссиан); делим на него, чтобы убрать тени и блики
    const f = 4, sw = Math.ceil(W / f), sh = Math.ceil(H / f);
    let a = new Float32Array(sw * sh), cnt = new Float32Array(sw * sh);
    for (let y = 0; y < H; y++) { const ro = ((y / f) | 0) * sw; for (let x = 0; x < W; x++) { const k = ro + ((x / f) | 0); a[k] += gray[y * W + x]; cnt[k]++; } }
    for (let i = 0; i < a.length; i++) a[i] /= cnt[i] || 1;
    const r = Math.max(2, Math.round(W / (div || 58) / f));
    let b = new Float32Array(a.length);
    const boxH = (s, d) => { for (let y = 0; y < sh; y++) { const o = y * sw; let sum = 0; for (let x = -r; x <= r; x++) sum += s[o + Math.min(sw - 1, Math.max(0, x))]; for (let x = 0; x < sw; x++) { d[o + x] = sum / (2 * r + 1); sum += s[o + Math.min(sw - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } } };
    const boxV = (s, d) => { for (let x = 0; x < sw; x++) { let sum = 0; for (let y = -r; y <= r; y++) sum += s[Math.min(sh - 1, Math.max(0, y)) * sw + x]; for (let y = 0; y < sh; y++) { d[y * sw + x] = sum / (2 * r + 1); sum += s[Math.min(sh - 1, y + r + 1) * sw + x] - s[Math.max(0, y - r) * sw + x]; } } };
    for (let it = 0; it < 3; it++) { boxH(a, b); boxV(b, a); }
    out = new Uint8ClampedArray(n);
    for (let y = 0; y < H; y++) {
      const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / f - 0.5)), y0 = fy | 0, y1 = Math.min(sh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < W; x++) {
        const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / f - 0.5)), x0 = fx | 0, x1 = Math.min(sw - 1, x0 + 1), tx = fx - x0;
        const bg = (a[y0 * sw + x0] * (1 - tx) + a[y0 * sw + x1] * tx) * (1 - ty) + (a[y1 * sw + x0] * (1 - tx) + a[y1 * sw + x1] * tx) * ty;
        out[y * W + x] = Math.min(255, gray[y * W + x] / (bg + 1) * 200);
      }
    }
  } else {
    let lo = 255, hi = 0; for (let i = 0; i < n; i += 7) { const v = gray[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const sc = 255 / Math.max(40, hi - lo); out = new Uint8ClampedArray(n);
    for (let i = 0; i < n; i++) out[i] = (gray[i] - lo) * sc;
  }
  for (let i = 0, p = 0; i < n; i++, p += 4) { d[p] = d[p + 1] = d[p + 2] = out[i]; d[p + 3] = 255; }
  x.putImageData(id, 0, 0);
  return c;
}
async function thumbOf(im) {
  const k = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82);
}
function setProg(txt, pct) { const t = $('#ocr_t'), p = $('#ocr_p'); if (t) t.textContent = txt; if (p) p.style.width = Math.round(pct) + '%'; }
async function onInbody(file) {
  if (!file) return;
  openModal('<h3>Читаю отчёт InBody…</h3><div class="mute small-t" id="ocr_t">Подготовка фото</div><div class="prog"><i id="ocr_p"></i></div><div class="mute small-t">Первый раз приложение загружает модуль распознавания (около 10 МБ), дальше работает без интернета. Не закрывай экран, это занимает до минуты.</div>');
  let thumb = null, texts = [], err = null;
  try {
    const { im, u } = await loadImage(file);
    thumb = await thumbOf(im);
    setProg('Загружаю модуль распознавания…', 3);
    await loadScript('tesseract.min.js');
    const base = new URL('./', location.href).href;
    const PASSES = [{ mode: 'flat', target: 4100, div: 58 }, { mode: 'flat', target: 3600, div: 42 }];
    let pass = 1, refining = false;
    const worker = await Tesseract.createWorker('rus', 1, {
      workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true,
      logger: (m) => { if (m.status === 'recognizing text' && !refining) setProg('Распознаю, проход ' + pass + ' из ' + PASSES.length + '… ' + Math.round(m.progress * 100) + '%', 10 + ((pass - 1) * 42) + m.progress * 22); else if (m.status && m.progress != null && m.progress < 1 && !refining) setProg('Загружаю данные… ' + Math.round(m.progress * 100) + '%', 4 + m.progress * 6); },
    });
    try {
      for (let i = 0; i < PASSES.length; i++) {
        pass = i + 1;
        setProg('Улучшаю изображение (проход ' + pass + ')…', 8 + i * 42);
        await new Promise((r) => setTimeout(r, 30));
        const ps = PASSES[i];
        const cv = prepCanvas(im, ps.mode, ps.target, ps.div);
        refining = false;
        await worker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' });
        const r = await worker.recognize(cv);
        // второй этап: каждое число на нужных строках перечитываем отдельно, только цифры
        refining = true;
        await worker.setParameters({ tessedit_char_whitelist: '0123456789.', tessedit_pageseg_mode: '8' });
        const KEY = /(Вес|Bec|скелетн|мускулатур|Содержан|жира|Процент|ИМТ|Индекс|базальн|метабол|метбол|висц|висер|Оценка|\/100)/i;
        const isNum = (t) => /^[\(\[]?\d{1,4}[.,]\s?\d{1,3}[\)\]]?[.:;]?$/.test(t) || /^[\(\[]?\d{3,4}[\)\]]?$/.test(t);
        const toRead = []; r.data.lines.forEach((ln) => { if (KEY.test(ln.text)) ln.words.forEach((wd) => { if (isNum(wd.text)) toRead.push(wd); }); });
        let done = 0;
        for (const wd of toRead) {
          const b = wd.bbox, pd = 8, x0 = Math.max(0, b.x0 - pd), y0 = Math.max(0, b.y0 - pd), cw = Math.min(cv.width - x0, b.x1 - b.x0 + 2 * pd), ch = Math.min(cv.height - y0, b.y1 - b.y0 + 2 * pd);
          if (cw < 8 || ch < 8) continue;
          const c2 = document.createElement('canvas'); c2.width = cw; c2.height = ch; c2.getContext('2d').drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
          const rr = await worker.recognize(c2);
          const nt = (rr.data.text || '').trim().replace(/\.+$/, '');
          if (/^\d{1,4}(\.\d{1,2})?$/.test(nt)) wd.text = nt;
          if (++done % 4 === 0) setProg('Уточняю цифры, проход ' + pass + ': ' + done + ' из ' + toRead.length, 10 + i * 42 + 22 + (done / toRead.length) * 18);
        }
        refining = false;
        texts.push(r.data.lines.map((ln) => ln.words.map((wd) => wd.text).join(' ')).join('\n'));
        const res = InBody.parse(texts, { height: S.profile.height });
        const crit = ['weight', 'fatPct', 'smm', 'fatMass'];
        if (crit.every((k) => res.fields[k] && res.fields[k].conf === 'ok')) break;
      }
    } finally { await worker.terminate(); }
    URL.revokeObjectURL(u);
  } catch (x) { err = x; console.error(x); }
  const res = texts.length ? InBody.parse(texts, { height: S.profile.height }) : { date: null, fields: {} };
  showReview(res, thumb, err);
}
let reviewCtx = null;
function showReview(res, thumb, err) {
  reviewCtx = { thumb, date: res.date || today() };
  const F = res.fields;
  const found = Object.keys(F).length;
  let h = '<h3>Проверь данные InBody</h3>';
  if (thumb) h += '<img class="thumb" src="' + thumb + '" onclick="this.style.maxHeight=this.style.maxHeight===\'none\'?\'260px\':\'none\'" alt="Отчёт">';
  h += '<div class="small-t mute" style="margin:6px 0 2px">' + (err ? 'Не удалось распознать автоматически (' + e(err.message || 'ошибка') + '). Впиши цифры по фото. ' : found ? 'Распознано полей: ' + found + '. ' : 'Ничего не распознано, впиши цифры по фото. ') + 'Сверь с фото: ✓ уверенно, ⚠ проверь, ≈ рассчитано.</div>';
  h += '<div class="fld"><div class="nm">Дата замера</div><input type="date" id="r_d" value="' + reviewCtx.date + '" style="grid-column:span 2;text-align:left"></div>';
  FIELDS.forEach(([k, n, u]) => {
    const f = F[k]; const icon = !f ? '–' : f.conf === 'ok' ? '✓' : f.conf === 'calc' ? '≈' : '⚠';
    h += '<div class="fld"><div class="nm">' + n + (u ? '<small>' + u + '</small>' : '') + '</div><input id="r_' + k + '" inputmode="decimal" value="' + (f ? String(f.value).replace('.', ',') : '') + '" placeholder="–"><i class="' + (f && f.conf === 'ok' ? 'up' : f ? '' : 'mute') + '" style="color:' + (f && f.conf !== 'ok' ? 'var(--amber)' : '') + '">' + icon + '</i></div>';
  });
  h += '<div class="row" style="margin-top:12px"><button class="ghost sp" onclick="closeModal()">Отмена</button><button class="sp" onclick="saveReview()">Сохранить</button></div>';
  openModal(h);
}
async function saveReview() {
  const d = $('#r_d').value; if (!d) return alert('Укажи дату');
  const vals = {}; FIELDS.forEach(([k]) => { const v = num($('#r_' + k).value); if (v != null) vals[k] = v; });
  if (vals.weight == null && vals.fatPct == null && vals.smm == null) return alert('Введи хотя бы вес, % жира или мышцы');
  if (vals.weight != null && (vals.weight < 30 || vals.weight > 250)) return alert('Проверь вес');
  if (vals.fatPct != null && (vals.fatPct < 3 || vals.fatPct > 60)) return alert('Проверь % жира');
  const prev = bodySorted().filter((b) => b.d < d).pop();
  let photoId = null;
  if (reviewCtx && reviewCtx.thumb) { photoId = 'p_' + uid(); await photoPut({ id: photoId, d, data: reviewCtx.thumb }); }
  const exist = S.body.find((x) => x.d === d); if (exist && exist.photo && photoId) await photoDel(exist.photo);
  mergeBody(d, vals, 'inbody', photoId);
  closeModal(); tab = 'prog'; render(); window.scrollTo(0, 0);
  if (prev) { const parts = []; ['weight', 'fatPct', 'smm'].forEach((k) => { if (vals[k] != null && prev[k] != null) parts.push(MET[k].n + ' ' + sgn(vals[k] - prev[k], 1)); }); if (parts.length) toast('С прошлого замера: ' + parts.join(', ')); else toast('Замер сохранён'); } else toast('Замер сохранён');
}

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
  h += '<div class="card"><h2>Приёмы пищи</h2><div class="chips" style="margin-top:0">' + [1, 2, 3, 4, 5, 6].map((n) => { const t = fsum(by(n)); return '<button class="' + (n === m ? 'on' : '') + '" onclick="setMeal(' + n + ')" style="min-width:48px"><b>' + n + '</b><br><span class="small-t">' + (by(n).length ? fint(t.kcal) : '–') + '</span></button>'; }).join('') + '</div>' +
    '<div style="margin-top:10px"><b>' + mealTitle(m) + '</b> <span class="mute small-t">' + (m <= 5 ? '(' + (m === 5 ? 'добрать всё, что осталось за день' : 'остаток дня делится на приёмы ' + m + '–5') : 'на всякий случай, остаток после 1–5') + ')</span></div>' +
    '<div class="small-t" style="margin-top:6px">Ориентир на приём: <b>' + fleft(pos(tgt)) + '</b></div>' +
    '<div class="small-t">Набрано в приёме: ' + (by(m).length ? fline(mt) : 'пока ничего') + '</div>' +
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
  let h = '<div class="card"><h2>Из моей базы</h2><input id="fq" placeholder="Поиск продукта" oninput="foodFilter()"><div class="chips" id="fchips">' +
    S.foods.map((y) => '<button data-n="' + e(y.n.toLowerCase()) + '" class="' + (y.id === foodSel ? 'on' : '') + '" onclick="pickFood(\'' + y.id + '\')">' + e(y.n) + '</button>').join('') + '</div>';
  if (x) {
    h += '<div style="margin-top:8px"><b>' + e(x.n) + '</b><div class="small-t mute">на ' + (x.u === 'шт' ? '1 шт' : '100 г') + ': ' + fdK(x) + ' ккал · Б ' + fmt(x.p) + ' · Ж ' + fmt(x.f) + ' · У ' + fmt(x.c) + '</div>' +
      (x.chk ? '<div class="small-t" style="color:var(--amber)">⚠ цифры примерные, сверь с упаковкой и поправь (✎)</div>' : '') +
      '<label>Сколько, ' + fdUnit(x) + '</label><input id="fa" inputmode="decimal" value="' + x.q + '" oninput="fdPrev()">' +
      '<div id="fprev" class="small-t" style="margin:8px 0;color:var(--gold)"></div>' +
      '<div class="row"><button class="sp" onclick="addFromBase()">Добавить</button><button class="ghost" onclick="openFoodEdit(\'' + x.id + '\')">✎</button></div></div>';
  }
  h += '<div class="row" style="margin-top:10px"><button class="line sp" onclick="openScan()">📷 Штрихкод</button><button class="line sp" onclick="openFoodEdit()">＋ Новый продукт</button></div></div>';
  return h;
}
function foodFilter() { const q = $('#fq').value.trim().toLowerCase(); document.querySelectorAll('#fchips button').forEach((b) => { b.style.display = !q || b.dataset.n.includes(q) ? '' : 'none'; }); }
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
    '<label>Цифры указаны</label><select id="fe_u"><option value="g"' + (x.u === 'g' ? ' selected' : '') + '>на 100 г</option><option value="шт"' + (x.u === 'шт' ? ' selected' : '') + '>на 1 штуку</option></select>' +
    '<div class="grid3" style="margin-top:8px"><div><label>Белки, г</label><input id="fe_p" inputmode="decimal" value="' + V(x.p) + '"></div><div><label>Жиры, г</label><input id="fe_f" inputmode="decimal" value="' + V(x.f) + '"></div><div><label>Углеводы, г</label><input id="fe_c" inputmode="decimal" value="' + V(x.c) + '"></div></div>' +
    '<label>Порция по умолчанию (г или шт)</label><input id="fe_q" inputmode="decimal" value="' + x.q + '"><label>Штрихкод (необязательно)</label><input id="fe_bc" inputmode="numeric" value="' + e(x.bc || '') + '">' +
    '<button class="block" style="margin-top:12px" onclick="saveFoodEdit(\'' + (id || '') + '\')">Сохранить</button>' +
    (id ? '<button class="danger block" style="margin-top:8px" onclick="delFoodBase(\'' + id + '\')">Удалить из базы</button>' : '') +
    '<button class="line block" style="margin-top:8px" onclick="closeModal()">Отмена</button>');
}
function saveFoodEdit(id) {
  const n = $('#fe_n').value.trim(); if (!n) return alert('Введи название');
  const o = { n, u: $('#fe_u').value, p: num($('#fe_p').value) || 0, f: num($('#fe_f').value) || 0, c: num($('#fe_c').value) || 0, q: num($('#fe_q').value) || 100, bc: ($('#fe_bc').value || '').replace(/\D/g, '') || undefined };
  if (id) { const x = S.foods.find((y) => y.id === id); Object.assign(x, o); delete x.chk; } else { o.id = uid(); S.foods.push(o); foodSel = o.id; }
  save(); closeModal(); render(); fdPrev();
}
function delFoodBase(id) { if (!confirm('Удалить из базы? Записи в дневнике останутся.')) return; S.foods = S.foods.filter((y) => y.id !== id); if (foodSel === id) foodSel = null; save(); closeModal(); render(); }

/* ---------- календарь тренировок ---------- */
const MONF = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const wdOf = (iso) => new Date(iso + 'T12:00:00').getDay();
/** Карта дней: done (зелёный, выполнено), plan (синий, по расписанию; miss = дата прошла, а тренировки не было) */
function planMap(toIso) {
  const fin = finished().slice().reverse(), sc = S.sched, ev = sc.mode === 'every';
  const out = {}; if (!ev && !sc.days.length) return out;
  const anchor = fin.length ? fin[0].date : today();
  const by = {}; fin.forEach((x) => { (by[x.date] = by[x.date] || []).push(x); });
  let last = null, d = anchor, n = 0, slot = ev ? anchor : null; const t0 = today(), step = Math.max(1, sc.every || 2);
  while (d <= toIso && n++ < 900) {
    if (by[d]) { out[d] = { kind: 'done', type: by[d][by[d].length - 1].type, sess: by[d] }; last = out[d].type; if (ev) slot = addDays(d, step); }
    else if (ev ? d === slot : sc.days.includes(wdOf(d))) {
      const type = last === 'A' ? 'B' : 'A';
      if (ev && d < t0) { slot = t0; d = addDays(d, 1); continue; } /* «через N дней»: невыполненная тренировка переезжает на сегодня, график сдвигается */
      out[d] = { kind: 'plan', type, miss: d < t0 };
      if (d >= t0) { last = type; if (ev) slot = addDays(d, step); } else if (ev) slot = t0;
    }
    d = addDays(d, 1);
  }
  return out;
}
function nextPlanned() {
  const m = planMap(addDays(today(), 21)), t0 = today();
  const d = Object.keys(m).sort().find((x) => x >= t0 && m[x].kind === 'plan');
  return d ? { d, type: m[d].type } : null;
}
function calShift(n) { const [y, m] = (calMonth || today().slice(0, 7)).split('-').map(Number); const dt = new Date(y, m - 1 + n, 1); calMonth = dt.getFullYear() + '-' + pad(dt.getMonth() + 1); render(); }
function calMode(m) { S.sched.mode = m; save(); render(); }
function calEvery(n) { S.sched.every = n; save(); render(); }
function calToggleDay(n) { const a = S.sched.days; const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); else a.push(n); save(); render(); }
function vCal() {
  const cm = calMonth || today().slice(0, 7); const [y, mo] = cm.split('-').map(Number);
  const first = cm + '-01', dim = new Date(y, mo, 0).getDate(), end = cm + '-' + pad(dim);
  const map = planMap(end), t0 = today();
  const lead = (wdOf(first) + 6) % 7;
  let done = 0, plan = 0, miss = 0, ton = 0;
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<div class="cd out"></div>';
  for (let k = 1; k <= dim; k++) {
    const iso = cm + '-' + pad(k), c = map[iso];
    let cls = 'cd', lbl = '';
    if (c) { cls += ' ' + (c.kind === 'done' ? 'done' : (c.miss ? 'plan miss' : 'plan')); lbl = '<small>' + c.type + '</small>'; if (c.kind === 'done') { done++; c.sess.forEach((x) => { ton += sessStats(x).ton; }); } else if (c.miss) { plan++; miss++; } else plan++; }
    if (iso === t0) cls += ' today';
    cells += '<button class="' + cls + '" onclick="openDay(\'' + iso + '\')">' + k + lbl + '</button>';
  }
  const nx = nextPlanned();
  let h = '<div class="row" style="margin:6px 0"><button class="icon" onclick="calShift(-1)">‹</button><div class="sp" style="text-align:center"><b style="font-family:Georgia,serif;font-size:19px">' + MONF[mo - 1] + ' ' + y + '</b></div><button class="icon" onclick="calShift(1)">›</button></div>';
  h += '<div class="card"><div class="cal">' + ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((x) => '<div class="cw">' + x + '</div>').join('') + cells + '</div>' +
    '<div class="small-t mute" style="margin-top:10px"><span class="dot g"></span> выполнено &nbsp; <span class="dot b"></span> по плану, ещё не сходил &nbsp; буква — тренировка A или B</div></div>';
  h += '<div class="card"><h2>' + MONF[mo - 1] + '</h2><div class="grid3"><div class="stat"><div class="v">' + done + '</div><div class="l">выполнено</div></div><div class="stat"><div class="v">' + (plan - miss) + '</div><div class="l">ещё по плану</div></div><div class="stat"><div class="v">' + fmt(ton / 1000, 1) + '</div><div class="l">тонн поднято</div></div></div>' +
    (miss ? '<div class="small-t" style="margin-top:8px;color:var(--amber)">Пропущено по расписанию: ' + miss + '</div>' : '') + '</div>';
  if (nx) h += '<div class="card"><h2>Следующая тренировка</h2><div class="row"><div class="sp"><b>Тренировка ' + nx.type + '</b><br><span class="mute small-t">' + (nx.d === t0 ? 'сегодня' : DOW[wdOf(nx.d)] + ', ' + fdate(nx.d)) + ' · ' + e(PROGRAM[nx.type].focus) + '</span></div>' + (nx.d === t0 ? '<button onclick="startSession(\'' + nx.type + '\');go(\'train\')">Начать</button>' : '') + '</div></div>';
  const ev = S.sched.mode === 'every';
  h += '<div class="card"><h2>Как ты ходишь</h2><div class="chips" style="margin-top:0"><button class="' + (ev ? 'on' : '') + '" onclick="calMode(\'every\')">Через N дней</button><button class="' + (!ev ? 'on' : '') + '" onclick="calMode(\'week\')">По дням недели</button></div>' +
    (ev ? '<div class="small-t mute" style="margin-top:8px">Следующая тренировка через столько дней после последней. Если не сходил в плановый день, тренировка переезжает на следующий день, и весь график сдвигается.</div><div class="chips">' + [1, 2, 3, 4].map((n) => '<button class="' + (S.sched.every === n ? 'on' : '') + '" onclick="calEvery(' + n + ')">' + (n === 1 ? 'каждый день' : n === 2 ? 'через день' : 'каждые ' + n + ' дн.') + '</button>').join('') + '</div>'
      : '<div class="small-t mute" style="margin-top:8px">Отметь дни, в которые ходишь. A и B чередуются сами.</div><div class="chips">' + [1, 2, 3, 4, 5, 6, 0].map((n) => '<button class="' + (S.sched.days.includes(n) ? 'on' : '') + '" onclick="calToggleDay(' + n + ')">' + DOW[n] + '</button>').join('') + '</div>') + '</div>';
  return h;
}
function prevBest(key, sess) {
  const abs = key.startsWith('abs:');
  for (const x of finished()) {
    if (x.id === sess.id) continue;
    if (!(x.date < sess.date || (x.date === sess.date && x.startedAt < sess.startedAt))) continue;
    const list = abs ? x.abs.filter((a) => 'abs:' + a.name.toLowerCase() === key) : x.exs.filter((b) => b.ex === key);
    for (const blk of list) { const v = validSets(abs ? { bw: true } : getEx(blk.ex), blk); if (v.length) return { best: bestOf([{ sets: v }]), date: x.date }; }
  }
  return null;
}
function cmpChip(info, now, prev) {
  if (!prev) return '<span class="mute">новое</span>';
  const m = (x) => x.w > 0 ? e1rm(x) : x.r, a = m(now), b = m(prev.best);
  if (a > b * 1.01) return '<span style="color:var(--green)">▲ было ' + e(setStr(info, prev.best)) + '</span>';
  if (a < b * 0.99) return '<span style="color:var(--amber)">▼ было ' + e(setStr(info, prev.best)) + '</span>';
  return '<span class="mute">= как в прошлый раз</span>';
}
function jumpProg(key) { strSel = key; progSub = 'str'; closeModal(); go('prog'); }
function jumpHist(id) { openSess[id] = true; closeModal(); go('train'); setTimeout(() => { const el = document.querySelector('.item'); if (el) el.scrollIntoView({ block: 'start' }); }, 50); }
function openDay(iso) {
  const c = planMap(iso)[iso], t0 = today();
  let h = '<h3>' + DOW[wdOf(iso)] + ', ' + fdate(iso) + '</h3>';
  if (c && c.kind === 'done') {
    c.sess.forEach((s) => {
      const st = sessStats(s), dur = s.finishedAt && s.startedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null;
      const pv = finished().find((x) => x.id !== s.id && x.type === s.type && (x.date < s.date || (x.date === s.date && x.startedAt < s.startedAt)));
      const pst = pv ? sessStats(pv) : null, dl = pst && pst.ton > 0 ? (st.ton - pst.ton) / pst.ton * 100 : null;
      h += '<div class="card" style="margin:8px 0"><b>Тренировка ' + s.type + '</b> <span class="mute small-t">· ' + st.sets + ' подх. · ' + fint(st.ton) + ' кг' + (dur && dur < 300 ? ' · ' + dur + ' мин' : '') + '</span>' +
        (dl != null ? '<div class="small-t" style="margin-top:4px;color:' + (dl >= 0 ? 'var(--green)' : 'var(--amber)') + '">Тоннаж ' + (dl >= 0 ? '+' : '') + fmt(dl, 0) + '% к прошлой ' + s.type + ' (' + fdate(pv.date) + ')</div>' : '<div class="small-t mute" style="margin-top:4px">Прошлой такой тренировки нет, сравнивать пока не с чем.</div>');
      s.exs.forEach((b) => { const i = getEx(b.ex), v = validSets(i, b); if (!v.length) return; const bs = bestOf([{ sets: v }]);
        h += '<div class="item" style="padding:8px 0"><div class="sp"><b>' + e(i.ru) + '</b><br><span class="mute small-t">' + v.map((x) => e(setStr(i, x))).join(' · ') + '</span><br><span class="small-t">' + cmpChip(i, bs, prevBest(b.ex, s)) + '</span></div><button class="icon" title="График" onclick="jumpProg(\'' + b.ex + '\')">📈</button></div>'; });
      s.abs.forEach((b) => { const v = validSets({ bw: true }, b); if (v.length) h += '<div class="item" style="padding:8px 0"><div class="sp"><b>Пресс: ' + e(b.name) + '</b><br><span class="mute small-t">' + v.map((x) => e(setStr({ unit: b.unit }, x))).join(' · ') + '</span></div></div>'; });
      h += '<button class="ghost block" style="margin-top:8px" onclick="jumpHist(\'' + s.id + '\')">Открыть в истории</button></div>';
    });
  } else if (c && c.kind === 'plan') {
    h += '<p>По расписанию: <b>тренировка ' + c.type + '</b>' + (c.miss ? '. <span style="color:var(--amber)">Не выполнена.</span>' : '.') + '</p><div class="small-t mute">' + e(PROGRAM[c.type].focus) + '</div>';
    if (iso <= t0) h += '<button class="block" style="margin-top:12px" onclick="closeModal();startSession(\'' + c.type + '\');go(\'train\')">Начать ' + c.type + ' сейчас</button>';
  } else h += '<p class="mute">В этот день тренировки не было и по расписанию её нет.</p>';
  openModal(h + '<button class="line block" style="margin-top:10px" onclick="closeModal()">Закрыть</button>');
}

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

/* ---------- ещё ---------- */
function vMore() {
  const p = S.profile, N = S.norms;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let h = '';
  if (!standalone) {
    h += '<div class="card"><h2>Установить на телефон</h2>' + (deferredInstall ? '<button class="block" onclick="doInstall()">Установить приложение</button>' :
      ios ? '<div class="small-t">В Safari: кнопка «Поделиться» ⬆️ → «На экран “Домой”».</div>' : '<div class="small-t">В Chrome: меню ⋮ → «Установить приложение» (или «Добавить на главный экран»). Нужна ссылка по https, см. инструкцию.</div>') + '</div>';
  }
  h += '<div class="card"><h2>Профиль и цель</h2><div class="grid2"><div><label>Рост, см</label><input id="pr_h" inputmode="numeric" value="' + p.height + '"></div><div><label>Цель: % жира</label><input id="pr_g" inputmode="decimal" value="' + p.goalFat + '"></div></div>' +
    '<label style="margin-top:8px">Дата рождения</label><input type="date" id="pr_b" value="' + p.birth + '"><div class="small-t mute" style="margin-top:4px">Сейчас ' + age() + ' лет.</div></div>';
  h += '<div class="card"><h2>Норма питания</h2><div class="grid2"><div><label>Калории</label><input id="n_k" inputmode="numeric" value="' + N.kcal + '"></div><div><label>Белки, г</label><input id="n_p" inputmode="numeric" value="' + N.p + '"></div><div><label>Жиры, г</label><input id="n_f" inputmode="numeric" value="' + N.f + '"></div><div><label>Углеводы, г</label><input id="n_c" inputmode="numeric" value="' + N.c + '"></div></div>' +
    '<label style="margin-top:8px">Отдых между подходами, сек</label><div class="chips">' + [60, 90, 120, 150, 180].map((s) => '<button class="' + (S.settings.rest === s ? 'on' : '') + '" onclick="S.settings.rest=' + s + ';save();render()">' + s + '</button>').join('') + '</div>' +
    '<button class="block" onclick="saveMore()">Сохранить</button></div>';
  h += '<div class="card"><h2>Ссылки на видео</h2><div class="small-t mute" style="margin-bottom:6px">Подставлены ссылки из твоего канала. Если ссылка не та, исправь здесь.</div>' +
    allExIds().map((id) => { const ex = getEx(id); return '<label style="margin-top:8px">' + e(ex.ru) + '</label><input data-l="' + id + '" value="' + e(ex.link) + '" placeholder="https://t.me/..." onchange="S.links[this.dataset.l]=this.value.trim();save()">'; }).join('') + '</div>';
  h += '<div class="card"><h2>Резервная копия</h2><p class="mute small-t" style="margin:0 0 10px">Все данные лежат только в браузере этого телефона. Если очистить данные сайта или сменить телефон, они пропадут. Скачивай копию раз в пару недель' + (S.lastBackup ? ' (последняя: ' + fdateY(S.lastBackup) + ')' : '') + '.</p><div class="row"><button class="sp" onclick="exportData()">Скачать копию</button><button class="ghost sp" onclick="$(\'#imp\').click()">Загрузить копию</button></div><input type="file" id="imp" accept=".json,application/json" style="display:none" onchange="importData(this.files[0]);this.value=\'\'"></div>';
  h += '<div class="card"><button class="danger block" onclick="resetAll()">Стереть все данные</button></div><div class="small-t mute" style="text-align:center">Мой прогресс · DDX · v1</div>';
  return h;
}
function saveMore() {
  const hh = num($('#pr_h').value), g = num($('#pr_g').value), b = $('#pr_b').value, k = num($('#n_k').value), p = num($('#n_p').value), f = num($('#n_f').value), c = num($('#n_c').value);
  if (!hh || !g || !b || !k || !p || f == null || c == null) return alert('Заполни все поля');
  S.profile = { height: hh, goalFat: g, birth: b }; S.norms = { kcal: k, p, f, c }; save(); toast('Сохранено'); render();
}
async function doInstall() { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (x) {} deferredInstall = null; render(); }
async function exportData() {
  const photos = await photoAll();
  S.lastBackup = today(); save();
  const blob = new Blob([JSON.stringify({ app: 'gym', v: 1, data: S, photos })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'progress-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); render();
}
function importData(f) {
  if (!f) return; const rd = new FileReader();
  rd.onload = async () => {
    try {
      const j = JSON.parse(rd.result); if (!j.data) throw 0;
      if (!confirm('Заменить все текущие данные данными из копии?')) return;
      S = Object.assign(defaults(), j.data); S.seeded = true; save(); await photoClear(); for (const p of (j.photos || [])) await photoPut(p);
      S = load(); render(); toast('Данные загружены');
    } catch (x) { alert('Не удалось прочитать файл копии'); }
  }; rd.readAsText(f);
}
async function resetAll() {
  if (!confirm('Стереть ВСЕ данные (тренировки, замеры, питание, фото)? Это нельзя отменить.')) return;
  if (!confirm('Точно стереть? Лучше сначала скачать копию.')) return;
  try { localStorage.removeItem(KEY); } catch (x) {} await photoClear(); S = load(); stopRest(); render();
}

/* ---------- переключатели вкладок внутри экранов ---------- */
function seg(items, cur, fn) { return '<div class="seg">' + items.map(([k, n]) => '<button class="' + (k === cur ? 'on' : '') + '" onclick="' + fn + '(\'' + k + '\')">' + n + '</button>').join('') + '</div>'; }
function setProgSub(k) { progSub = k; render(); if (k === 'photo') loadProgPhotos().then(render); }
function setFoodSub(k) { foodSub = k; render(); }
function vProg() { return seg([['body', 'Тело'], ['str', 'Силовые'], ['photo', 'Фото']], progSub, 'setProgSub') + (progSub === 'str' ? vStrength() : progSub === 'photo' ? vPhotos() : vProgBody()); }
function vFood() { return seg([['day', 'День'], ['stats', 'Динамика']], foodSub, 'setFoodSub') + (foodSub === 'stats' ? vFoodStats() : vFoodDay()); }

/* ---------- силовые: недели и график по упражнению ---------- */
function strKeys() {
  const map = new Map();
  finished().forEach((s) => {
    s.exs.forEach((b) => { if (validSets(getEx(b.ex), b).length && !map.has(b.ex)) map.set(b.ex, getEx(b.ex).ru); });
    s.abs.forEach((b) => { const k = 'abs:' + b.name.toLowerCase(); if (validSets({ bw: true }, b).length && !map.has(k)) map.set(k, 'Пресс: ' + b.name); });
  });
  return [...map.entries()];
}
function weekStart(iso) { const d = new Date(iso + 'T12:00:00'); return addDays(iso, -((d.getDay() + 6) % 7)); }
function weekRows(n) {
  const cur = weekStart(today()), fin = finished(), rows = [];
  for (let k = 0; k <= n; k++) {
    const ws = addDays(cur, -7 * k), we = addDays(ws, 6);
    const ss = fin.filter((s) => s.date >= ws && s.date <= we), st = ss.map(sessStats);
    rows.push({ ws, we, n: ss.length, sets: st.reduce((a, x) => a + x.sets, 0), ton: st.reduce((a, x) => a + x.ton, 0) });
  }
  return rows;
}
function vStrength() {
  const fin = finished();
  const wr = weekRows(4);
  let h = '<div class="card"><h2>По неделям</h2>' + (fin.length ? wr.slice(0, 4).map((r, k) => {
    const pr = wr[k + 1], d = pr && pr.ton > 0 && r.ton > 0 ? (r.ton - pr.ton) / pr.ton * 100 : null;
    return '<div class="item"><div class="sp"><b>' + (k === 0 ? 'Эта неделя' : fdate(r.ws) + ' – ' + fdate(r.we)) + '</b><br><small class="mute">' + r.n + ' трен. · ' + r.sets + ' подх.</small></div><div style="text-align:right"><b>' + fint(r.ton) + ' кг</b>' + (d != null ? '<br><small class="' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '+' : '−') + Math.abs(Math.round(d)) + '% к прошлой</small>' : '') + '</div></div>';
  }).join('') + '<div class="small-t mute" style="margin-top:6px">Тоннаж = вес × повторы по рабочим подходам (разминка не считается).</div>' : '<div class="empty">Сводка появится после первой завершённой тренировки</div>') + '</div>';
  const keys = strKeys();
  if (!keys.length) return h + '<div class="empty">Графики по упражнениям появятся после первой завершённой тренировки.</div>';
  if (!keys.some(([k]) => k === strSel)) strSel = keys[0][0];
  const isAbs = strSel.startsWith('abs:');
  const info = isAbs ? { bw: true, unit: absUnit(strSel.slice(4)) } : getEx(strSel);
  const hist = history(strSel).slice().reverse();
  const noWeight = hist.every((x) => x.sets.every((st) => st.w === 0));
  const metrics = noWeight ? [['r', info.unit === 'sec' ? 'Секунды' : 'Повторы']] : [['w', 'Рабочий вес'], ['m', 'Расчётный максимум'], ['t', 'Тоннаж']];
  if (!metrics.some(([k]) => k === strMetric)) strMetric = metrics[0][0];
  const val = (x) => strMetric === 'r' ? Math.max(...x.sets.map((q) => q.r)) : strMetric === 'm' ? Math.max(...x.sets.map(e1rm)) : strMetric === 't' ? dbm(strSel) * x.sets.reduce((a, q) => a + q.w * q.r, 0) : Math.max(...x.sets.map((q) => q.w));
  const pts = hist.map((x) => ({ d: x.date, v: val(x) }));
  const best = bestOf(hist), first = pts[0], last = pts[pts.length - 1];
  const unitTxt = strMetric === 'r' ? (info.unit === 'sec' ? ' сек' : ' повт.') : ' кг';
  h += '<div class="card"><h2>Прогресс по упражнению</h2><select onchange="strSel=this.value;render()">' + keys.map(([k, n]) => '<option value="' + e(k) + '"' + (k === strSel ? ' selected' : '') + '>' + e(n) + '</option>').join('') + '</select>' +
    '<div class="chips">' + metrics.map(([k, n]) => '<button class="' + (k === strMetric ? 'on' : '') + '" onclick="strMetric=\'' + k + '\';render()">' + n + '</button>').join('') + '</div>' +
    '<div class="grid3"><div class="stat"><div class="v">' + fmt(last.v, strMetric === 'r' ? 0 : 1) + '</div><div class="l">сейчас,' + unitTxt + '</div></div>' +
    '<div class="stat"><div class="v ' + (last.v - first.v >= 0 ? 'up' : 'down') + '">' + (pts.length > 1 ? sgn(last.v - first.v, strMetric === 'r' ? 0 : 1) : '–') + '</div><div class="l">с ' + fdate(first.d) + '</div></div>' +
    '<div class="stat"><div class="v">' + hist.length + '</div><div class="l">тренировок</div></div></div>' +
    chart(pts, { d: strMetric === 'r' ? 0 : 1 }) +
    '<div class="small-t mute">Лучший подход: <b style="color:#fff">' + e(setStr(info, best)) + '</b>.' + (strMetric === 'm' ? ' Расчётный максимум: оценка веса на 1 повтор (формула Эпли). Растёт и тогда, когда вес тот же, а повторов больше.' : '') + '</div></div>';
  h += '<div class="card"><h2>Последние тренировки</h2>' + hist.slice().reverse().slice(0, 8).map((x) => '<div class="item" style="align-items:flex-start"><b>' + fdate(x.date) + '</b><span class="mute small-t" style="text-align:right">' + x.sets.map((q) => e(setStr(info, q))).join('<br>') + '</span></div>').join('') + '</div>';
  return h;
}

/* ---------- фото прогресса ---------- */
async function loadProgPhotos() { const all = await photoAll(); progPhotos = (all || []).filter((p) => p.kind === 'prog').sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)); }
async function addProgPhotos(files) {
  const d = $('#pd').value || today(), pose = $('#pp').value;
  for (const f of files) { try { const { im, u } = await loadImage(f); const data = await thumbOf(im); URL.revokeObjectURL(u); await photoPut({ id: 'pp_' + uid(), kind: 'prog', d, pose, data }); } catch (x) { toast('Не удалось добавить фото'); } }
  await loadProgPhotos(); render(); toast('Фото добавлено');
}
function selProg(id) { if (progSel.includes(id)) progSel = progSel.filter((x) => x !== id); else { progSel.push(id); if (progSel.length > 2) progSel.shift(); } render(); }
async function delProgSel() {
  if (!progSel.length) return toast('Сначала нажми на фото, которое хочешь удалить');
  if (!confirm('Удалить выбранные фото?')) return;
  for (const i of progSel) await photoDel(i);
  progSel = []; await loadProgPhotos(); render();
}
function vPhotos() {
  let h = '<div class="card"><h2>Фото прогресса</h2><p class="mute small-t" style="margin:0 0 10px">Раз в 2 недели: одинаковый свет, расстояние и поза, лучше утром. Нажми на два фото, чтобы сравнить.</p>' +
    '<div class="grid2"><div><label>Дата</label><input type="date" id="pd" value="' + today() + '"></div><div><label>Ракурс</label><select id="pp"><option>Спереди</option><option>Сбоку</option><option>Сзади</option></select></div></div>' +
    '<input type="file" id="pf" accept="image/*" multiple style="display:none" onchange="addProgPhotos([...this.files]);this.value=\'\'"><button class="block" style="margin-top:10px;min-height:54px" onclick="$(\'#pf\').click()">📷 Добавить фото</button></div>';
  if (progSel.length === 2) {
    const a = progPhotos.find((p) => p.id === progSel[0]), b = progPhotos.find((p) => p.id === progSel[1]);
    if (a && b) { const [o, n] = a.d <= b.d ? [a, b] : [b, a]; h += '<div class="card"><h2>Было → стало</h2><div class="cmp"><div><img src="' + o.data + '"><small class="mute">' + fdateY(o.d) + ' · ' + e(o.pose || '') + '</small></div><div><img src="' + n.data + '"><small class="mute">' + fdateY(n.d) + ' · ' + e(n.pose || '') + '</small></div></div></div>'; }
  }
  h += '<div class="card">' + (progPhotos.length ? '<div class="photos">' + progPhotos.map((p) => '<div><img class="' + (progSel.includes(p.id) ? 'sel' : '') + '" src="' + p.data + '" onclick="selProg(\'' + p.id + '\')"><span>' + fdate(p.d) + '</span></div>').join('') + '</div><button class="danger block" style="margin-top:12px" onclick="delProgSel()">Удалить выбранные</button>' : '<div class="empty">Фото пока нет</div>') + '</div>';
  return h;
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

/* ---------- модалка, тост, рендер ---------- */
function openModal(html) { const m = $('#modal'); m.innerHTML = '<div class="box">' + html + '</div>'; m.style.display = 'block'; document.body.style.overflow = 'hidden'; }
function closeModal() { stopScan(); const m = $('#modal'); m.style.display = 'none'; m.innerHTML = ''; document.body.style.overflow = ''; }
let toastT = null;
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none'; }, 3200); }
function go(t) { tab = t; try { sessionStorage.setItem('tab', t); } catch (x) {} render(); window.scrollTo(0, 0); }
function render() {
  const v = { train: vTrain, cal: vCal, prog: vProg, food: vFood, more: vMore }[tab];
  const y = window.scrollY;
  $('#app').innerHTML = v();
  window.scrollTo(0, y);
  $('#nav').innerHTML = TABS.map(([k, i, n]) => '<button class="' + (k === tab ? 'on' : '') + '" onclick="go(\'' + k + '\')"><b>' + i + '</b>' + n + '</button>').join('');
  $('#hdate').textContent = fdate(today());
  const s = active(); if (s && tab === 'train') { s.exs.forEach((_, i) => updTon('x', i)); s.abs.forEach((_, i) => updTon('a', i)); }
}
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferredInstall = ev; if (tab === 'more') render(); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
render();
