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
  while (out.length < n) {
    let i = R.bag.map(ok).lastIndexOf(true);
    if (i < 0) {
      /* 補齊袋子裡缺的事件；還沒輪到的留在尾端，先被抽到 */
      const more = Object.keys(EV)
        .filter((k) => k !== 'boss' && !R.bag.includes(k))
        .map((k) => [Math.random(), k])
        .sort((a, b) => a[0] - b[0])
        .map((k) => k[1]);
      R.bag = more.concat(R.bag);
      i = R.bag.map(ok).lastIndexOf(true);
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
