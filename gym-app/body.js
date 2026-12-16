'use strict';
/* Тело: замеры, цель по весу, InBody (фото -> OCR -> проверка). */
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
  return '<div class="note">' + txt + ' Вес растёт. При наборе мышц это нормально, если % жира и талия не растут: сверяйся с InBody и обхватом талии.</div>';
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
        '<div class="small-t mute">Если мышцы не растут, цель достигается при весе <b style="color:#fff">' + fmt(g.targetW) + ' кг</b>' + (g.toLose > 0.05 ? ', жира сбросить ≈ <b style="color:#fff">' + fmt(g.toLose) + ' кг</b> (с ростом мышц вес цели выше)' : ', цель достигнута 🎉') + '. ' +
        (g.isEst ? 'Процент жира между замерами InBody оценён по весу (если безжировая масса не менялась): сделай новый InBody для точных данных.' : '') + '</div></div>';
    }
    h += trendNote() + '</div>';
    h += vForecast();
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
