/* 事件從袋子抽，抽完才重洗，不會連續重複 */
function rollEvent(day) {
  const R = S.run;
  if (day % 7 === 0) return ['boss'];
  if (day === 1) return [];
  const out = [];
  for (let i = 0; i < (R.lv >= 5 ? 2 : 1); i++) {
    if (!R.bag.length)
      R.bag = ['storm', 'seal', 'jam', 'rush']
        .concat(R.lv < 2 ? ['none'] : [])
        .map((k) => [Math.random(), k])
        .sort((a, b) => a[0] - b[0])
        .map((k) => k[1]);
    const q = R.bag.pop();
    if (q !== 'none' && !out.includes(q)) out.push(q);
  }
  return out;
}
const used2 = () => DEV.filter((k) => S.own[k]).length;
function startDay() {
  const R = S.run;
  R.em = 0;
  kingHit = wentCold = false;
  R.ev = R.next;
  R.next = [];
  R.t = dayLen();
  R.earned = 0;
  R.heat = 1;
  R.push = 0;
  R.picks = 0;
  R.cb = 0;
  R.target = goal();
  R.phase = 'play';
  if (R.ev.includes('boss'))
    R.bossHp = R.bossMax = Math.round(
      Math.min(1300, 500 * (R.lv >= 6 ? 1.3 : 1) * (1 + (R.lv - 1) * 0.07) * (1 + Math.floor((R.day - 1) / 7) * 0.3)),
    );
  R.strike = false;
  recalc();
  if (R.trap) {
    R.bossHp = Math.round(R.bossHp * 0.6);
    R.trap = false;
  }
  if (has('wage')) {
    const w = Math.round((goal() * cardV('wage')) / 100);
    if (S.money >= w) S.money -= w;
    else {
      R.strike = true;
      setTimeout(() => toast('薪水付不出來', '助手今天罷工'), 2700);
    }
  }
  seals.forEach((q) => {
    q.on = q.flee = q.sit = q.g.visible = false;
    q.t = rnd(0, 3);
  });
  brk = null;
  brkT = 5;
  stun = 0;
  slam = 5;
  workers.forEach((w) => (w.e = 1));
  if (S.carry.type === 'wood') S.carry = { type: null, n: 0 };
}
const emCost = () => Math.max(20, Math.round((goal() * 0.03 * Math.pow(1.5, S.run.em || 0) * MX.em) / 10) * 10),
  preCost = () => Math.max(50, Math.round((goal(S.run.day + 1) * 0.09 * MX.em) / 10) * 10);
const inTrouble = () =>
  !!S.run &&
  S.run.phase === 'play' &&
  (!!brk || seals.some((q) => q.on && !q.flee) || (needWood() && S.run.heat < 0.5));
function emergency() {
  if (!inTrouble() || S.money < emCost()) return;
  const c = emCost();
  S.money -= c;
  S.run.em = (S.run.em || 0) + 1;
  if (brk) {
    burst(brk.p.clone().setY(1), '#facc15', 14);
    brk = null;
    brkT = rnd(9, 13);
  }
  for (const q of seals) if (q.on) q.flee = true;
  if (needWood()) S.run.heat = 1;
  workers.forEach((w) => (w.e = 1));
  sfx('rescue');
  toast('緊急處理完成');
  bump('em');
  payout('spend');
}
$('emBtn').onclick = () => {
  unlockAudio();
  emergency();
};
addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'e' && !e.repeat && !anyModal() && !onTitle) emergency();
});
function dayIntro() {
  sfx('day');
  {
    const k = S.run.ev[0];
    if (k && k !== 'boss')
      setTimeout(() => sfx({ storm: 'storm', seal: 'evseal', jam: 'evjam', rush: 'evrush' }[k]), 900);
    else if (!k && S.run.day > 1) setTimeout(() => sfx('calm'), 900);
  }
  const R = S.run,
    e = R.ev.map((k) => EV[k]);
  if (e.length) toast(`第 ${R.day} 天　` + e.map((q) => q[0] + q[1]).join('、'), e.map((q) => q[2]).join('；'));
  else toast(`第 ${R.day} 天開店！`, '今日目標 $' + R.target);
}
function retire() {
  const R = S.run;
  R.phase = 'over';
  endSong = 'party';
  META.best = Math.max(META.best, R.total);
  saveMeta();
  save();
  flushCloud();
  sfx('win');
  sfx('cheer');
  dialog(`<h2>光榮退休！</h2><p>你在無盡營業撐到第 ${R.day} 天。<br>總營收 $${R.total}，出餐 ${S.served} 份。</p>`, [
    ['再挑戰一次', 'pill big go', () => setup(META.lv, R.kit)],
    ['回標題', 'pill big', title],
  ]);
}
const stopDrag = () => {
  drag = null;
  input.x = input.z = 0;
  stick.style.display = 'none';
};
/* 達標：收手或加碼。加碼目標依你今天的營收速度計算，快慢玩家都有壓力 */
const pace = () => S.run.earned / Math.max(5, dayLen() - S.run.t);
const pushTarget = () => Math.round((S.run.target + pace() * S.run.t * (S.run.push ? 1.35 : 1)) / 10) * 10;
function reached() {
  const R = S.run;
  R.picks = R.push + 1;
  if (R.ev.includes('boss')) {
    if (R.bossHp <= 0) endDay();
    return;
  }
  payout('goalhit');
  if (R.push) bump('push');
  else if (dayLen() - R.t <= 20 && !R.used) bump('fast');
  if (R.t <= 3) bump('clutch');
  if (R.used && R.usedDay === R.day) bump('second');
  if (R.t > 14 && R.push < 2) {
    R.phase = 'choice';
    stopDrag();
    save();
    showChoice();
    sfx('goal');
  } else if (!R.done) {
    R.done = true;
    sfx('goal');
    toast('目標達成！', `打烊後可選 ${R.picks} 張強化卡`);
  }
}
function showChoice() {
  const R = S.run,
    p = R.picks;
  dialog(
    `<h2>${R.push ? '加碼成功！' : '今天達標了！'}</h2><p>還剩 ${Math.ceil(R.t)} 秒，目前可選 <b>${p} 張</b>強化卡</p>`,
    [
      [
        `加碼到 $${pushTarget()}<span class="sub">成功拿 ${p + 1} 張卡、抽到高等級的機率提高；失敗 1 張都沒有</span>`,
        'pill big go',
        pushOn,
      ],
      [`收下，繼續營業<span class="sub">確定拿 ${p} 張卡，剩下時間賺錢買設備</span>`, 'pill big sky', keepOpen],
      ['直接打烊', 'pill big', endDay],
    ],
  );
}
function keepOpen() {
  const R = S.run;
  R.done = true;
  R.phase = 'play';
  save();
  closeAll();
}
function pushOn() {
  const R = S.run;
  R.target = pushTarget();
  R.push++;
  R.picks = 0;
  R.phase = 'play';
  save();
  closeAll();
  sfx('raise');
  sfx('swoosh');
  toast('加碼！', '新目標 $' + R.target);
}
const bossLeft = () => S.run.ev.includes('boss') && S.run.bossHp > 0;
function endDay() {
  closeOut();
  if (
    (S.run.earned < (S.run.done ? goal() : S.run.target) || bossLeft()) &&
    S.run.t <= 0 &&
    has('second') &&
    !S.run.used
  ) {
    const R = S.run;
    R.used = true;
    R.usedDay = R.day;
    R.t = cardV('second');
    sfx('raise');
    toast('起死回生！', `多營業 ${R.t} 秒`);
    save();
    return;
  }
  const R = S.run,
    boss = R.ev.includes('boss'),
    base = R.earned >= goal(),
    ok = base && (!boss || R.bossHp <= 0);
  R.total += R.earned;
  if (R.day % 7) R.bestDay = Math.max(R.bestDay || 0, R.earned);
  R.done = false;
  stopDrag();
  if (ok && !(boss && R.day === 7)) {
    hi('day', R.day);
    if (R.ev.includes('storm') && !wentCold) bump('fire');
    R.phase = 'cards';
    R.int = has('bank') ? Math.min(4000, Math.round((S.money * cardV('bank')) / 100)) : 0;
    S.money += R.int;
    if (boss) R.picks = 2;
    R.od = boss ? 2 : R.push;
    R.rr = 0;
    R.next = rollEvent(R.day + 1);
    R.safe = false;
    if (R.picks > 0) roll();
    save();
    flushCloud();
    sfx('close');
    showCards();
    return;
  }
  sfx(ok ? 'win' : 'lose');
  sfx(ok ? 'cheer' : 'aww');
  endSong = ok ? 'party' : 'over';
  R.phase = 'over';
  if (ok) {
    hi('day', R.day);
    bump('win');
    hi('lvw', R.lv);
    if (has('solo')) bump('solo');
  }
  META.best = Math.max(META.best, R.total);
  let news = '';
  if (ok) {
    if (R.lv === META.lv) {
      META.lv++;
      const k = KITS.find((q) => q.lv === R.lv),
        c = CARDS.filter((q) => q.lv === R.lv);
      news = `<div class="fore"><b>解鎖難度 ${META.lv}</b>：${lvText(META.lv)}${k ? `<br>新店主：${k.i} ${k.n}` : ''}${c.length ? `<br>新強化卡：${c.map((q) => q.i + q.n).join('、')}` : ''}</div>`;
    }
  }
  saveMeta();
  save();
  flushCloud();
  const why = !base ? `今日營收 $${R.earned}，差 $${goal() - R.earned} 達標。` : '魚王還在輸送帶上，沒能打倒牠。';
  const b = [
    ['再挑戰一次', 'pill big go', () => setup(ok ? META.lv : R.lv, R.kit)],
    ['回標題', 'pill big', title],
  ];
  if (ok)
    b.unshift([
      '無盡營業：繼續這一輪',
      'pill big sky',
      () => {
        R.phase = 'cards';
        R.picks = 2;
        R.od = 2;
        R.rr = 0;
        R.next = rollEvent(8);
        roll();
        save();
        showCards();
      },
    ]);
  dialog(
    (ok ? `<h2>挑戰成功！</h2><p>難度 ${R.lv}：你撐過 7 天，還打倒了魚王。` : `<h2>第 ${R.day} 天打烊</h2><p>${why}`) +
      `<br>總營收 $${R.total}，出餐 ${S.served} 份。</p>${news}`,
    b,
  );
}
/* 每次抽卡出現「已有卡片的更高稀有度」的機率 */
const UPODDS = 0.25;
function roll() {
  const R = S.run;
  R.seen = false;
  const list = CARDS.map((c) => Object.assign({ q: rollRar() }, c))
    .filter(
      (c) =>
        c.lv < META.lv &&
        (!R.cards.includes(c.id) || (c.id !== 'loan' && c.q > rk(c.id))) &&
        !(c.id === 'wage' && has('solo')) &&
        !(c.id === 'solo' && has('wage')) &&
        !(c.id === 'wage' && !workers.some((w) => S.own[w.id])) &&
        !(c.id === 'light' && has('big')) &&
        !(c.id === 'big' && has('light')) &&
        !(['chef', 'vip', 'meal', 'dock'].includes(c.id) && !S.own.grill) &&
        !(c.id === 'second' && R.used) &&
        !dead(c),
    )
    .map((c) => [
      Math.random() +
        (R.cards.includes(c.id) ? 0.35 : 0) -
        (R.cards.some((id) => id !== c.id && rel(PAIR, tagsOf(c), tagsOf(CARD[id]))) ? 0.12 : 0),
      c,
    ])
    .sort((a, b) => a[0] - b[0]);
  /* 已有的卡排在後面，靠排序幾乎輪不到，所以另外給機率換掉第三張 */
  const three = list.slice(0, 3),
    up = list.find((q) => R.cards.includes(q[1].id));
  if (up && !three.includes(up) && Math.random() < UPODDS) three[2] = up;
  R.offer = three.map((c) => ({ id: c[1].id, r: c[1].q })).sort((a, b) => a.r - b.r);
}
const rrCost = () => Math.round(200 * S.run.day * (S.run.rr + 1) * (has('luck') ? 1 - cardV('luck', 1) / 100 : 1));
function showCards() {
  const R = S.run,
    f =
      R.next.map((k) => `${EV[k][0]} ${EV[k][1]}：${EV[k][2]}`).join('<br>') ||
      (R.safe ? '已花錢消災，明天平安無事' : '平靜的一天，沒有事件');
  recalc();
  const go = () => {
      R.day++;
      startDay();
      payout('open');
      save();
      closeAll();
      dayIntro();
    },
    pickable = R.picks > 0 && R.offer.length;
  const b = pickable ? [] : [['開始第 ' + (R.day + 1) + ' 天', 'pill big go', go]];
  if (pickable && S.money >= rrCost())
    b.push([
      `<span data-rr></span>重抽　$${rrCost()}`,
      'pill big',
      () => {
        S.money -= rrCost();
        R.rr++;
        sfx('shuffle');
        roll();
        save();
        showCards();
      },
    ]);
  if (R.next.length && S.money >= preCost() && !R.trap) {
    const c = preCost(),
      bs = R.next.includes('boss');
    b.push([
      bs
        ? `請獵魚隊幫忙　$${c}<span class="sub">魚王體力 −40%</span>`
        : `花錢消災　$${c}<span class="sub">取消明天的事件</span>`,
      'pill big',
      () => {
        S.money -= c;
        if (bs) R.trap = true;
        else {
          R.next = [];
          R.safe = true;
        }
        bump('em');
        sfx('ward');
        const u = S.run.cards.reduce((n, id) => n + (CARD[id]?.t === 'spend' ? cardV(id) : 0), 0);
        S.money += u * 10;
        save();
        showCards();
      },
    ]);
  }
  if (R.day >= 7) b.push(['見好就收<span class="sub">結束這一輪並保留成績</span>', 'pill big', retire]);
  dialog(
    `<h2>第 ${R.day} 天打烊</h2><p>營收 $${R.earned}${R.picks > 0 ? `<br>還可以選 <b>${R.picks} 張</b>` : R.push && R.earned < R.target ? '<br>加碼失敗，今天沒有強化卡' : ''}${R.int ? `<br>利息 +$${R.int}` : ''}</p>${pickable ? '<div id="deck"></div><p class="odds">' + (([a, b, c, d]) => `普通 ${a}%・稀有 ${b}%・史詩 ${c}%・傳說 ${d}%`)(odds()) + '</p>' : ''}<div class="fore"><b>明天預報</b><br>${f}${R.trap ? '<br>獵魚隊已出動：魚王體力 −40%' : ''}</div>`,
    b,
  );
  if (pickable) dealCards();
}
const wait = (ms) => new Promise((f) => setTimeout(f, ms)),
  calmUI = matchMedia('(prefers-reduced-motion:reduce)');
/* 抽卡：蓋牌發出 → 由低到高逐張翻開；史詩以上先蓄力，傳說有全螢幕演出 */
async function dealCards() {
  const R = S.run,
    deck = $('deck');
  R.offer = R.offer.map((o) => (typeof o === 'string' ? { id: o, r: 1 } : o));
  let skip = !!R.seen || calmUI.matches,
    busy = true;
  const els = R.offer.map((o, i) => {
    const c = CARD[o.id],
      e = document.createElement('button'),
      up = R.cards.includes(o.id);
    e.className = 'draw rr' + o.r;
    e.dataset.k = i + 1;
    e.style.setProperty('--i', skip ? 0 : i);
    e.innerHTML = tr(
      `<span class="in"><span class="ft"><span>${c.i}</span><b>${c.n}</b><u style="text-decoration:none">${up ? '<em class="up">升級</em>' : ''}<em>${RAR[o.r]}</em></u><i>${cardDesc(c, o.r, up ? cl(c.id) : 1)}</i>${((q) => (q ? `<span class="tip ${q[0]}">${q[1]}${tr(`與「${CARD[q[2]].n}」${q[0] === 'bad' ? '相剋' : '相配'}`)}</span>` : ''))(relation(c))}</span><span class="bk">🐟</span></span>`,
    );
    e.onclick = () => {
      if (busy) {
        skip = true;
        return;
      }
      busy = true;
      els.forEach((q) => q.classList.add(q === e ? 'chosen' : 'gone'));
      sfx('get', o.r);
      setTimeout(
        () => {
          if (S.run === R && R.phase === 'cards') pick(o);
        },
        calmUI.matches ? 0 : 620,
      );
    };
    deck.appendChild(e);
    return e;
  });
  const rest = async (ms) => {
    const end = performance.now() + ms;
    while (performance.now() < end && !skip) await wait(30);
  };
  if (!skip) {
    sfx('deal');
    await rest(620);
  }
  for (let i = 0; i < els.length; i++) {
    if (!deck.isConnected) return;
    const q = R.offer[i].r;
    if (!skip && q >= 2) {
      els[i].classList.add('charge');
      sfx('charge', q);
      await rest(q === 3 ? 1150 : 650);
      els[i].classList.remove('charge');
    }
    if (!deck.isConnected) return;
    els[i].classList.add('open');
    if (!R.seen) {
      if (!skip || q >= 2 || i === els.length - 1) {
        sfx('flip');
        sfx('reveal', q);
      }
      if (q === 3) bump('leg');
      if (q === 3) legend();
    }
    await rest(q === 3 ? 1000 : q === 2 ? 520 : 330);
  }
  R.seen = true;
  save();
  busy = false;
}
function legend() {
  if (calmUI.matches) return;
  const f = $('fx');
  f.innerHTML = '';
  for (let i = 0; i < 34; i++) {
    const e = document.createElement('i'),
      a = Math.random() * 6.28,
      d = rnd(120, 420);
    e.style.cssText = `background:${['#f59e0b', '#fde047', '#fb7185', '#38bdf8', '#a3e635'][i % 5]};--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d + 140}px;--r:${rnd(-700, 700)}deg`;
    f.appendChild(e);
  }
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  if (CFG.shake) {
    $('dlg').classList.add('quake');
    setTimeout(() => $('dlg').classList.remove('quake'), 450);
  }
  clearTimeout(f._t);
  f._t = setTimeout(() => f.classList.remove('on'), 2400);
}
function pick(o) {
  const R = S.run,
    id = o.id || o,
    q = o.r ?? 1,
    own = R.cards.includes(id);
  R.rar = Object.assign({}, R.rar, { [id]: q });
  if (!own) R.cards.push(id);
  META.col = Object.assign({}, META.col, { [id]: Math.max(q, META.col?.[id] ?? 0) });
  saveMeta();
  hi('cards', Object.keys(META.col).length);
  R.picks--;
  if (id === 'loan') S.money += cardV('loan');
  let back = 0;
  if (id === 'solo')
    for (const p of pads)
      if (STAFF.includes(p.id) && S.own[p.id]) {
        back += cost(p);
        removeDev(p, cost(p));
      }
  if (R.picks > 0) {
    roll();
    save();
    showCards();
    return;
  }
  R.day++;
  startDay();
  payout('open');
  save();
  closeAll();
  dayIntro();
  if (back) setTimeout(() => toast('一人廚房開張', `助手的錢全額退回 +$${back}`), 2700);
}
