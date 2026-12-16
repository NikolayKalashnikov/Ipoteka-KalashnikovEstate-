'use strict';
/* Календарь тренировок: расписание «через N дней» / по дням недели, разбор дня. */
/* ---------- календарь тренировок ---------- */
const MONF = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const wdOf = (iso) => new Date(iso + 'T12:00:00').getDay();
/** Карта дней: done (зелёный, выполнено), plan (синий, по расписанию; miss = дата прошла, а тренировки не было) */
function planMap(toIso) {
  const fin = finMain().slice().reverse(), sc = S.sched, ev = sc.mode === 'every';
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
    const xs = finished().filter((x) => x.date === iso && !isMain(x));
    if (xs.length) { if (!c) { cls += ' xonly'; lbl = '<small>' + xs.map((x) => progOf(x.type).title.slice(0, 3)).join('+') + '</small>'; } else lbl += '<i class="xd"></i>'; xs.forEach((x) => { ton += sessStats(x).ton; }); }
    if (iso === t0) cls += ' today';
    cells += '<button class="' + cls + '" onclick="openDay(\'' + iso + '\')">' + k + lbl + '</button>';
  }
  const nx = nextPlanned();
  let h = '<div class="row" style="margin:6px 0"><button class="icon" onclick="calShift(-1)">‹</button><div class="sp" style="text-align:center"><b style="font-family:Georgia,serif;font-size:19px">' + MONF[mo - 1] + ' ' + y + '</b></div><button class="icon" onclick="calShift(1)">›</button></div>';
  h += '<div class="card"><div class="cal">' + ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((x) => '<div class="cw">' + x + '</div>').join('') + cells + '</div>' +
    '<div class="small-t mute" style="margin-top:10px"><span class="dot g"></span> выполнено &nbsp; <span class="dot b"></span> по плану, ещё не сходил &nbsp; буква — тренировка A или B; золотая рамка — отдельная тренировка (ноги, пресс…)</div></div>';
  h += '<div class="card"><h2>' + MONF[mo - 1] + '</h2><div class="grid3"><div class="stat"><div class="v">' + done + '</div><div class="l">выполнено</div></div><div class="stat"><div class="v">' + (plan - miss) + '</div><div class="l">ещё по плану</div></div><div class="stat"><div class="v">' + fmt(ton / 1000, 1) + '</div><div class="l">тонн поднято</div></div></div>' +
    (miss ? '<div class="small-t" style="margin-top:8px;color:var(--amber)">Пропущено по расписанию: ' + miss + '</div>' : '') + '</div>';
  if (nx) h += '<div class="card"><h2>Следующая тренировка</h2><div class="row"><div class="sp"><b>Тренировка ' + nx.type + '</b><br><span class="mute small-t">' + (nx.d === t0 ? 'сегодня' : DOW[wdOf(nx.d)] + ', ' + fdate(nx.d)) + ' · ' + e(progOf(nx.type).focus) + '</span></div>' + (nx.d === t0 ? '<button onclick="startSession(\'' + nx.type + '\');go(\'train\')">Начать</button>' : '') + '</div></div>';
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
  const xs = finished().filter((x) => x.date === iso && !isMain(x));
  if ((c && c.kind === 'done') || xs.length) {
    ((c && c.kind === 'done' ? c.sess : []).concat(xs)).forEach((s) => {
      const st = sessStats(s), dur = s.finishedAt && s.startedAt ? Math.max(1, Math.round((s.finishedAt - s.startedAt) / 60000)) : null;
      const pv = finished().find((x) => x.id !== s.id && x.type === s.type && (x.date < s.date || (x.date === s.date && x.startedAt < s.startedAt)));
      const pst = pv ? sessStats(pv) : null, dl = pst && pst.ton > 0 ? (st.ton - pst.ton) / pst.ton * 100 : null;
      h += '<div class="card" style="margin:8px 0"><b>' + (isMain(s) ? 'Тренировка ' + s.type : progOf(s.type).title) + '</b> <span class="mute small-t">· ' + st.sets + ' подх. · ' + fint(st.ton) + ' кг' + (dur && dur < 300 ? ' · ' + dur + ' мин' : '') + '</span>' +
        (dl != null ? '<div class="small-t" style="margin-top:4px;color:' + (dl >= 0 ? 'var(--green)' : 'var(--amber)') + '">Тоннаж ' + (dl >= 0 ? '+' : '') + fmt(dl, 0) + '% к прошлой ' + s.type + ' (' + fdate(pv.date) + ')</div>' : '<div class="small-t mute" style="margin-top:4px">Прошлой такой тренировки нет, сравнивать пока не с чем.</div>');
      s.exs.forEach((b) => { const i = getEx(b.ex), v = validSets(i, b); if (!v.length) return; const bs = bestOf([{ sets: v }]);
        h += '<div class="item" style="padding:8px 0"><div class="sp"><b>' + e(i.ru) + '</b><br><span class="mute small-t">' + v.map((x) => e(setStr(i, x))).join(' · ') + '</span><br><span class="small-t">' + cmpChip(i, bs, prevBest(b.ex, s)) + '</span></div><button class="icon" title="График" onclick="jumpProg(\'' + b.ex + '\')">📈</button></div>'; });
      s.abs.forEach((b) => { const v = validSets({ bw: true }, b); if (v.length) h += '<div class="item" style="padding:8px 0"><div class="sp"><b>Пресс: ' + e(b.name) + '</b><br><span class="mute small-t">' + v.map((x) => e(setStr({ unit: b.unit }, x))).join(' · ') + '</span></div></div>'; });
      h += '<button class="ghost block" style="margin-top:8px" onclick="jumpHist(\'' + s.id + '\')">Открыть в истории</button></div>';
    });
  }
  if (c && c.kind === 'plan') {
    h += '<p>По расписанию: <b>тренировка ' + c.type + '</b>' + (c.miss ? '. <span style="color:var(--amber)">Не выполнена.</span>' : '.') + '</p><div class="small-t mute">' + e(progOf(c.type).focus) + '</div>';
    if (iso <= t0) h += '<button class="block" style="margin-top:12px" onclick="closeModal();startSession(\'' + c.type + '\');go(\'train\')">Начать ' + c.type + ' сейчас</button>';
  }
  if (!(c && (c.kind === 'done' || c.kind === 'plan')) && !xs.length) h += '<p class="mute">В этот день тренировки не было и по расписанию её нет.</p>';
  openModal(h + '<button class="line block" style="margin-top:10px" onclick="closeModal()">Закрыть</button>');
}
