'use strict';
/* Прогноз цели: когда вес дойдёт до ориентира для целевого % жира, по реальному темпу снижения. */
const monthYearG = (iso) => MONTHS_G[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4);
const monthYear = (iso) => MONF[+iso.slice(5, 7) - 1].toLowerCase() + ' ' + iso.slice(0, 4);
function trendWin(days) {
  const ws = series('weight'); if (ws.length < 3) return null;
  const last = ws[ws.length - 1], lt = tms(last.d), win = ws.filter((x) => tms(x.d) >= lt - days * 864e5);
  if (win.length < 3) return null;
  const span = (lt - tms(win[0].d)) / 864e5; if (span < 7) return null;
  const n = win.length, xs = win.map((x) => tms(x.d) / 864e5), mx = xs.reduce((a, b) => a + b, 0) / n, my = win.reduce((a, b) => a + b.v, 0) / n;
  let sxy = 0, sxx = 0; win.forEach((x, i) => { sxy += (xs[i] - mx) * (x.v - my); sxx += (xs[i] - mx) * (xs[i] - mx); });
  if (!sxx) return null;
  const kg = sxy / sxx * 7; return { kg, pct: kg / last.v * 100, n, span: Math.round(span) };
}
function goalForecast() {
  const g = goalCalc(); if (!g) return null;
  const t0 = today(), out = { g };
  if (g.toLose <= 0.05) { out.status = 'done'; return out; }
  const t = trendWin(28); out.t = t;
  if (!t) out.status = 'nodata';
  else if (t.kg > -0.05) out.status = 'flat';
  else {
    const weeks = g.toLose / -t.kg; out.weeks = weeks;
    out.date = addDays(t0, Math.round(weeks * 7)); out.lo = addDays(t0, Math.round(weeks * 7 * 0.8)); out.hi = addDays(t0, Math.round(weeks * 7 * 1.3));
    out.status = weeks > 104 ? 'far' : 'ok';
  }
  out.scen = [0.3, 0.5, 0.7].map((r) => ({ r, date: addDays(t0, Math.round(g.toLose / r * 7)), deficit: Math.round(r * 7700 / 7) }));
  const bmr = latestOf('bmr');
  if (bmr) { out.tdee = bmr.v * 1.55; out.defNorm = out.tdee - S.norms.kcal; out.rateNorm = out.defNorm * 7 / 7700; }
  return out;
}
function forecastLine() {
  const f = goalForecast(); if (!f) return '';
  if (f.status === 'ok') return 'Прогноз: ≈ ' + monthYear(f.date);
  if (f.status === 'done') return 'Цель по жиру достигнута';
  if (f.status === 'nodata') return 'Для прогноза нужны 3 взвешивания за 7+ дней';
  if (f.status === 'flat') return 'Вес не снижается, прогноза нет';
  return 'Темп слишком низкий для прогноза';
}
function vForecast() {
  const f = goalForecast(); if (!f) return '';
  const g = f.g, t = f.t;
  let h = '<div class="card"><h2>Прогноз цели</h2>';
  if (f.status === 'done') return h + '<div class="note good">Ориентир по весу достигнут: ' + fmt(g.curW) + ' кг при цели ' + fmt(g.targetW) + ' кг. Теперь задача удержать результат и растить мышцы.</div></div>';
  if (f.status === 'ok') {
    h += '<div style="font-family:Georgia,serif;font-size:30px;line-height:1.1">≈ ' + monthYear(f.date) + '</div>' +
      '<div class="small-t mute" style="margin:4px 0 10px">реалистичный коридор: от ' + monthYearG(f.lo) + ' до ' + monthYearG(f.hi) + '</div>' +
      '<div class="small-t">Темп сейчас: <b>' + sgn(t.kg, 2) + ' кг/нед</b> (по ' + t.n + ' взвешиваниям за ' + t.span + ' дн.). До ориентира ' + fmt(g.targetW) + ' кг осталось ' + fmt(g.toLose) + ' кг, это около ' + Math.round(f.weeks) + ' нед.</div>';
    const p = t.pct;
    h += p <= -0.8 ? '<div class="note bad">Темп выше 0,8% веса в неделю: растёт риск потерять мышцы. Лучше замедлиться, добавь 100–150 ккал.</div>' : p <= -0.2 ? '<div class="note good">Темп хороший: жир уходит, мышцы в безопасности.</div>' : '<div class="note">Темп медленный. Если хочешь быстрее, убавь 100–150 ккал в день и держи белок на норме.</div>';
  } else if (f.status === 'nodata') h += '<div class="note">Чтобы появился прогноз, нужны 3 взвешивания минимум за 7 дней. Взвешивайся утром натощак 2–3 раза в неделю и вноси замер (вкладка «Тело»).</div>';
  else if (f.status === 'flat') h += '<div class="note">За последние недели вес не снижается (' + sgn(t.kg, 2) + ' кг/нед), прогноз по весу невозможен. При рекомпозиции так бывает: жир уходит, мышцы растут. Тогда смотри на % жира по InBody раз в 2–4 недели и на талию.</div>';
  else h += '<div class="note">Темп ' + sgn(t.kg, 2) + ' кг/нед слишком низкий: до цели больше двух лет. Нужен чуть больший дефицит или больше движения.</div>';
  h += '<div style="margin-top:12px"><b class="small-t">Если держать темп…</b>' + f.scen.map((s) => '<div class="item" style="padding:7px 0"><div class="sp">' + fmt(s.r, 1) + ' кг в неделю<br><span class="small-t mute">нужен дефицит около ' + s.deficit + ' ккал в день</span></div><b>' + monthYear(s.date) + '</b></div>').join('') + '</div>';
  if (f.tdee) h += '<div class="small-t mute" style="margin-top:8px">Твоя норма ' + S.norms.kcal + ' ккал при расчётном расходе ≈ ' + fint(f.tdee) + ' (обмен по InBody × 1,55) даёт дефицит ≈ ' + fint(Math.max(0, f.defNorm)) + ' ккал/день, это около ' + fmt(Math.max(0, f.rateNorm), 1) + ' кг в неделю. Оценка приблизительная.</div>';
  h += '<div class="small-t mute" style="margin-top:8px">Прогноз строится по тренду веса. Если мышцы растут, вес снижается медленнее, а % жира падает быстрее: для точной картины делай InBody раз в 2–4 недели.</div></div>';
  return h;
}
