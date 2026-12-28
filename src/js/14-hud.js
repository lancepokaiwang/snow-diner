/* 早晨 → 中午 → 黃昏的光線 */
const SKY = [
    ['#bfe3f7', '#ffe2bd', '#ffffff'],
    ['#cfe6f5', '#fff4e0', '#ffffff'],
    ['#f3b28f', '#ff9a5a', '#d9c4f0'],
    ['#6f6fae', '#ff8f6b', '#a9a4e6'],
  ].map((a) => a.map((c) => new THREE.Color(c))),
  SKYT = [0, 0.4, 0.8, 1],
  tc = new THREE.Color(),
  stormC = new THREE.Color('#aebfd2');
let stormK = 0,
  darkK = 0;
function ambience() {
  const k = onTitle ? 0.68 : S.run ? 1 - S.run.t / dayLen() : 0.5 - 0.5 * Math.cos((clock / 120) * Math.PI);
  let i = 0;
  while (i < 2 && k > SKYT[i + 1]) i++;
  const f = THREE.MathUtils.clamp((k - SKYT[i]) / (SKYT[i + 1] - SKYT[i]), 0, 1),
    mix = (n) => tc.copy(SKY[i][n]).lerp(SKY[i + 1][n], f);
  stormK += ((storm() ? 1 : 0) - stormK) * Math.min(1, lastDt * 1.5);
  darkK += ((darkDay() ? 1 : 0) - darkK) * Math.min(1, lastDt * 2);
  scene.background.copy(mix(0)).lerp(stormC, stormK * 0.8);
  scene.fog.color.copy(scene.background);
  scene.fog.near = 40 - stormK * 14;
  scene.fog.far = 80 - stormK * 22;
  sun.color.copy(mix(1));
  hemi.color.copy(mix(2));
  sun.intensity = (1.9 - Math.max(0, k - 0.7) * 1.6) * (1 - stormK * 0.45) * (1 - darkK * 0.5);
  const night = THREE.MathUtils.clamp((k - 0.55) * 2.6 + stormK * 0.6 + darkK * 0.8, 0, 1);
  glowM.opacity = night * 0.75;
  sun.position.x = 8 - k * 14;
  for (let n = 0; n < SN; n++) {
    const q = n * 3;
    snowA[q + 1] -= lastDt * (1.4 + (n % 5) * 0.25 + stormK * 5);
    snowA[q] += lastDt * (0.3 + stormK * 9);
    if (snowA[q + 1] < 0) snowA[q + 1] = 14;
    if (snowA[q] > 12) snowA[q] = -12;
  }
  snowG.attributes.position.needsUpdate = true;
  snowP.material.size = 0.3 + stormK * 0.2;
  steam.forEach((q) => {
    q.k = (q.k + lastDt * 0.45) % 1;
    q.q.position.set(q.x + Math.sin(clock + q.x * 9) * 0.2, 1.8 + q.k * 2.2, -1.4);
    q.q.scale.setScalar(0.5 + q.k * 1.1);
    q.q.material.opacity = (S.raw > 0 ? 0.5 : 0.16) * Math.sin(q.k * Math.PI);
  });
  for (let n = puffs.length - 1; n >= 0; n--) {
    const q = puffs[n];
    q.t -= lastDt;
    q.q.scale.setScalar(0.9 - q.t * 1.5);
    q.q.material.opacity = Math.max(0, q.t * 1.6);
    if (q.t <= 0) {
      scene.remove(q.q);
      q.q.material.dispose();
      puffs.splice(n, 1);
    }
  }
  soup.rotation.y = clock * 0.8;
  ladle.rotation.y = Math.sin(clock * 2) * 0.4;
  beam.rotation.y = clock * 0.7;
  woodG.visible = needWood();
  bossRing.visible = bossOn();
  if (!S.run) {
    king.visible = danger.visible = false;
    seals.forEach((q) => (q.g.visible = false));
    fox.g.visible = false;
  }
  const pulse = 1 + Math.sin(clock * 5) * 0.06;
  for (const p of pads) if (p.open) p.ring.scale.setScalar(S.money >= cost(p) - (S.paid[p.id] || 0) ? pulse * 1.05 : 1);
  hero.rotation.z = stun > 0 ? Math.sin(clock * 30) * 0.2 : 0;
}
const marks = [...Array(6)].map(() => {
  const e = document.createElement('div');
  e.className = 'lab warn';
  document.body.appendChild(e);
  return e;
});
function drawMarks() {
  let n = 0;
  const put = (p, y, t, ok) => {
    const e = marks[n++];
    if (!e) return;
    e.classList.toggle('info', !!ok);
    place(e, p, y);
    txt(e, t);
  };
  if (S.run && S.run.phase === 'play' && S.sell + S.sellSteak > 0) {
    const h = holdWhy();
    if (h) put(V(2, 0, 6.7), 1.2, h, 1);
  }
  if (S.run && S.run.phase === 'play') {
    if (brk) put(brk.p, 1.8, `🔧 故障 ${Math.round(brk.v * 100)}%`);
    for (const w of workers) if (w.g.visible && w.nap) put(w.g.position, 1.4, '💤 叫醒');
    for (const q of seals) if (q.on && !q.flee) put(q.g.position, 2.4, '🦭 趕走');
    if (foxNear()) put(fox.g.position, 1.9, '🦊 趕走');
    if (needWood() && S.run.heat < 0.35) put(V(0, 0, -1.4), 2.8, S.run.heat <= 0 ? '爐火熄了' : '快添柴');
  }
  for (; n < marks.length; n++) marks[n].style.display = 'none';
}
/* 卡片此刻有沒有作用。timer 是剩餘秒數 */
const OLDON = {
  early: () => dayLen() - S.run.t < 30,
  last: () => S.run.t < 20,
  combo: () => S.run.cb > 0,
  fame: () => fameUp() > 0,
  hunter: () => S.run.ev.includes('boss'),
  runner: () => !S.carry.n,
  big: () => S.carry.n > 0,
  bank: () => false,
  second: () => false,
  luck: () => false,
  loan: () => true,
  vip: () => !!order,
  meal: () => S.sell > 0 && S.sellSteak > 0,
  seal: () => true,
};
function cardState(c) {
  if (c.m) {
    const cs = c.m.filter((m) => typeof m[2] === 'string'),
      on = cs.some((m) => !m[1] || COND[m[1]]()),
      cond = cs.some((m) => m[1]);
    const k = cs.find((m) => m[1] && COND[m[1]]())?.[1];
    return { on, cond, timer: k === 'early' ? 30 - (dayLen() - S.run.t) : k === 'end' ? S.run.t : 0 };
  }
  if (c.t) return { on: false, cond: false, trig: true };
  const f = OLDON[c.id];
  return {
    on: f ? f() : true,
    cond: ['early', 'last', 'combo', 'runner', 'vip', 'meal', 'fame'].includes(c.id),
    timer:
      !f || !f()
        ? 0
        : c.id === 'early'
          ? 30 - (dayLen() - S.run.t)
          : c.id === 'last'
            ? S.run.t
            : c.id === 'combo'
              ? S.run.ct
              : 0,
  };
}
/* 事件是否正在造成損失 */
const hurts = (k) =>
  k === 'storm'
    ? S.run.heat < 0.5
    : k === 'seal'
      ? sealSit()
      : k === 'jam'
        ? !!brk
        : k === 'fox'
          ? foxNear()
          : k === 'rush'
            ? !peak()
            : k === 'boss'
              ? bossOn()
              : false;
/* 事件的規則此刻是否生效（不一定是壞事） */
const evLive = (k) =>
  k === 'rush' ? peak() : k === 'taste' ? tasteOn() : k === 'haul' ? haulDay() : k === 'dark' && darkDay();
const priceX = (big) => unit(big) / ((big ? 30 : 10) * (1 + S.lv.price * 0.15));
let fxT = 0,
  fxKey = '';
function drawFx() {
  const b = $('fxBar'),
    R = S.run,
    on = !!R && !onTitle && R.phase === 'play';
  if (b.style.display !== (on ? 'flex' : 'none')) b.style.display = on ? 'flex' : 'none';
  if (!on || (clock - fxT < 0.2 && clock >= fxT)) return;
  fxT = clock;
  const x = priceX(false),
    y = priceX(true),
    L = [[Math.abs(x - 1) < 0.02 ? 'idle' : x > 1 ? '' : 'bad', '🍲 ×' + x.toFixed(x < 10 ? 2 : 1)]];
  if (S.own.grill) L.push([Math.abs(y - 1) < 0.02 ? 'idle' : y > 1 ? '' : 'bad', '🐟 ×' + y.toFixed(y < 10 ? 2 : 1)]);
  for (const k of R.ev)
    if (evOn(k)) {
      const h = hurts(k),
        good = evLive(k);
      L.push([
        good ? '' : h ? 'bad' : 'idle',
        EV[k][0] +
          (k === 'storm'
            ? ` ${Math.round(R.heat * 100)}%`
            : k === 'taste' && good
              ? ` ${tasteBig() ? '🐟' : '🍲'} ${Math.ceil(15 - ((dayLen() - R.t) % 15))}s`
              : k === 'rush' && good
                ? ` ${Math.ceil(R.t % 40)}s`
                : k === 'jam' && brk
                  ? ` ${Math.round(brk.v * 100)}%`
                  : ''),
      ]);
    }
  if (needWood() && !storm()) L.push([R.heat < 0.5 ? 'bad' : 'idle', `🔥 ${Math.round(R.heat * 100)}%`]);
  const nap = workers.filter((w) => w.g.visible && w.nap).length;
  if (nap) L.push(['bad', '💤 ' + nap]);
  if (cold()) L.push(['bad', '🥶']);
  let more = 0;
  for (const id of R.cards) {
    const c = CARD[id],
      q = cardState(c);
    if (!q.on || !q.cond) continue;
    if (L.length < 8)
      L.push(['', c.i + (id === 'combo' ? ` ×${R.cb}` : '') + (q.timer > 0 ? ` ${Math.ceil(q.timer)}s` : '')]);
    else more++;
  }
  if (more) L.push(['idle', '+' + more]);
  const key = L.join('|');
  if (key !== fxKey) {
    fxKey = key;
    b.innerHTML = L.map((q) => `<span class="${q[0]}">${q[1]}</span>`).join('');
  }
}
function openFx() {
  const R = S.run;
  if (!R) return;
  recalc();
  stopDrag();
  const box = [],
    pct = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)) + '%';
  const spdX =
    MX.speed *
    (darkDay() ? 1.3 : 1) *
    (has('light') ? 1 + cardV('light') / 100 : 1) *
    (kit('porter') ? 0.88 : 1) *
    (has('runner') && !S.carry.n ? 1 + cardV('runner') / 100 : 1) *
    (has('big') ? 1 - ((cardV('big', 1) / 100) * S.carry.n) / cap() : 1);
  const tot = [
    ['湯價', priceX(false)],
    ['魚排價', priceX(true), S.own.grill],
    ['移動速度', spdX],
    [
      '煮湯速度',
      ((MX.cook * (has('fire') ? 3 : 1)) / (has('stew') ? 2 : 1)) *
        (needWood() ? (R.heat > 0 ? 0.3 + 0.7 * R.heat : 0) : 1),
    ],
    [
      '烤魚速度',
      MX.grill * (has('fire') ? 3 : 1) * (needWood() ? (R.heat > 0 ? 0.3 + 0.7 * R.heat : 0) : 1),
      S.own.grill,
    ],
    ['助手速度', darkDay() ? 0 : MX.staff * (has('wage') ? 2 : 1)],
    ['助手搬運量', MX.load * (has('seal') ? cardV('seal') : 1) * (haulDay() ? 1.5 : 1)],
    ['設備價格', cost({ cost: 1000 }) / 1000, 1, 1],
    ['花錢消災的費用', MX.em, 1, 1],
  ].filter((q) => (q[2] !== undefined ? q[2] : true));
  box.push(
    '<h4>總計</h4><div class="tot">' +
      tot
        .map(([n, v, , neg]) => {
          const d = (v - 1) * 100,
            g = neg ? d < 0 : d > 0;
          return `<div class="${Math.abs(d) < 1 ? '' : g ? 'up' : 'dn'}"><span>${n}</span><b>${v <= 0 ? '停工中' : pct(d)}</b></div>`;
        })
        .join('') +
      `<div><span>背包容量</span><b>${cap()}</b></div></div>`,
  );
  const line = (cls, i, n, d, x = '') =>
    `<div class="bk1 ${cls}"><span>${i}</span><b>${n}</b><i style="font-style:normal">${d}</i><small>${x}</small></div>`;
  if (R.ev.length)
    box.push(
      '<h4>今天的事件</h4>' +
        R.ev
          .map((k) =>
            line(
              hurts(k) && evOn(k) ? 'neg' : evLive(k) ? 'on' : 'off',
              EV[k][0],
              EV[k][1],
              EV[k][2],
              hurts(k) && evOn(k) ? '正在影響你' : evLive(k) ? '生效中' : '目前沒有影響',
            ),
          )
          .join('') +
        (R.rw ? line('on', '🎁', '事件獎勵', RWT[R.rw]) : ''),
    );
  const st = R.cards.map((id) => ({ c: CARD[id], q: cardState(CARD[id]) })),
    row = ({ c, q }) =>
      line(
        q.on || q.trig ? 'on' : 'off',
        c.i,
        `${c.n}${cl(c.id) > 1 ? ' Lv ' + cl(c.id) : ''}`,
        cardDesc(c, rk(c.id), cl(c.id)),
        q.timer > 0 ? `剩 ${Math.ceil(q.timer)} 秒` : '',
      );
  const A = st.filter((o) => o.q.on || o.q.trig),
    Z = st.filter((o) => !o.q.on && !o.q.trig);
  if (A.length) box.push('<h4>生效中</h4>' + A.map(row).join(''));
  if (Z.length) box.push('<h4>還沒生效</h4>' + Z.map(row).join(''));
  $('fxList').innerHTML = tr(box.join(''));
  $('fxP').style.display = 'flex';
  $('fxP').firstElementChild.scrollTop = 0;
}
$('fxBar').onclick = () => {
  unlockAudio();
  openFx();
};
function hud() {
  drawMarks();
  drawFx();
  {
    const b = $('emBtn'),
      on = !onTitle && inTrouble(),
      d = on ? 'block' : 'none';
    if (b.style.display !== d) b.style.display = d;
    if (on) {
      txt(b, `緊急處理　$${emCost()}`);
      b.disabled = S.money < emCost();
    }
  }
  const R = S.run;
  $('day').style.display = R ? 'block' : 'none';
  $('boss').style.display = bossOn() && kingZ >= bossZone.z ? 'block' : 'none';
  if (!R) return;
  const t = Math.ceil(R.t);
  txt(
    $('dayT'),
    `第 ${R.day}${R.day > 7 ? '' : '/7'} 天　${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}` +
      `\n${R.push ? '加碼 ' : ''}$${R.earned}／$${R.target}` +
      (capped() && !R.push ? '\n目標已達上限（最佳單日的 60%）' : '') +
      `\n設備位 ${used()}/${slots()}`,
  );
  $('dayT').style.whiteSpace = 'pre-line';
  $('dayB').style.width = Math.min(100, (R.earned / R.target) * 100) + '%';
  $('dayB').style.background = R.earned >= R.target ? '#22c55e' : '#fb923c';
  $('bossB').style.width = (R.bossHp / (R.bossMax || 500)) * 100 + '%';
}
/* 買得起的設備如果在畫面外，標籤停在邊緣提示方向 */
function edge2(el) {
  if (el.style.display !== 'none' || !el._x) return;
  el.style.display = '';
  if (!el._w) el._w = el.offsetWidth / 2 + 6;
  moveLab(el, Math.min(innerWidth - el._w, Math.max(el._w, el._x)), el._y);
}
const moveLab = (el, x, y) => {
  x = Math.round(x * 2) / 2;
  y = Math.round(y * 2) / 2;
  if (el._px !== x || el._py !== y) {
    el._px = x;
    el._py = y;
    el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
  }
};
const pv = V(0, 0, 0);
function place(el, p, y) {
  const v = pv.set(p.x, y, p.z).project(camera),
    x = ((v.x + 1) / 2) * innerWidth,
    yy = ((1 - v.y) / 2) * innerHeight,
    inY = v.z < 1 && yy > 70 && yy < innerHeight - 70;
  el._x = inY ? x : 0;
  el._y = yy;
  const show = inY && x > -24 && x < innerWidth + 24,
    d = show ? '' : 'none';
  if (el.style.display !== d) el.style.display = d;
  if (!show) return;
  if (!el._w) el._w = el.offsetWidth / 2 + 6;
  moveLab(el, Math.min(innerWidth - el._w, Math.max(el._w, x)), yy);
}
