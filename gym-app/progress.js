'use strict';
/* Прогресс: силовые по неделям и упражнениям, фото прогресса. */
/* ---------- переключатели вкладок внутри экранов ---------- */
function seg(items, cur, fn) { return '<div class="seg">' + items.map(([k, n]) => '<button class="' + (k === cur ? 'on' : '') + '" onclick="' + fn + '(\'' + k + '\')">' + n + '</button>').join('') + '</div>'; }
function setProgSub(k) { progSub = k; render(); if (k === 'photo') loadProgPhotos().then(render); }
function setFoodSub(k) { foodSub = k; render(); }
function vProg() { return seg([['week', 'Неделя'], ['body', 'Тело'], ['str', 'Силовые'], ['photo', 'Фото']], progSub, 'setProgSub') + (progSub === 'week' ? vWeek() : progSub === 'str' ? vStrength() : progSub === 'photo' ? vPhotos() : vProgBody()); }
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
