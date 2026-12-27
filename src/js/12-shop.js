/* 商店 */
const SHOP = {
  speed: ['移動速度 +8%', 150, 6],
  bag: ['背包容量 +4', 200, 8],
  price: ['售價 +15%', 300, 15],
  train: ['員工訓練', 0, 3],
};
const TRAIN = [500, 1500, 4000],
  TRAINT = [
    'Lv 1：搬滿才走；自己的工作塞住時去支援別條線',
    'Lv 2：櫃台會囤貨，等批量、尖峰或加成時段再開賣',
    'Lv 3：自動修理、趕海豹、添柴，但比你慢',
  ];
const price = (k) =>
  k === 'train'
    ? Math.round((TRAIN[Math.min(2, S.lv.train || 0)] * (S.run ? MX.off : 1)) / 10) * 10
    : Math.round(SHOP[k][1] * Math.pow(1.7, S.lv[k]));
function removeDev(p, refund) {
  S.money += refund;
  delete S.own[p.id];
  delete S.paid[p.id];
  delete S.dv[p.id];
  const w = workers.find((w) => w.id === p.id);
  if (w) {
    w.n = 0;
    w.go = 0;
  }
  if (p.id === 'grill') {
    for (const q of pads) if (['angler', 'server'].includes(q.id) && S.own[q.id]) removeDev(q, (cost(q) / 2) | 0);
    order = null;
    if (brk && brk.k === 'grill') brk = null;
    if (['tuna', 'steak'].includes(S.carry.type)) S.carry = { type: null, n: 0 };
  }
}
const shopCan = () =>
  pads.some((p) => DVTXT[p.id] && S.own[p.id] && (S.dv[p.id] || 1) < DVMAX && S.money >= dvCost(p)) ||
  Object.keys(SHOP).some((k) => S.lv[k] < SHOP[k][2] && S.money >= price(k)) ||
  (!!S.run && slots() < need() && S.money >= slotCost()) ||
  (!!S.run && S.run.cards.some((id) => canUp(CARD[id]) && cl(id) < CLMAX && S.money >= cardCost(id)));
let shopTab = 0;
const cardCost = (id) =>
  Math.round(
    (170 * (rk(id) + 1) * Math.pow(2, cl(id) - 1) * (has('thrift') ? 1 - cardV('thrift') / 100 : 1) * MX.off) / 10,
  ) * 10;
function renderShop() {
  recalc();
  if (shopTab === 2 && !S.run) shopTab = 0;
  const tabs = $('shopTabs');
  tabs.innerHTML = '';
  ['設備', '店主', '卡片'].forEach((t, i) => {
    if (i === 2 && !S.run) return;
    const b = document.createElement('button');
    b.textContent = tr(t);
    b.setAttribute('aria-pressed', shopTab === i);
    b.onclick = () => {
      shopTab = i;
      sfx('click');
      renderShop();
      $('shop').firstElementChild.scrollTop = $('shopList').scrollTop = 0;
    };
    tabs.appendChild(b);
  });
  const box = $('shopList'),
    top = box.parentNode.scrollTop,
    top2 = box.scrollTop;
  box.innerHTML = '';
  const el = (t, cls, q, par = box) => {
    const e = document.createElement(t);
    e.className = cls;
    e.textContent = tr(q);
    par.appendChild(e);
    return e;
  };
  const act = (b, ok, fn, snd = 'upgrade') => {
    b.disabled = !ok;
    b.onclick = () => {
      fn();
      sfx(snd);
      save();
      renderShop();
    };
  };
  el(
    'p',
    'sub',
    S.run && slots() >= need()
      ? `$${S.money}　設備位 ${used()}/${slots()}・全部都放得下了`
      : `$${S.money}` + (S.run ? `　設備位 ${used()}/${slots()}` : ''),
  );
  if (shopTab === 0 && S.run && slots() < need())
    act(el('button', 'pill big buy', `加開 1 格設備位　$${slotCost()}`), S.money >= slotCost(), () => {
      S.money -= slotCost();
      S.sx++;
    });
  const row = (name, desc) => {
    const d = el('div', 'dev', '');
    el('b', '', name, d);
    if (desc) el('span', '', desc, d);
    return el('div', 'btns', '', d);
  };
  if (shopTab === 0) {
    const mine = pads.filter((p) => DVTXT[p.id] && S.own[p.id]);
    if (!mine.length) el('p', 'sub', '還沒有設備，存夠錢後停在黃框上購買');
    for (const p of mine) {
      const lv = S.dv[p.id] || 1,
        max = lv >= DVMAX,
        b = row(`${p.name} Lv ${lv}`, DVTXT[p.id]),
        c = dvCost(p);
      act(el('button', '', max ? '已滿級' : `強化　$${c}`, b), !max && S.money >= c, () => {
        S.money -= c;
        S.dv[p.id] = lv + 1;
        hi('dvl', lv + 1);
      });
      if (S.run && !(p.id === 'grill' && kit('fisher')) && !(p.id === 'saw2' && S.own.saw3)) {
        const back = (cost(p) / 2) | 0;
        act(el('button', 'rm', `拆除　+$${back}`, b), true, () => removeDev(p, back), 'remove');
      }
    }
  }
  if (shopTab === 1)
    for (const k of ['train', 'speed', 'bag', 'price']) {
      const max = S.lv[k] >= SHOP[k][2],
        c = price(k),
        b = row(`${SHOP[k][0]}（Lv ${S.lv[k]}）`, k === 'train' ? (max ? '全部學會了' : TRAINT[S.lv.train]) : '');
      act(el('button', '', max ? '已滿級' : `強化　$${c}`, b), !max && S.money >= c, () => {
        S.money -= c;
        S.lv[k]++;
        if (k === 'train') hi('train', S.lv.train);
      });
      if (k === 'train' && S.lv.train >= 2)
        act(
          el('button', 'rm', S.noHold ? '囤貨：關' : '囤貨：開', b),
          true,
          () => {
            S.noHold = !S.noHold;
          },
          'click',
        );
    }
  if (shopTab === 2) {
    if (!S.run.cards.length) el('p', 'sub', '還沒有強化卡');
    for (const id of S.run.cards) {
      const c = CARD[id],
        L = cl(id),
        ok = canUp(c),
        max = L >= CLMAX,
        q = cardCost(id),
        b = row(`${c.i} ${c.n} Lv ${L}`, cardDesc(c, rk(id), L));
      b.parentNode.style.borderColor = ['#8a93a6', '#2f9be0', '#a04df0', '#f59e0b'][rk(id)];
      act(
        el('button', '', !ok ? '這張不能升級' : max ? '已滿級' : `升級　$${q}`, b),
        ok && !max && S.money >= q,
        () => {
          S.money -= q;
          S.run.clv = Object.assign({}, S.run.clv, { [id]: L + 1 });
          hi('clv', L + 1);
        },
        'cardup',
      );
    }
  }
  box.parentNode.scrollTop = top;
  box.scrollTop = top2;
}
$('shopBtn').onclick = () => {
  unlockAudio();
  renderShop();
  stopDrag();
  $('toast').style.opacity = 0;
  $('shop').style.display = 'flex';
  $('shop').firstElementChild.scrollTop = $('shopList').scrollTop = 0;
};
let order = null,
  orderT = 40,
  goldT = 35;
function celebrate(title, text) {
  sfx('win');
  $('again').hidden = !S.own.tower;
  $('winTitle').textContent = tr(title);
  $('winText').textContent = tr(text);
  $('win').style.display = 'flex';
}
