/* ---------- 明天二選一 ----------
   事件從袋子尾端抽，抽到的不放回；沒被選中的放回最前面，最晚才會再出現 */
function drawEvents(n, skip = []) {
  const R = S.run,
    out = [],
    ok = (k) =>
      EV[k] &&
      k !== 'boss' &&
      !skip.includes(k) &&
      !out.includes(k) &&
      (!EVOK[k] || EVOK[k]()) &&
      !EVBAN.some((b) => b.includes(k) && b.some((q) => out.includes(q)));
  /* 盡量避開今天的事件，真的沒得選才重複 */
  const last = (f) => R.bag.map(f).lastIndexOf(true),
    fresh1 = (k) => ok(k) && !R.ev.includes(k);
  while (out.length < n) {
    let i = last(fresh1);
    if (i < 0) {
      /* 補齊袋子裡缺的事件；還沒輪到的留在尾端，先被抽到 */
      const more = Object.keys(EV)
        .filter((k) => k !== 'boss' && !R.bag.includes(k))
        .map((k) => [Math.random(), k])
        .sort((a, b) => a[0] - b[0])
        .map((k) => k[1]);
      R.bag = more.concat(R.bag);
      i = last(fresh1);
      if (i < 0) i = last(ok);
      if (i < 0) break;
    }
    out.push(R.bag.splice(i, 1)[0]);
  }
  return out;
}
/* 難度 1 前兩次可以選平穩；之後兩個選項都有事件，獎勵各不相同 */
const CALMMAX = 2;
function makeRoad(day) {
  const R = S.run;
  if (day % 7 === 0) return [];
  const n = R.lv >= 5 ? 2 : 1,
    rw = Math.random() < 0.5 ? ['card', 'rare'] : ['rare', 'card'];
  if (R.lv < 2 && (R.calm || 0) < CALMMAX)
    return [
      { ev: [], rw: '' },
      { ev: drawEvents(n), rw: rw[0] },
    ];
  const a = drawEvents(n);
  return [
    { ev: a, rw: rw[0] },
    { ev: drawEvents(n, a), rw: rw[1] },
  ];
}
function planDay(day) {
  const R = S.run;
  R.next = day % 7 === 0 ? ['boss'] : [];
  R.nextRw = '';
  R.road = makeRoad(day);
}
function takeRoad(i) {
  const R = S.run,
    o = R.road[i];
  R.road.forEach((q, k) => {
    if (k !== i) R.bag.unshift(...q.ev.filter((e) => !R.bag.includes(e)));
  });
  R.next = o.ev;
  R.nextRw = o.rw;
  if (!o.ev.length) R.calm = (R.calm || 0) + 1;
  R.road = [];
}
/* 打烊時發獎勵；picks 是 0 代表加碼失敗，獎勵一起失去 */
function grantReward() {
  const R = S.run;
  if (R.picks > 0) {
    if (R.rw === 'card') R.picks++;
    if (R.rw === 'rare') R.od++;
  }
  R.rw = '';
}
const roadBack = () => {
  for (const q of S.run.road) S.run.bag.unshift(...q.ev.filter((e) => !S.run.bag.includes(e)));
};
function cancelRoad() {
  const R = S.run;
  roadBack();
  R.next = [];
  R.nextRw = '';
  R.road = [];
}
/* 選項是在選卡前排好的，選完卡可能就不成立了（例如一人廚房沒有助手，停電只剩好處），這時換成別的 */
function fixRoad() {
  const R = S.run;
  R.road.forEach((o, i) => {
    if (o.ev.every((k) => !EVOK[k] || EVOK[k]())) return;
    const old = o.ev;
    o.ev = drawEvents(
      old.length,
      R.road.flatMap((q, k) => (k === i ? [] : q.ev)),
    );
    R.bag.unshift(...old.filter((k) => !R.bag.includes(k) && !o.ev.includes(k)));
  });
}
const RWT = { card: '達標：多 1 張卡', rare: '達標：稀有度機率提高' };
/* 打烊後可選的張數，含今天的事件獎勵 */
const picksWith = (n) => n + (n > 0 && S.run.rw === 'card' ? 1 : 0);
const roadName = (o) => (o.ev.length ? o.ev.map((k) => `${EV[k][0]} ${EV[k][1]}`).join('＋') : '☀️ 平穩');
const roadLines = () => S.run.road.map((o) => `<b>${roadName(o)}</b>${o.rw ? `<br>${RWT[o.rw]}` : ''}`).join('<br>');
function showRoad() {
  const R = S.run;
  fixRoad();
  save();
  /* 擋掉連點：選過一次後 road 就清空了；剛打開的 0.4 秒內不收，避免點卡片的第二下落在選項上 */
  const opened = performance.now();
  const once = (fn) => () => {
      if (!R.road.length || S.run !== R || performance.now() - opened < 400) return;
      fn();
      nextDay();
    },
    b = R.road.map((o, i) => [
      `<b>${roadName(o)}</b>` +
        (o.ev.length
          ? o.ev.map((k) => `<span class="sub">${EV[k][2]}</span>`).join('')
          : '<span class="sub">沒有事件，也沒有額外獎勵</span>') +
        (o.rw ? `<em>${RWT[o.rw]}</em>` : ''),
      'pill big road',
      once(() => takeRoad(i)),
    ]),
    c = preCost();
  if (R.road.every((o) => o.ev.length) && S.money >= c)
    b.push([
      `花錢消災　$${c}<span class="sub">明天沒有事件，也沒有獎勵</span>`,
      'pill big',
      once(() => {
        payWard(c);
        cancelRoad();
      }),
    ]);
  if (R.day >= 7) b.push(['見好就收<span class="sub">結束這一輪並保留成績</span>', 'pill big', retire]);
  dialog(
    `<h2>明天想怎麼開店？</h2><p>第 ${R.day} 天打烊<br>營收 $${R.earned}${R.int ? `<br>利息 +$${R.int}` : ''}${R.push && R.earned < R.target ? '<br>加碼失敗，今天沒有強化卡' : ''}</p>`,
    b,
  );
}
