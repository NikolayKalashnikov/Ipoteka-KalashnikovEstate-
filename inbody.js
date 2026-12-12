/* Разбор текста с листа InBody (после OCR) в поля. Работает и в браузере, и в Node. */
(function (root) {
  'use strict';

  function norm(t) {
    return String(t || '')
      .replace(/\r/g, '')
      .replace(/(\d)\s*[.,]\s+(\d)/g, '$1.$2')      // "78. 3" / "35, 2" -> 78.3 / 35.2
      .replace(/(\d)\s+[.,]\s*(\d)/g, '$1.$2');
  }

  const isScale = (line) => (line.match(/(?<![\d.])\d{1,3}\.0(?!\d)/g) || []).length >= 3;
  const stripParens = (s) => s.replace(/\([^)]*\)?/g, ' ');
  const CUT = /Контроль|Идеальн|Оценка|Параметры|Анализ|Импеданс|Рекоменд/;

  function seg(line, re) {
    const m = re.exec(line);
    if (!m) return null;
    let s = line.slice(m.index + m[0].length);
    const c = s.search(CUT);
    if (c >= 0) s = s.slice(0, c);
    return stripParens(s);
  }

  function dec1(s, lo, hi) {
    const out = [];
    const re = /(?<![\d.])(\d{1,3}\.\d)(?!\d)/g;
    let m;
    while ((m = re.exec(s))) {
      const v = parseFloat(m[1]);
      if (v >= lo && v <= hi) out.push(v);
    }
    return out;
  }

  function mode(arr) {
    if (!arr.length) return null;
    const cnt = new Map();
    arr.forEach((v, i) => {
      const e = cnt.get(v) || { n: 0, first: i };
      e.n++;
      cnt.set(v, e);
    });
    const list = [];
    cnt.forEach((e, v) => list.push({ v, n: e.n, first: e.first }));
    list.sort((a, b) => b.n - a.n || a.first - b.first);
    return { v: list[0].v, n: list[0].n, second: list[1] ? list[1].n : 0 };
  }

  /** texts: массив строк OCR (разные проходы). Возвращает {date, fields:{k:{value,conf}}} */
  function parse(texts, opts) {
    opts = opts || {};
    const cand = { weight: [], smm: [], fatMass: [], fatPct: [], bmi: [], bmr: [], visceral: [], whr: [], score: [] };
    let date = null;

    (Array.isArray(texts) ? texts : [texts]).forEach((raw) => {
      const text = norm(raw);

      if (!date) {
        const dm = /(?<!\d)(\d{1,2})\.(\d{2})\.(20\d{2})(?!\d)/.exec(text);
        if (dm) {
          const d = +dm[1], mth = +dm[2];
          if (d >= 1 && d <= 31 && mth >= 1 && mth <= 12)
            date = dm[3] + '-' + String(mth).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        }
      }

      text.split('\n').forEach((line) => {
        if (!line.trim()) return;
        const scale = isScale(line);
        let s;

        // Вес
        if ((s = seg(line, /^[^A-Za-zА-Яа-яЁё0-9]*(Вес|Bec|Bee)(?![а-яa-z])/))) {
          dec1(s, 35, 250).forEach((v) => cand.weight.push(v));
        }
        // Скелетная мускулатура
        if ((s = seg(line, /(скелетн|мускулатуры)/i))) {
          const d = dec1(s, 15, 70);
          if (d.length) d.forEach((v) => cand.smm.push(v));
          else {
            const m = /(?<![\d.])(\d{2})\s(\d)(?![\d])/.exec(s);       // "35 2" -> 35.2 (менее надёжно)
            if (m) cand.smm.push(parseFloat(m[1] + '.' + m[2]));
          }
        }
        // Масса жира: "Содержание ... жира в теле"
        if (!/Процентн/i.test(line)) {
          if ((s = seg(line, /^[^A-Za-zА-Яа-яЁё0-9]*Содержание(?!\s+жира(?!\s+в\s+теле))/i)) || (s = seg(line, /жира\s+в\s+теле/i))) {
            if (!scale) dec1(s, 3, 70).forEach((v) => cand.fatMass.push(v));
          }
        }
        // Процент жира
        if ((s = seg(line, /Процентн\w*/i)) || (s = seg(line, /содержание\s+жира(?!\s+в\s+теле)/i))) {
          if (!scale) dec1(s, 3, 60).filter((v) => !(v % 5 === 0)).forEach((v) => cand.fatPct.push(v));
        }
        // ИМТ
        if ((s = seg(line, /(ИМТ|Индекс\s+массы)/i))) {
          if (!scale) dec1(s, 12, 50).filter((v) => !(v % 5 === 0 || v === 18.5)).forEach((v) => cand.bmi.push(v));
        }
        // Базальный обмен
        if ((s = seg(line, /(базальн|метабол|метбол)/i))) {
          const m = /(?<![\d.])(\d{3,4})(?![\d.])/.exec(s);
          if (m && +m[1] >= 900 && +m[1] <= 3500) cand.bmr.push(+m[1]);
        }
        // Висцеральный жир
        if ((s = seg(line, /(висц|висиер|висер)\w*/i))) {
          const m = /(?<![\d.(~\-–—])(\d{1,2})(?![\d.~\-–—])/.exec(s);
          if (m && +m[1] >= 1 && +m[1] <= 30) cand.visceral.push(+m[1]);
        }
        // Индекс талия-бедро
        if ((s = seg(line, /(Индекс(?!\s*масс)|талия|талии)/i))) {
          const m = /(?<![\d.])([01]\.\d{2})(?!\d)/.exec(s);
          if (m && +m[1] >= 0.6 && +m[1] <= 1.3) cand.whr.push(+m[1]);
        }
        const wr = /(?<![\d.])(0\.\d{2}|1\.\d{2})\s*\(\s*0\.\d{2}\D{1,4}[01]\.?\d{2}\s*\)/.exec(line);
        if (wr) cand.whr.push(+wr[1]);

        // Оценка InBody X/100
        let sc = /(?<![\d.])(\d{2,3})\s*\/\s*1[0O]{2}/.exec(line);
        if (sc && +sc[1] >= 20 && +sc[1] <= 100) cand.score.push(+sc[1]);
        else if ((sc = /(?<![\d.])(\d)\s(\d)\s*\/\s*1[0O]{2}/.exec(line))) cand.score.push(+(sc[1] + sc[2]));
      });
    });

    // Пул всех чисел вида NN.N (вес встречается на листе 3+ раза, даже если подпись плохо распозналась)
    const pool = new Map();
    (Array.isArray(texts) ? texts : [texts]).forEach((raw) => {
      norm(raw).split('\n').forEach((line) => {
        if (isScale(line)) return;
        dec1(stripParens(line), 40, 250).forEach((v) => pool.set(v, (pool.get(v) || 0) + 1));
      });
    });

    const F = {};
    const pick = (k) => {
      const m = mode(cand[k]);
      if (!m) return;
      F[k] = { value: m.v, conf: m.n >= 2 && m.n > m.second ? 'ok' : 'check' };
    };
    Object.keys(cand).forEach(pick);

    const h = opts.height || 180;
    const r1 = (x) => Math.round(x * 10) / 10;

    // Перекрёстные проверки и расчёт недостающего
    // Вес по согласованности с массой жира и процентом жира: берём самое частое число из пула, дающее нужный %
    let wFromPool = false;
    if (F.fatMass && F.fatPct) {
      let bw = null;
      pool.forEach((n, v) => {
        const diff = Math.abs((F.fatMass.value / v) * 100 - F.fatPct.value);
        if (diff <= 0.4 && v > F.fatMass.value * 2 && (!bw || n > bw.n || (n === bw.n && diff < bw.diff))) bw = { v, n, diff };
      });
      const cur = F.weight && Math.abs((F.fatMass.value / F.weight.value) * 100 - F.fatPct.value) <= 0.4 ? F.weight.value : null;
      if (bw && (cur == null || (cur !== bw.v && (pool.get(cur) || 0) < bw.n))) { F.weight = { value: bw.v, conf: bw.n >= 2 ? 'ok' : 'check' }; wFromPool = true; }
    }
    const w = F.weight, fm = F.fatMass, fp = F.fatPct;
    if (w && fm && fp) {
      if (Math.abs((fm.value / w.value) * 100 - fp.value) <= 0.8) {
        if (!wFromPool) w.conf = fm.conf = fp.conf = 'ok';      // три независимых числа сошлись между собой
      } else {
        let best = null;
        for (const a of new Set(cand.weight)) for (const b of new Set(cand.fatMass)) for (const c of new Set(cand.fatPct))
          if (!best && Math.abs((b / a) * 100 - c) <= 0.8) best = { a, b, c };
        if (best) {
          F.weight = { value: best.a, conf: 'ok' };
          F.fatMass = { value: best.b, conf: 'ok' };
          F.fatPct = { value: best.c, conf: 'ok' };
        } else { w.conf = fm.conf = fp.conf = 'check'; }
      }
    }
    if (F.weight && F.fatMass && !F.fatPct) F.fatPct = { value: r1((F.fatMass.value / F.weight.value) * 100), conf: 'calc' };
    if (F.weight && F.fatPct && !F.fatMass) F.fatMass = { value: r1((F.weight.value * F.fatPct.value) / 100), conf: 'calc' };
    if (!F.weight && F.fatMass && F.fatPct) F.weight = { value: r1((F.fatMass.value / F.fatPct.value) * 100), conf: 'calc' };
    if (F.weight && F.bmi) {
      const calc = F.weight.value / Math.pow(h / 100, 2);
      if (Math.abs(calc - F.bmi.value) > 1.2) F.bmi.conf = 'check';
      else if (F.bmi.conf === 'check') F.bmi.conf = 'ok';
    }
    if (F.weight && F.smm && (F.smm.value > F.weight.value * 0.62 || F.smm.value < F.weight.value * 0.25)) F.smm.conf = 'check';

    return { date, fields: F, candidates: cand };
  }

  const api = { parse, norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.InBody = api;
})(typeof window !== 'undefined' ? window : globalThis);
