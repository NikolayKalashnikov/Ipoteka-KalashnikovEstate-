'use strict';
/* Вкладка «Ещё»: профиль, нормы, копии данных. */
/* ---------- ещё ---------- */
function vMore() {
  const p = S.profile, N = S.norms;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let h = '';
  if (!standalone) {
    h += '<div class="card"><h2>Установить на телефон</h2>' + (deferredInstall ? '<button class="block" onclick="doInstall()">Установить приложение</button>' :
      ios ? '<div class="small-t">В Safari: кнопка «Поделиться» ⬆️ → «На экран “Домой”».</div>' : '<div class="small-t">В Chrome: меню ⋮ → «Установить приложение» (или «Добавить на главный экран»). Нужна ссылка по https, см. инструкцию.</div>') + '</div>';
  }
  h += '<div class="card"><h2>Профиль и цель</h2><div class="grid2"><div><label>Рост, см</label><input id="pr_h" inputmode="numeric" value="' + p.height + '"></div><div><label>Цель: % жира</label><input id="pr_g" inputmode="decimal" value="' + p.goalFat + '"></div></div>' +
    '<label style="margin-top:8px">Дата рождения</label><input type="date" id="pr_b" value="' + p.birth + '"><div class="small-t mute" style="margin-top:4px">Сейчас ' + age() + ' лет.</div></div>';
  h += '<div class="card"><h2>Норма питания</h2><div class="grid2"><div><label>Калории</label><input id="n_k" inputmode="numeric" value="' + N.kcal + '"></div><div><label>Белки, г</label><input id="n_p" inputmode="numeric" value="' + N.p + '"></div><div><label>Жиры, г</label><input id="n_f" inputmode="numeric" value="' + N.f + '"></div><div><label>Углеводы, г</label><input id="n_c" inputmode="numeric" value="' + N.c + '"></div></div>' +
    '<label style="margin-top:8px">Отдых между подходами, сек</label><div class="chips">' + [60, 90, 120, 150, 180].map((s) => '<button class="' + (S.settings.rest === s ? 'on' : '') + '" onclick="S.settings.rest=' + s + ';save();render()">' + s + '</button>').join('') + '</div>' +
    '<button class="block" onclick="saveMore()">Сохранить</button></div>';
  h += '<div class="card"><h2>Ссылки на видео</h2><div class="small-t mute" style="margin-bottom:6px">Подставлены ссылки из твоего канала. Если ссылка не та, исправь здесь.</div>' +
    allExIds().map((id) => { const ex = getEx(id); return '<label style="margin-top:8px">' + e(ex.ru) + '</label><input data-l="' + id + '" value="' + e(ex.link) + '" placeholder="https://t.me/..." onchange="S.links[this.dataset.l]=this.value.trim();save()">'; }).join('') + '</div>';
  h += '<div class="card"><h2>Резервная копия</h2><p class="mute small-t" style="margin:0 0 10px">Все данные лежат только в браузере этого телефона. Если очистить данные сайта или сменить телефон, они пропадут. Скачивай копию раз в пару недель' + (S.lastBackup ? ' (последняя: ' + fdateY(S.lastBackup) + ')' : '') + '.</p><div class="row"><button class="sp" onclick="exportData()">Скачать копию</button><button class="ghost sp" onclick="$(\'#imp\').click()">Загрузить копию</button></div><input type="file" id="imp" accept=".json,application/json" style="display:none" onchange="importData(this.files[0]);this.value=\'\'"></div>';
  h += '<div class="card"><button class="danger block" onclick="resetAll()">Стереть все данные</button></div><div class="small-t mute" style="text-align:center">Мой прогресс · DDX · v1</div>';
  return h;
}
function saveMore() {
  const hh = num($('#pr_h').value), g = num($('#pr_g').value), b = $('#pr_b').value, k = num($('#n_k').value), p = num($('#n_p').value), f = num($('#n_f').value), c = num($('#n_c').value);
  if (!hh || !g || !b || !k || !p || f == null || c == null) return alert('Заполни все поля');
  S.profile = { height: hh, goalFat: g, birth: b }; S.norms = { kcal: k, p, f, c }; save(); toast('Сохранено'); render();
}
async function doInstall() { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (x) {} deferredInstall = null; render(); }
async function exportData() {
  const photos = await photoAll();
  S.lastBackup = today(); save();
  const blob = new Blob([JSON.stringify({ app: 'gym', v: 1, data: S, photos })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'progress-backup-' + today() + '.json'; document.body.appendChild(a); a.click(); a.remove(); render();
}
function importData(f) {
  if (!f) return; const rd = new FileReader();
  rd.onload = async () => {
    try {
      const j = JSON.parse(rd.result); if (!j.data) throw 0;
      if (!confirm('Заменить все текущие данные данными из копии?')) return;
      S = Object.assign(defaults(), j.data); S.seeded = true; save(); await photoClear(); for (const p of (j.photos || [])) await photoPut(p);
      S = load(); render(); toast('Данные загружены');
    } catch (x) { alert('Не удалось прочитать файл копии'); }
  }; rd.readAsText(f);
}
async function resetAll() {
  if (!confirm('Стереть ВСЕ данные (тренировки, замеры, питание, фото)? Это нельзя отменить.')) return;
  if (!confirm('Точно стереть? Лучше сначала скачать копию.')) return;
  try { localStorage.removeItem(KEY); } catch (x) {} await photoClear(); S = load(); stopRest(); render();
}
