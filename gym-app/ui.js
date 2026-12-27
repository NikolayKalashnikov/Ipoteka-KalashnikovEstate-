'use strict';
/* Общий интерфейс: модалка, тост, отрисовка, запуск. Подключается последним. */
/* ---------- модалка, тост, рендер ---------- */
function openModal(html) { const m = $('#modal'); m.innerHTML = '<div class="box">' + html + '</div>'; m.style.display = 'block'; document.body.style.overflow = 'hidden'; }
function closeModal() { stopScan(); const m = $('#modal'); m.style.display = 'none'; m.innerHTML = ''; document.body.style.overflow = ''; }
let toastT = null;
function toast(t) { const el = $('#toast'); el.textContent = t; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none'; }, 3200); }
function go(t) { tab = t; try { sessionStorage.setItem('tab', t); } catch (x) {} render(); window.scrollTo(0, 0); }
function render() {
  const v = { train: vTrain, cal: vCal, prog: vProg, food: vFood, more: vMore }[tab];
  const y = window.scrollY;
  $('#app').innerHTML = v();
  window.scrollTo(0, y);
  $('#nav').innerHTML = TABS.map(([k, i, n]) => '<button class="' + (k === tab ? 'on' : '') + '" onclick="go(\'' + k + '\')"><b>' + i + '</b>' + n + '</button>').join('');
  $('#hdate').textContent = fdate(today());
  const s = active(); if (s && tab === 'train') { s.exs.forEach((_, i) => updTon('x', i)); s.abs.forEach((_, i) => updTon('a', i)); }
}
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferredInstall = ev; if (tab === 'more') render(); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
render();

/* iOS: после закрытия клавиатуры возвращаем вид на место, иначе нижнее меню и таймер могут «повиснуть» посреди экрана */
document.addEventListener('focusout', () => { setTimeout(() => { if (!document.activeElement || !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { try { window.scrollTo(window.scrollX, window.scrollY); } catch (x) {} } }, 120); });
