'use strict';
/* ====================== Мой прогресс · DDX ====================== */
const KEY = 'gym_v1';
const TABS = [['train', '🏋️', 'Тренировка'], ['prog', '📈', 'Прогресс'], ['cal', '📅', 'Календарь'], ['food', '🍽️', 'Питание'], ['more', '⚙️', 'Ещё']];
let calMonth = '', foodMeal = 1, tab = 'train', openSess = {}, foodDay = '', foodSel = null, foodCat = 'fav', measSel = 'weight', deferredInstall = null;
let progSub = 'week', strSel = '', strMetric = 'w', foodSub = 'day', foodRange = 7, progSel = [], progPhotos = [];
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
    profile: { name: 'Николай', height: 180, birth: '1983-12-15', goalFat: 15 },
    norms: { kcal: 2300, p: 160, f: 65, c: 270 },
    settings: { rest: 90 },
    links: {}, notes: {}, eq: {}, sched: { mode: 'every', every: 2, days: [1, 3, 5] }, slots: Object.assign({ A: PROGRAM.A.list.slice(), B: PROGRAM.B.list.slice() }, Object.fromEntries(Object.keys(EXTRA).map((k) => [k, EXTRA[k].list.slice()]))), absPlan: [],
    custom: { exs: [] }, absLib: [],
    sessions: [], activeId: null, body: [], food: [],
  };
}
function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)); } catch (x) {}
  const def = defaults();
  if (!d) d = def;
  const EQ_DEF = { hack: 'mach', ldbp: 'db', fly: 'db', face: 'cable', calf: 'mach', sldl: 'bb', slc: 'mach', pullup: 'bw', row: 'bb', prayer: 'cable', dblr: 'db', incurl: 'db', skull: 'bb', dips: 'bw', janicki: 'db', defpu: 'bw', llc: 'mach', superman: 'cable', ghr: 'bw', sq: 'bb', lpress: 'mach', bss: 'db', lext: 'mach', hthrust: 'bb', bench: 'bb', cpress: 'mach', cross: 'cable', dbohp: 'db', ohp: 'bb', rdfly: 'db', latpd: 'cable', crow: 'cable', dbrow: 'db', pullov: 'cable', pushdn: 'cable', cgbp: 'bb', hcurl: 'db', bbcurl: 'bb' };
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
  if (!d.foodsV2) { FOODS_V2.forEach((s) => { if (!d.foods.some((x) => x.n.toLowerCase() === s.n.toLowerCase())) d.foods.push(Object.assign({ id: uid() }, s)); }); d.foodsV2 = true; }
  d.foods.forEach((x) => { if (!x.cat) x.cat = guessCat(x.n); if (x.u === 'шт' && !x.wpc && /яйц/i.test(x.n)) x.wpc = 55; });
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
