'use strict';
/* Прогноз цели для рекомпозиции: смотрим на % жира и мышцы по замерам, а не на вес (вес может стоять или расти). */
const monthYearG = (iso) => MONTHS_G[+iso.slice(5, 7) - 1] + ' ' + iso.slice(0, 4);
const monthYear = (iso) => MONF[+iso.slice(5, 7) - 1].toLowerCase() + ' ' + iso.slice(0, 4);
/** Наклон ряда замеров в единицах в неделю: точки за последние days дней, минимум 2 точки с разбросом от minSpan дней */
function slopeOf(k, days, minSpan) {
  const s = series(k); if (s.length < 2) return null;
  const lt = tms(s[s.length - 1].d), win = s.filter((x) => tms(x.d) >= lt - days * 864e5);
  if (win.length < 2) return null;
  const span = (lt - tms(win[0].d)) / 864e5; if (span < minSpan) return null;
  const n = win.length, xs = win.map((x) => tms(x.d) / 864e5), mx = xs.reduce((a, b) => a + b, 0) / n, my = win.reduce((a, b) => a + b.v, 0) / n;
  let sxy = 0, sxx = 0; win.forEach((x, i) => { sxy += (xs[i] - mx) * (x.v - my); sxx += (xs[i] - mx) * (xs[i] - mx); });
  if (!sxx) return null;
  return { perWeek: sxy / sxx * 7, n, span: Math.round(span), first: win[0], last: win[n - 1] };
}
function goalForecast() {
  const g = goalCalc(); if (!g) return null;
  const t0 = today(), out = { g };
  const fp = latestOf('fatPct'); out.curFat = fp ? fp.v : g.cur;
  out.fat = slopeOf('fatPct', 90, 14); out.smm = slopeOf('smm', 90, 14); out.wt = slopeOf('weight', 90, 14);
  const left = out.curFat - g.goal; out.left = left;
  if (left <= 0.2) { out.status = 'done'; return out; }
  if (!out.fat) out.status = 'nodata';
  else if (out.fat.perWeek > -0.03) out.status = 'flat';
  else {
    const weeks = left / -out.fat.perWeek; out.weeks = weeks;
    out.date = addDays(t0, Math.round(weeks * 7)); out.lo = addDays(t0, Math.round(weeks * 7 * 0.8)); out.hi = addDays(t0, Math.round(weeks * 7 * 1.3));
    out.status = weeks > 104 ? 'far' : 'ok';
  }
  out.scen = [0.2, 0.35, 0.5].map((r) => ({ r, date: addDays(t0, Math.round(left / r * 7)) }));
  return out;
}
/** Вердикт по составу тела между первым и последним замером окна: жир и мышцы */
function compVerdict(f) {
  const fd = f.fat ? f.fat.last.v - f.fat.first.v : null, sd = f.smm ? f.smm.last.v - f.smm.first.v : null;
  if (fd == null) return null;
  if (fd < -0.2 && (sd == null || sd >= -0.3)) return ['good', 'Рекомпозиция идёт: жир ' + sgn(fd, 1) + ' п.п.' + (sd != null ? ', мышцы ' + sgn(sd, 1) + ' кг' : '') + '.'];
  if (fd < -0.2 && sd < -0.3) return ['bad', 'Жир уходит (' + sgn(fd, 1) + ' п.п.), но мышцы тоже снижаются (' + sgn(sd, 1) + ' кг). Добавь 100–200 ккал, держи белок и не пропускай силовые.'];
  if (fd > 0.3 && sd != null && sd > 0.3) return ['', 'Мышцы растут (' + sgn(sd, 1) + ' кг), но жир тоже (' + sgn(fd, 1) + ' п.п.). Это набор: если цель сушка, чуть убавь калории.'];
  if (fd > 0.3) return ['bad', 'Жир растёт (' + sgn(fd, 1) + ' п.п.). Проверь калории и шаги, держи белок на норме.'];
  return ['', 'Жир почти не меняется (' + sgn(fd, 1) + ' п.п.)' + (sd != null ? ', мышцы ' + sgn(sd, 1) + ' кг' : '') + '. Для рекомпозиции нужен небольшой дефицит (200–400 ккал), белок и прогресс в весах.'];
}
function forecastLine() {
  const f = goalForecast(); if (!f) return '';
  if (f.status === 'ok') return 'Прогноз по жиру: ≈ ' + monthYear(f.date);
  if (f.status === 'done') return 'Цель по жиру достигнута';
  if (f.status === 'nodata') return 'Для прогноза нужно 2 замера с интервалом 2+ недели';
  if (f.status === 'flat') return 'Жир пока не снижается, прогноза нет';
  return 'Темп слишком низкий для прогноза';
}
function vForecast() {
  const f = goalForecast(); if (!f) return '';
  const g = f.g;
  let h = '<div class="card"><h2>Прогноз цели</h2><div class="small-t mute" style="margin-bottom:8px">Цель: набирать мышцы и сжигать жир. Вес здесь не главный: он может стоять или расти. Считаем по % жира и мышцам.</div>';
  if (f.status === 'done') return h + '<div class="note good">Жир ' + fmt(f.curFat) + '% при цели ' + g.goal + '%. Теперь задача удержать результат и растить мышцы.</div></div>';
  if (f.status === 'ok') {
    h += '<div style="font-family:Georgia,serif;font-size:30px;line-height:1.1">≈ ' + monthYear(f.date) + '</div>' +
      '<div class="small-t mute" style="margin:4px 0 10px">реалистичный коридор: от ' + monthYearG(f.lo) + ' до ' + monthYearG(f.hi) + '</div>' +
      '<div class="small-t">Жир сейчас <b>' + fmt(f.curFat) + '%</b>, цель ' + g.goal + '%. Темп: <b>' + sgn(f.fat.perWeek, 2) + ' п.п. в неделю</b> (по ' + f.fat.n + ' замерам за ' + f.fat.span + ' дн.). До цели ' + fmt(f.left) + ' п.п., около ' + Math.round(f.weeks) + ' нед.</div>';
  } else if (f.status === 'nodata') h += '<div class="note">Чтобы появился прогноз, нужны минимум 2 замера % жира с интервалом от 2 недель (InBody или ручной ввод). Сейчас жир ' + fmt(f.curFat) + '%, цель ' + g.goal + '%, до неё ' + fmt(Math.max(0, f.left)) + ' п.п. Делай InBody раз в 2–4 недели, в одно время суток и натощак, иначе цифры «гуляют».</div>';
  else if (f.status === 'flat') h += '<div class="note">Жир за последнее время почти не снижается (' + sgn(f.fat.perWeek, 2) + ' п.п. в неделю): прогноз по дате невозможен. Проверь питание (по неделям на вкладке «Неделя») и дефицит калорий.</div>';
  else h += '<div class="note">Темп ' + sgn(f.fat.perWeek, 2) + ' п.п. в неделю слишком низкий: до цели больше двух лет. Нужен чуть больший дефицит или больше движения.</div>';
  const v = compVerdict(f); if (v) h += '<div class="note ' + v[0] + '" style="margin-top:10px">' + v[1] + '</div>';
  if (f.smm) h += '<div class="small-t" style="margin-top:8px">Мышцы (SMM): ' + fmt(f.smm.last.v) + ' кг, темп ' + sgn(f.smm.perWeek * 4.3, 2) + ' кг в месяц.</div>';
  if (f.scen) h += '<div style="margin-top:12px"><b class="small-t">Если жир будет уходить…</b>' + f.scen.map((s) => '<div class="item" style="padding:7px 0"><div class="sp">' + fmt(s.r, 2) + ' п.п. в неделю</div><b>' + monthYear(s.date) + '</b></div>').join('') + '</div>';
  const wl = latestOf('weight'), gk = wl ? S.norms.p / wl.v : null;
  h += '<div class="small-t mute" style="margin-top:8px">Для рекомпозиции хватает небольшого дефицита (200–400 ккал) и белка около 1,8–2 г на кг' + (gk ? ': у тебя норма ' + S.norms.p + ' г, это ' + fmt(gk, 1) + ' г/кг' : '') + '. Хорошая динамика: жир вниз, мышцы вверх или на месте, рабочие веса растут.</div></div>';
  return h;
}
