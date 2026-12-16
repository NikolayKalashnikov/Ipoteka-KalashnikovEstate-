'use strict';
/* Тренировки: программа, дневник подходов, таймер отдыха, экран тренировки. */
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
const finMain = () => finished().filter(isMain);
const nextType = () => { const l = finMain()[0]; return l ? (l.type === 'A' ? 'B' : 'A') : 'A'; };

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
  const l = finMain()[0];
  let abs = [];
  if (type === 'AB') abs = (S.absPlan || []).map((a) => ({ name: a.name, unit: a.unit, sets: [newSet(), newSet(), newSet()] }));
  else if (isMain({ type })) abs = ((l && l.abs) || []).map((a) => ({ name: a.name, unit: a.unit, sets: Array.from({ length: Math.max(1, a.sets.length) }, newSet) }));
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
    '<label style="margin-top:10px">Своё упражнение</label><div class="row"><input id="abs_n" placeholder="Название" style="flex:1"><select id="abs_u" style="width:auto"><option value="reps">повторы</option><option value="sec">секунды</option></select><button onclick="doAbs()">Добавить</button></div><p class="mute small-t">Если в названии есть «планка» или «удержание», подходы считаются в секундах.</p>' +
    '<button class="line block" onclick="closeModal()">Закрыть</button>');
}
function doAbs(name) {
  name = (name || ($('#abs_n') && $('#abs_n').value) || '').trim(); if (!name) return;
  const s = active();
  if (s.abs.some((a) => a.name.toLowerCase() === name.toLowerCase())) { closeModal(); return; }
  const uSel = $('#abs_u') && $('#abs_u').value;
  s.abs.push({ name, unit: ($('#abs_n') && $('#abs_n').value.trim() === name && uSel) ? uSel : absUnit(name), sets: [newSet(), newSet(), newSet()] });
  if (!ABS_PRESETS.includes(name) && !S.absLib.includes(name)) S.absLib.push(name);
  syncAbsPlan(s); save(); closeModal(); render();
}
function syncAbsPlan(s) { if (s.type === 'AB') S.absPlan = s.abs.map((a) => ({ name: a.name, unit: a.unit })); }
function removeAbs(i) { const s = active(); if (!confirm('Убрать «' + s.abs[i].name + '»' + (s.type === 'AB' ? ' из тренировки на пресс насовсем' : '') + '?')) return; s.abs.splice(i, 1); syncAbsPlan(s); save(); render(); }
function toggleAbsUnit(i) { const s = active(), b = s.abs[i]; b.unit = b.unit === 'sec' ? 'reps' : 'sec'; syncAbsPlan(s); save(); render(); }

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
function unlockAudio() {
  try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (x) {}
}
function beep(long, loud) {
  try {
    unlockAudio();
    const o = actx.createOscillator(), g = actx.createGain();
    o.frequency.value = long ? 880 : 600; g.gain.value = loud ? 0.3 : 0.08; o.connect(g); g.connect(actx.destination);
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
  const timerHtml = grp === 'a' && info.unit === 'sec'
    ? '<div class="row" style="margin-top:8px;align-items:center"><span class="small-t mute">⏱ Таймер:</span><input id="ts_' + i + '" inputmode="text" placeholder="20 или 1:30" value="' + e(blk.tsec || '') + '" style="width:92px" onfocus="this.select()" oninput="setTsec(' + i + ',this.value)"><button class="small" onclick="absTimerStart(' + i + ')">▶ Старт</button></div><div class="small-t mute" style="margin-top:4px">Секунды (20), минуты:секунды (1:30) или минуты (2м). Последние 5 сек — пип каждую секунду, в конце длинный сигнал.</div>' : '';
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
    (grp === 'a' ? '<button class="ghost small" onclick="toggleAbsUnit(' + i + ')">⇄ ' + (info.unit === 'sec' ? 'считать в повторах' : 'считать в секундах') + '</button>' : '') + '<span class="ton" id="ton_' + grp + i + '"></span></div>' + timerHtml + '</div>';
}
function vTrain() {
  const s = active();
  if (!s) return vTrainHome();
  const t = new Date(s.startedAt);
  let h = '<div class="sbar"><h3>' + progOf(s.type).title + ' <span class="mute small-t">· ' + fdate(s.date) + ', с ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + '</span></h3><button class="small" onclick="finishSession()">Завершить</button></div>';
  h += '<div class="small-t mute" style="margin:6px 2px">' + e(progOf(s.type).focus) + '. ' + (s.type === 'AB' ? 'Упражнения можно добавлять и убирать, список сохраняется. Для секунд есть таймер с пипами.' : '✓ без ввода подставляет значения «прошлого раза» и запускает таймер отдыха.') + '</div>';
  s.exs.forEach((_, i) => { h += exCard(s, 'x', i); });
  if (s.type !== 'AB') h += '<h2 style="margin:18px 4px 0;font-size:13px;color:var(--mute);text-transform:uppercase;letter-spacing:.06em">Пресс</h2>' + (s.abs.length ? '' : '<div class="card"><div class="empty" style="padding:4px 0">Добавь упражнения на пресс кнопкой ниже</div></div>');
  s.abs.forEach((_, i) => { h += exCard(s, 'a', i); });
  h += '<div class="row" style="margin:6px 0"><button class="ghost sp" onclick="openAbsAdd()">+ Пресс</button>' + (s.type === 'AB' ? '' : '<button class="ghost sp" onclick="openAdd()">+ Упражнение</button>') + '</div>';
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
  const nx = nextType(), ot = nx === 'A' ? 'B' : 'A';
  const fin = finished();
  let h = vHome() + '<div class="small-t mute" style="margin:10px 4px 6px">Или начни любую тренировку вручную:</div>';
  [nx, ot].forEach((t, k) => {
    h += '<button class="pick ' + (k === 0 ? 'next' : 'other') + '" onclick="startSession(\'' + t + '\')"><b>' + progOf(t).title + (k === 0 ? ' · начать' : '') + '</b><span>' + e(progOf(t).focus) + ' · ' + S.slots[t].length + ' упражнений</span></button>';
  });
  h += '<div class="small-t mute" style="margin:12px 4px 6px">Отдельные тренировки (не сбивают чередование A/B). Список упражнений в каждой можно менять:</div><div class="xgrid">' +
    XTYPES.map((t) => '<button class="xbtn" onclick="startSession(\'' + t + '\')"><b>' + EXTRA[t].title + '</b><span>' + (t === 'AB' ? ((S.absPlan || []).length || 0) : S.slots[t].length) + ' упр.</span></button>').join('') + '</div>';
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

/* ---------- таймер для упражнений на время (пресс) ---------- */
const parseDur = (v) => {
  v = String(v || '').trim().toLowerCase().replace(',', '.'); if (!v) return 0;
  if (v.includes(':')) { const [m, s] = v.split(':'); return (parseInt(m, 10) || 0) * 60 + (parseInt(s, 10) || 0); }
  if (/(м|m)$/.test(v)) return Math.round(parseFloat(v) * 60) || 0;
  return Math.round(parseFloat(v)) || 0;
};
let tm = null, wake = null;
function setTsec(i, v) { const s = active(); if (s && s.abs[i]) { s.abs[i].tsec = v; save(); } }
async function wakeOn() { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (x) { wake = null; } }
function wakeOff() { try { if (wake) wake.release(); } catch (x) {} wake = null; }
document.addEventListener('visibilitychange', () => { if (tm && document.visibilityState === 'visible') wakeOn(); });
function absTimerStart(i) {
  const s = active(); if (!s || tm) return;
  const blk = s.abs[i];
  let dur = parseDur(blk.tsec);
  if (!dur) { const last = blk.sets.filter((x) => x.r > 0).pop(); dur = last ? last.r : 0; }
  if (dur < 3) { toast('Впиши время, например 20 или 1:30'); const el = $('#ts_' + i); if (el) el.focus(); return; }
  let j = blk.sets.findIndex((x) => !x.done && !x.wu);
  if (j < 0) { blk.sets.push(newSet()); j = blk.sets.length - 1; }
  unlockAudio(); wakeOn();
  tm = { i, j, dur, prep: Date.now() + 5000, end: 0, last: null, int: setInterval(tickAbs, 100), name: blk.name };
  tickAbs();
}
function tickAbs() {
  if (!tm) return;
  let el = $('#abt');
  if (!el) { el = document.createElement('div'); el.id = 'abt'; document.body.appendChild(el); }
  const now = Date.now();
  if (now < tm.prep) {
    const l = Math.ceil((tm.prep - now) / 1000);
    el.innerHTML = '<div class="abin"><div class="abn">' + e(tm.name) + '</div><div class="abh">Приготовься</div><div class="abt">' + l + '</div><button class="line block" onclick="absTimerStop()">Отмена</button></div>';
    return;
  }
  if (!tm.end) tm.end = now + tm.dur * 1000;
  const left = Math.ceil((tm.end - now) / 1000);
  if (left !== tm.last) {
    tm.last = left;
    if (left >= 1 && left <= 5) beep(false, true);
    if (left <= 0) beep(true, true);
  }
  if (left <= 0) {
    const s = active(), blk = s && s.abs[tm.i];
    if (blk && blk.sets[tm.j]) { const st = blk.sets[tm.j]; st.r = tm.dur; st.w = 0; st.done = true; save(); }
    const dd = tm.dur; absTimerStop(); toast('Подход записан: ' + dd + ' сек'); render(); return;
  }
  const mm = Math.floor(left / 60), ss = left % 60;
  el.innerHTML = '<div class="abin ' + (left <= 5 ? 'hot' : '') + '"><div class="abn">' + e(tm.name) + '</div><div class="abh">Подход ' + (tm.j + 1) + ' · ' + tm.dur + ' сек</div><div class="abt">' + (mm ? mm + ':' + pad(ss) : ss) + '</div><button class="line block" onclick="absTimerStop()">Стоп</button></div>';
}
function absTimerStop() {
  if (tm) clearInterval(tm.int);
  tm = null; wakeOff();
  const el = $('#abt'); if (el) el.remove();
}
