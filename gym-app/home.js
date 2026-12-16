'use strict';
/* Главная: приветствие, сегодняшняя тренировка, кольца дня, цель по жиру, тренды, быстрые действия. */
const MONTHS_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const DOW_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
function greetWord() { const h = new Date().getHours(); return h >= 5 && h < 11 ? 'Доброе утро' : h >= 11 && h < 17 ? 'Добрый день' : h >= 17 && h < 23 ? 'Добрый вечер' : 'Доброй ночи'; }
/** Кольцо прогресса: frac 0..1 (больше 1 = перебор, рисуется полным золотым) */
function ring(frac, color, val, unit, label, sub) {
  const r = 30, C = 2 * Math.PI * r, f = Math.max(0, Math.min(1, frac)), over = frac > 1.05;
  return '<div class="ringbox"><svg viewBox="0 0 76 76" width="84" height="84"><circle cx="38" cy="38" r="' + r + '" fill="none" stroke="#2c2024" stroke-width="7"/>' +
    (f > 0 ? '<circle cx="38" cy="38" r="' + r + '" fill="none" stroke="' + (over ? 'var(--amber)' : color) + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + (C * f).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 38 38)"/>' : '') +
    '<text x="38" y="39" text-anchor="middle" style="fill:#f5eeee;font-size:16px;font-weight:700;font-family:Georgia,serif">' + val + '</text><text x="38" y="52" text-anchor="middle" style="fill:#a09094;font-size:9px">' + unit + '</text></svg>' +
    '<div class="rl">' + label + '</div><div class="rs">' + sub + '</div></div>';
}
function spark(vals, color, h) {
  if (vals.length < 2) return '<div class="mute small-t" style="padding:14px 0">пока мало данных</div>';
  const w = 120, H = h || 38, mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn || 1;
  const pts = vals.map((v, i) => [i / (vals.length - 1) * (w - 8) + 4, H - 5 - (v - mn) / rg * (H - 10)]);
  return '<svg viewBox="0 0 ' + w + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="none"><polyline fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" points="' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '"/><circle cx="' + pts[pts.length - 1][0].toFixed(1) + '" cy="' + pts[pts.length - 1][1].toFixed(1) + '" r="3" fill="' + color + '"/></svg>';
}
function sparkBars(vals, color) {
  const mx = Math.max(...vals, 1), w = 120, H = 38, bw = w / vals.length - 4;
  return '<svg viewBox="0 0 ' + w + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="none">' + vals.map((v, i) => { const hh = Math.max(2, v / mx * (H - 4)); return '<rect x="' + (i * (w / vals.length) + 2).toFixed(1) + '" y="' + (H - hh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="3" fill="' + (i === vals.length - 1 ? color : '#4a2c35') + '"/>'; }).join('') + '</svg>';
}
function vHome() {
  const t0 = today(), d = new Date(t0 + 'T12:00:00'), N = S.norms, name = (S.profile && S.profile.name) || 'Николай';
  const todays = finished().filter((s) => s.date === t0 && isMain(s)), np = nextPlanned();
  /* hero */
  let hero;
  if (todays.length) {
    const s = todays[0], st = sessStats(s);
    hero = '<div class="hl">Сегодня</div><div class="ht">Тренировка ' + s.type + ' выполнена ✓</div><div class="hs">' + st.sets + ' подходов · ' + fint(st.ton) + ' кг · хорошая работа, теперь еда и сон</div>' +
      (np ? '<div class="hs" style="margin-top:8px;color:var(--gold)">Следующая: тренировка ' + np.type + ', ' + DOW[wdOf(np.d)] + ' ' + fdate(np.d) + '</div>' : '');
  } else if (np && np.d === t0) {
    hero = '<div class="hl">Сегодня по плану</div><div class="ht">Тренировка ' + np.type + '</div><div class="hs">' + e(progOf(np.type).focus) + ' · ' + S.slots[np.type].length + ' упражнений</div><button class="hbtn" onclick="startSession(\'' + np.type + '\')">Начать тренировку</button>';
  } else if (np) {
    hero = '<div class="hl">Сегодня</div><div class="ht">День восстановления</div><div class="hs">Мышцы растут в отдыхе: еда, сон, шаги.</div><div class="hs" style="margin-top:8px;color:var(--gold)">Следующая: тренировка ' + np.type + ', ' + DOW[wdOf(np.d)] + ' ' + fdate(np.d) + '</div><button class="hbtn ghosty" onclick="startSession(\'' + np.type + '\')">Всё равно начать ' + np.type + '</button>';
  } else hero = '<div class="hl">Сегодня</div><div class="ht">Выбери тренировку</div><div class="hs">A или B ниже. Расписание настраивается в «Календаре».</div>';
  const streak = foodStreak();
  let h = '<div class="homehead"><div class="hg">' + greetWord() + ', ' + e(name) + '</div><div class="hd">' + DOW_FULL[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_G[d.getMonth()] + '</div></div>';
  h += '<div class="hero">' + hero + (streak >= 2 ? '<div class="streak">🔥 ' + streak + ' дн. подряд ведёшь питание</div>' : '') + '</div>';
  /* кольца дня */
  const T = dayTot(t0) || { kcal: 0, p: 0 }, wk = finished().filter((s) => s.date >= addDays(t0, -6) && isMain(s)).length, sc = S.sched, expect = sc.mode === 'every' ? Math.max(1, Math.floor(7 / Math.max(1, sc.every || 2))) : Math.max(1, sc.days.length);
  h += '<div class="card"><div class="rings">' +
    ring(T.kcal / N.kcal, '#d4566b', fint(T.kcal), 'ккал', 'Калории', T.kcal ? (N.kcal - T.kcal >= 0 ? 'ещё ' + fint(N.kcal - T.kcal) : 'выше на ' + fint(T.kcal - N.kcal)) : 'ничего не записано') +
    ring(T.p / N.p, '#c8a45d', fint(T.p), 'г', 'Белок', T.p >= N.p * 0.95 ? 'норма закрыта' : 'ещё ' + fint(Math.max(0, N.p - T.p)) + ' г') +
    ring(wk / expect, '#4cb782', wk + '/' + expect, 'неделя', 'Тренировки', wk >= expect ? 'план недели' : 'ещё ' + (expect - wk)) + '</div></div>';
  /* цель */
  const g = goalCalc();
  if (g) {
    h += '<div class="card goalc"><div class="row"><div class="sp"><div class="hl" style="color:var(--mute)">Цель: мышцы вверх, жир вниз</div><div style="font-family:Georgia,serif;font-size:22px">' + fmt(g.cur) + '% <span class="mute" style="font-size:14px">→ ' + g.goal + '% жира</span></div></div><div style="text-align:right"><div class="small-t mute">жира сбросить</div><b style="font-size:18px">≈ ' + fmt(g.toLose) + ' кг</b></div></div>' +
      '<div class="bar" style="margin-top:12px"><i class="ok" style="width:' + Math.round(g.prog * 100) + '%"></i></div><div class="small-t mute" style="margin-top:2px">' + Math.round(g.prog * 100) + '% пути' + (g.isEst ? ' · жир по расчёту, обнови InBody' : '') + '</div><div class="small-t" style="margin-top:6px;color:var(--gold)">' + forecastLine() + '</div></div>';
  }
  /* тренды */
  const ws = S.body.filter((b) => b.fatPct != null).sort((a, b) => a.d.localeCompare(b.d)).slice(-8).map((b) => b.fatPct), wr = weekRows(5).slice(0, 5).reverse().map((r) => r.ton);
  h += '<div class="grid2"><div class="card mini"><div class="small-t mute">Жир, % (замеры)</div><div class="mv">' + (ws.length ? fmt(ws[ws.length - 1]) + '%' : '–') + '</div>' + spark(ws, '#c8a45d') + '</div>' +
    '<div class="card mini"><div class="small-t mute">Тоннаж по неделям</div><div class="mv">' + (wr[wr.length - 1] ? fmt(wr[wr.length - 1] / 1000, 1) + ' т' : '–') + '</div>' + sparkBars(wr, '#d4566b') + '</div></div>';
  /* быстрые действия */
  h += '<div class="quick"><button onclick="foodSub=\'day\';go(\'food\')"><b>＋</b>Еда</button><button onclick="progSub=\'body\';go(\'prog\')"><b>⚖</b>Замер</button><button onclick="progSub=\'week\';go(\'prog\')"><b>📊</b>Неделя</button><button onclick="go(\'cal\')"><b>📅</b>План</button></div>';
  return h;
}
