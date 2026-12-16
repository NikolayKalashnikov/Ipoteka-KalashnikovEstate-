'use strict';
/* Недельный разбор: тренировки, сила, питание и тело за последние 7 дней одним экраном с выводом простыми словами. */
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const wkRange = (endIso, n) => Array.from({ length: n }, (_, k) => addDays(endIso, -(n - 1 - k)));
const wkMetric = (b) => (b.w > 0 ? e1rm(b) : b.r);
/** Сила за период: по каждому упражнению лучший подход периода против лучшего до периода */
function wkStrength(days) {
  const set = new Set(days), first = days[0], per = {}, base = {};
  finished().forEach((s) => {
    const items = s.exs.map((b) => ({ key: b.ex, info: getEx(b.ex), b })).concat(s.abs.map((b) => ({ key: 'abs:' + b.name.toLowerCase(), info: { bw: true }, b, name: 'Пресс: ' + b.name })));
    items.forEach((o) => {
      const v = validSets(o.info, o.b); if (!v.length) return;
      const best = bestOf([{ sets: v }]), m = wkMetric(best);
      if (set.has(s.date)) { const p = per[o.key] || (per[o.key] = { name: o.name || o.info.ru, m: 0 }); p.m = Math.max(p.m, m); }
      else if (s.date < first) base[o.key] = Math.max(base[o.key] || 0, m);
    });
  });
  const up = [], flat = [], fresh = [], down = [];
  Object.keys(per).forEach((k) => {
    const p = per[k], b = base[k];
    if (b == null) fresh.push(p.name); else if (p.m > b * 1.01) up.push(p.name); else if (p.m < b * 0.97) down.push(p.name); else flat.push(p.name);
  });
  const stalled = Object.keys(per).filter((k) => !k.startsWith('abs:') && stallInfo(k, getEx(k))).map((k) => per[k].name);
  return { up, flat, fresh, down, stalled, n: Object.keys(per).length };
}
function wkFood(days) {
  const N = S.norms, t = days.map((d) => dayTot(d)).filter(Boolean);
  if (!t.length) return { logged: 0 };
  const avg = (k) => t.reduce((a, x) => a + x[k], 0) / t.length;
  return { logged: t.length, kcal: avg('kcal'), p: avg('p'), pOk: t.filter((x) => x.p >= N.p * 0.9).length, kOk: t.filter((x) => x.kcal >= N.kcal * 0.85 && x.kcal <= N.kcal * 1.05).length };
}
function vWeek() {
  const t0 = today(), cur = wkRange(t0, 7), prev = wkRange(addDays(t0, -7), 7), N = S.norms, sc = S.sched;
  const sess = (days) => finished().filter((s) => days.includes(s.date));
  const sc1 = sess(cur), sp = sess(prev);
  const ton = (a) => a.reduce((x, s) => x + sessStats(s).ton, 0);
  const tc = ton(sc1), tp = ton(sp), dT = tp > 0 ? (tc - tp) / tp * 100 : null;
  const expect = sc.mode === 'every' ? Math.max(1, Math.floor(7 / Math.max(1, sc.every || 2))) : Math.max(1, sc.days.length);
  const st = wkStrength(cur), fd = wkFood(cur), fp = wkFood(prev);
  const bs = S.body.filter((b) => b.weight != null).sort((a, b) => a.d.localeCompare(b.d)), lb = bs[bs.length - 1], pb = bs.length > 1 ? bs[bs.length - 2] : null;
  /* оценка недели */
  const okT = sc1.filter(isMain).length >= Math.max(1, expect - 1), okP = fd.logged >= 4 && fd.pOk >= fd.logged * 0.6, okK = fd.logged >= 4 && fd.kOk >= fd.logged * 0.5, okS = st.up.length + st.fresh.length >= 1 && st.up.length + st.fresh.length >= st.stalled.length;
  const score = [okT, okP, okK, okS].filter(Boolean).length;
  const verdict = score === 4 ? ['Отличная неделя', 'good'] : score === 3 ? ['Хорошая неделя', 'good'] : score === 2 ? ['Средняя неделя', ''] : ['Неделя просела', 'warn'];
  const bul = [];
  /* тренировки */
  if (!sc1.length) bul.push(['⚠', 'Тренировок за 7 дней нет. По плану было около ' + expect + '. Лучше выйти на тренировку сегодня-завтра, чем пытаться «наверстать» двумя подряд.']);
  else bul.push([okT ? '✓' : '⚠', 'Тренировок: ' + sc1.length + ' (по плану около ' + expect + '). Тоннаж ' + fint(tc) + ' кг' + (dT != null ? ', ' + (dT >= 0 ? '+' : '') + fmt(dT, 0) + '% к прошлой неделе' : '') + '.']);
  /* сила */
  if (st.n) {
    const parts = [];
    if (st.up.length) parts.push('выросли: ' + st.up.slice(0, 4).join(', ') + (st.up.length > 4 ? ' и ещё ' + (st.up.length - 4) : ''));
    if (st.fresh.length) parts.push('новые: ' + st.fresh.slice(0, 3).join(', '));
    if (st.down.length) parts.push('просели: ' + st.down.slice(0, 3).join(', '));
    if (!parts.length) parts.push('без изменений: ' + st.flat.slice(0, 3).join(', '));
    bul.push([st.up.length || st.fresh.length ? '✓' : '⚠', 'Сила: ' + parts.join('; ') + '.']);
    if (st.stalled.length) bul.push(['⚠', 'Застой 3 тренировки подряд: ' + st.stalled.slice(0, 3).join(', ') + '. Сними вес на 10% и сделай чистые повторы, проверь сон и отдых между подходами.']);
  }
  /* питание */
  if (fd.logged < 4) bul.push(['⚠', 'Еда записана только за ' + fd.logged + ' из 7 дней. Без записей разбор неточный: хотя бы белок вноси каждый день.']);
  else {
    bul.push([okK ? '✓' : '⚠', 'Калории в среднем ' + fint(fd.kcal) + ' (норма ' + N.kcal + '), в коридоре ' + fd.kOk + ' из ' + fd.logged + ' дн.']);
    const pp = Math.round(fd.p / N.p * 100);
    let tip = '';
    if (fd.p < N.p * 0.9) { const g = fillIdeas({ kcal: 300, p: Math.round(N.p - fd.p), f: 20, c: 30 }).find((x) => x.m === 'p'), it = g && g.items[0]; if (it) tip = ' Простой способ добрать: ' + it.x.n.toLowerCase() + ', ' + fmt(it.amt, 0) + ' ' + fdUnit(it.x) + ' в день даст около ' + fmt(it.r.p, 0) + ' г белка.'; }
    bul.push([okP ? '✓' : '⚠', 'Белок в среднем ' + fint(fd.p) + ' г (' + pp + '% нормы), норму закрыл ' + fd.pOk + ' из ' + fd.logged + ' дн.' + tip]);
  }
  /* тело */
  if (lb) {
    const dw = pb ? lb.weight - pb.weight : null, df = pb && lb.fatPct != null && pb.fatPct != null ? lb.fatPct - pb.fatPct : null, age = daysBetween(lb.d, t0);
    bul.push(['•', 'Последний замер ' + fdate(lb.d) + ': ' + fmt(lb.weight) + ' кг' + (lb.fatPct != null ? ', жир ' + fmt(lb.fatPct) + '%' : '') + (lb.smm != null ? ', мышцы ' + fmt(lb.smm) + ' кг' : '') + (dw != null ? '. С предыдущего замера: ' + (dw > 0 ? '+' : '') + fmt(dw) + ' кг' + (df != null ? ', жир ' + (df > 0 ? '+' : '') + fmt(df) + '%' : '') : '') + (age > 14 ? '. Замер давно не делался: взвесься и обнови.' : '.')]);
  }
  const row = (a) => '<div class="item" style="padding:9px 0;align-items:flex-start"><div style="width:24px;font-size:17px;color:' + (a[0] === '✓' ? 'var(--green)' : a[0] === '⚠' ? 'var(--amber)' : 'var(--mute)') + '">' + a[0] + '</div><div class="sp">' + e(a[1]) + '</div></div>';
  let h = '<div class="card"><div class="small-t mute">' + fdate(cur[0]) + ' — ' + fdate(t0) + '</div><h2 style="margin:4px 0 8px">' + verdict[0] + '</h2>' +
    '<div class="grid3"><div class="stat"><div class="v">' + sc1.length + '</div><div class="l">тренировок</div></div><div class="stat"><div class="v">' + (fd.logged ? fint(fd.p) : '–') + '</div><div class="l">белка в день, г</div></div><div class="stat"><div class="v">' + (lb ? fmt(lb.weight) : '–') + '</div><div class="l">вес, кг</div></div></div></div>';
  h += '<div class="card"><h2>Разбор</h2>' + bul.map(row).join('') + '</div>';
  h += '<div class="small-t mute" style="margin:6px 4px">Окно: последние 7 дней, сравнение с предыдущими 7. Оценка: тренировки по плану, белок, калории в коридоре, рост силы. Не заменяет тренера, но показывает, где просело.</div>';
  return h;
}
