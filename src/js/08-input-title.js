/* 操作 */
const input = { x: 0, z: 0 },
  keys = {};
let drag = null;
const cv = renderer.domElement,
  stick = $('stick'),
  knob = stick.firstChild;
cv.addEventListener('pointerdown', (e) => {
  unlockAudio();
  if (drag) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  cv.setPointerCapture(e.pointerId);
  stick.style.display = 'block';
  stick.style.left = e.clientX + 'px';
  stick.style.top = e.clientY + 'px';
  knob.style.transform = '';
});
cv.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  let dx = e.clientX - drag.x,
    dy = e.clientY - drag.y,
    l = Math.hypot(dx, dy);
  const R = [24, 36, 54][CFG.stick];
  if (l > R) {
    drag.x += dx * (1 - R / l);
    drag.y += dy * (1 - R / l);
    dx *= R / l;
    dy *= R / l;
    l = R;
    stick.style.left = drag.x + 'px';
    stick.style.top = drag.y + 'px';
  }
  knob.style.transform = `translate(${dx}px,${dy}px)`;
  if (l < 6) {
    input.x = input.z = 0;
  } else {
    input.x = dx / l;
    input.z = dy / l;
  }
});
const end = (e) => {
  if (drag && e.pointerId === drag.id) {
    drag = null;
    input.x = input.z = 0;
    stick.style.display = 'none';
  }
};
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);
addEventListener('keydown', (e) => (keys[e.key.toLowerCase()] = 1));
addEventListener('keyup', (e) => (keys[e.key.toLowerCase()] = 0));
addEventListener('blur', () => {
  for (const k in keys) keys[k] = 0;
});

const root = document.documentElement,
  req = root.requestFullscreen || root.webkitRequestFullscreen;
const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
if (standalone) $('full').hidden = true;
$('full').onclick = () => {
  if (isIPhone || !req) {
    $('ios').style.display = 'flex';
    return;
  }
  if (document.fullscreenElement || document.webkitFullscreenElement)
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else
    Promise.resolve(req.call(root)).catch(() => {
      toast('此頁面無法切換全螢幕');
    });
};
document
  .querySelectorAll('[data-close]')
  .forEach((b) => (b.onclick = () => (b.closest('.modal').style.display = 'none')));
let armed = 0;
function restart() {
  S = S.run ? freshRun(S.run.lv, S.run.kit) : fresh();
  if (S.run) startDay();
  save();
  resetWorld();
  closeAll();
  if (S.run) dayIntro();
}
function resetWorld(keep) {
  if (!keep) {
    onTitle = false;
    document.body.classList.remove('title');
  }
  brk = null;
  brkT = 5;
  order = null;
  orderT = 30;
  goldT = 12;
  workers.forEach((w) => {
    w.n = 0;
    w.go = 0;
    w.e = 1;
    w.job = null;
    w.wait = 0;
  });
  fishes.splice(0).forEach((f) => scene.remove(f.g));
  seals.forEach((q) => {
    q.on = q.flee = q.g.visible = false;
    q.t = 0;
  });
  foxReset(0);
  stun = 0;
  slam = 5;
  input.x = input.z = 0;
  hero.position.set(-0.5, 0, 2.8);
  workers.forEach((w) => {
    w.n = 0;
    w.go = 0;
  });
  order = null;
  orderT = 40;
  $('win').style.display = 'none';
}
$('reset').onclick = () => {
  if (Date.now() - armed < 2500) {
    restart();
    say($('reset'), '重玩');
    armed = 0;
  } else {
    armed = Date.now();
    say($('reset'), '再按一次');
    setTimeout(() => say($('reset'), '重玩'), 2500);
  }
};
$('again').onclick = restart;
const closeAll = () => document.querySelectorAll('.modal').forEach((m) => (m.style.display = 'none'));
const anyModal = () => [...document.querySelectorAll('.modal')].some((m) => m.style.display === 'flex');
$('menuBtn').onclick = () => {
  unlockAudio();
  $('mine').innerHTML = S.run
    ? S.run.cards
        .map(
          (id) => `<span class="rr${rk(id)}">${CARD[id].i} ${tr(CARD[id].n)}${cl(id) > 1 ? ' Lv' + cl(id) : ''}</span>`,
        )
        .join('')
    : '';
  $('menu').style.display = 'flex';
};
let toastT = 0;
function toast(a, b = '') {
  $('toast').innerHTML = tr(a + (b ? `<small>${b}</small>` : ''));
  $('toast').style.opacity = 1;
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('toast').style.opacity = 0), 2600);
}
function dialog(html, btns) {
  closeAll();
  $('dlgIn').innerHTML = tr(html);
  for (const [t, cls, fn] of btns) {
    const b = document.createElement('button');
    b.className = cls;
    b.innerHTML = tr(t);
    b.onclick = () => {
      unlockAudio();
      fn();
    };
    $('dlgIn').appendChild(b);
  }
  $('dlg').style.display = 'flex';
  $('dlgIn').scrollTop = 0;
}
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch (e) {
    return null;
  }
};
/* 標題畫面：背景是一間自己會運作的示範餐廳，不會寫入存檔 */
let onTitle = false,
  memFree = null;
const demo = () =>
  Object.assign(fresh(), {
    own: Object.fromEntries(
      ['saw1', 'saw2', 'saw3', 'bag', 'stove', 'helper', 'pond', 'grill', 'tower'].map((k) => [k, true]),
    ),
    pile: 60,
    raw: 20,
    out: 70,
    steak: 36,
    sell: 0,
    cash: 260,
    served: 150,
    won: true,
  });
const logo = () => {
  const zh = CFG.lang === 'zh',
    row = (t, y, z) =>
      `<text x="200" y="${y}" font-size="${z}" text-anchor="middle" font-weight="900" letter-spacing="${zh ? 4 : 0}" fill="url(#lg)" stroke="#2b2233" stroke-width="15" stroke-linejoin="round" paint-order="stroke">${t}</text>`;
  return `<svg viewBox="0 0 400 ${zh ? 128 : 150}" role="img" aria-label="${tr('雪原食堂')}" font-family="inherit"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="#ffffff"/><stop offset=".5" stop-color="#ffd66b"/><stop offset=".95" stop-color="#fb7a2c"/></linearGradient></defs>${zh ? row('雪原食堂', 100, 88) : row('Snowfield', 68, 72) + row('Diner', 138, 72)}</svg>`;
};
function applyLang() {
  setTimeout(showCloud);
  document.documentElement.lang = CFG.lang === 'zh' ? 'zh-Hant-TW' : CFG.lang;
  document.querySelectorAll('[data-zh]').forEach((e) => {
    e._t = null;
    txt(e, e.dataset.zh);
  });
  $('logo').innerHTML = logo();
  $('tLang').textContent = CFG.lang === 'zh' ? 'English' : '中文';
  if (onTitle) titleButtons();
  renderSettings();
}
const setLang = (l) => {
  if (l !== CFG.lang) bump('lang', 1, true);
  CFG.lang = l;
  saveCfg();
  applyLang();
};
function titleButtons() {
  dress();
  const old = read(RKEY),
    live = old && old.run && old.run.phase !== 'over',
    box = $('titleBtns');
  box.innerHTML = '';
  const add = (t, cls, fn) => {
    const b = document.createElement('button');
    b.className = 'pill big ' + cls;
    b.innerHTML = tr(t);
    b.onclick = () => {
      unlockAudio();
      fn();
    };
    box.appendChild(b);
  };
  if (live)
    add(`繼續挑戰（難度 ${old.run.lv}，第 ${old.run.day} 天）`, 'main go', () => {
      S = Object.assign(freshRun(), old);
      if (has('solo')) for (const p of pads) if (STAFF.includes(p.id) && S.own[p.id]) removeDev(p, cost(p));
      leaveTitle();
      (({ cards: showCards, choice: showChoice })[S.run.phase] || dayIntro)();
    });
  add('7 天挑戰', live ? '' : 'main go', () => setup(META.lv, 'std'));
  add('自由經營', 'sky', () => {
    S = Object.assign(fresh(), read(KEY) || memFree || {});
    S.run = null;
    leaveTitle();
  });
  $('rec').textContent = META.best
    ? tr(`已解鎖難度 ${META.lv}・最高營收 $${META.best}`)
    : META.lv > 1
      ? tr(`已解鎖難度 ${META.lv}`)
      : '';
}
let started = booted;
function title() {
  if (!onTitle) {
    if (started) save();
    started = true;
    if (!S.run) memFree = S;
  }
  closeAll();
  stopDrag();
  $('toast').style.opacity = 0;
  onTitle = true;
  document.body.classList.add('title');
  S = demo();
  resetWorld(true);
  hero.position.set(0.9, 0, 2.7);
  hero.rotation.y = 0.12;
  titleButtons();
  reconcile();
}
function leaveTitle() {
  S.lv = Object.assign({ speed: 0, bag: 0, price: 0, train: 0 }, S.lv);
  hero.userData.calm();
  resetWorld();
  closeAll();
  hero.position.set(-0.5, 0, 2.8);
  HOME.forEach((p, i) => workers[i].g.position.copy(p));
}
$('home').onclick = title;
