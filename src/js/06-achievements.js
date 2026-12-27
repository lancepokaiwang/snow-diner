/* ---------- 成就與服裝 ----------
   META.st 是累積統計，META.ach 是已完成的成就。bump 累加、hi 取最高值，數值變動時才檢查 */
// prettier-ignore
const ACH=[
 {"id": "first", "i": "🍲", "n": "第一碗湯", "d": "賣出第一份餐點", "k": "sold", "g": 1},
 {"id": "sold1k", "i": "🧍", "n": "千客萬來", "d": "累積賣出 1,000 份", "k": "sold", "g": 1000},
 {"id": "sold10k", "i": "👥", "n": "萬人食堂", "d": "累積賣出 10,000 份", "k": "sold", "g": 10000},
 {"id": "sold50k", "i": "🏔️", "n": "雪原傳奇", "d": "累積賣出 50,000 份", "k": "sold", "g": 50000},
 {"id": "cut100", "i": "🪚", "n": "開始動刀", "d": "鋸子累積切 100 刀", "k": "cut", "g": 100},
 {"id": "cut2k", "i": "⚙️", "n": "切魚工廠", "d": "鋸子累積切 2,000 刀", "k": "cut", "g": 2000},
 {"id": "gold10", "i": "🐠", "n": "金光閃閃", "d": "切開 10 條金色大魚", "k": "gold", "g": 10},
 {"id": "e100k", "i": "💵", "n": "第一桶金", "d": "累積營收 $100,000", "k": "earn", "g": 100000},
 {"id": "e1m", "i": "💰", "n": "百萬富翁", "d": "累積營收 $1,000,000", "k": "earn", "g": 1000000},
 {"id": "carry30", "i": "🎒", "n": "小小搬運工", "d": "一次背 30 份", "k": "carry", "g": 30},
 {"id": "carry80", "i": "🗼", "n": "疊疊樂大師", "d": "一次背 80 份", "k": "carry", "g": 80},
 {"id": "pond", "i": "🌊", "n": "大漁場主人", "d": "在自由經營開張大漁場", "k": "pond", "g": 1},
 {"id": "tower", "i": "🏮", "n": "點亮燈塔", "d": "在自由經營蓋好燈塔餐廳", "k": "tower", "g": 1},
 {"id": "dev5", "i": "🔧", "n": "精益求精", "d": "把一種設備強化到滿級", "k": "dvl", "g": 5},
 {"id": "slot8", "i": "🏗️", "n": "黃金地段", "d": "同時擁有 8 種設備", "k": "dev", "g": 8},
 {"id": "day3", "i": "📅", "n": "站穩腳步", "d": "在挑戰中完成第 3 天", "k": "day", "g": 3},
 {"id": "win1", "i": "🏆", "n": "七日傳說", "d": "完成一次 7 天挑戰", "k": "win", "g": 1},
 {"id": "lv3", "i": "🥉", "n": "老練店主", "d": "通過難度 3", "k": "lvw", "g": 3},
 {"id": "lv6", "i": "🥇", "n": "極地名廚", "d": "通過難度 6", "k": "lvw", "g": 6},
 {"id": "end14", "i": "🌗", "n": "兩週不打烊", "d": "在無盡營業完成第 14 天", "k": "day", "g": 14},
 {"id": "end21", "i": "🌕", "n": "永不熄燈", "d": "在無盡營業完成第 21 天", "k": "day", "g": 21},
 {"id": "push1", "i": "📈", "n": "再來一點", "d": "加碼成功 1 次", "k": "push", "g": 1},
 {"id": "push30", "i": "🎰", "n": "貪心的代價", "d": "加碼成功 30 次", "k": "push", "g": 30},
 {"id": "fast", "i": "⚡", "n": "閃電開店", "d": "開店 20 秒內達標", "k": "fast", "g": 1},
 {"id": "clutch", "i": "⏱️", "n": "千鈞一髮", "d": "在最後 3 秒內達標", "k": "clutch", "g": 1},
 {"id": "second", "i": "🛟", "n": "絕處逢生", "d": "靠「起死回生」達標", "k": "second", "g": 1},
 {"id": "seal50", "i": "🦭", "n": "海豹剋星", "d": "趕走 50 隻海豹", "k": "seal", "g": 50},
 {"id": "fix30", "i": "🛠️", "n": "維修專家", "d": "修好 30 次故障", "k": "fix", "g": 30},
 {"id": "vip20", "i": "💎", "n": "貴賓首選", "d": "完成 20 張 VIP 訂單", "k": "vip", "g": 20},
 {"id": "fire", "i": "🔥", "n": "不滅之火", "d": "暴風雪當天達標，而且爐火沒有熄滅", "k": "fire", "g": 1},
 {"id": "king1", "i": "👑", "n": "屠王者", "d": "打倒魚王", "k": "king", "g": 1},
 {"id": "king5", "i": "🗡️", "n": "魚王的惡夢", "d": "打倒魚王 5 次", "k": "king", "g": 5},
 {"id": "nohit", "i": "🛡️", "n": "毫髮無傷", "d": "沒被震飛就打倒魚王", "k": "nohit", "g": 1},
 {"id": "col16", "i": "📖", "n": "收藏新手", "d": "收集 16 種強化卡", "k": "cards", "g": 16},
 {"id": "col32", "i": "🗂️", "n": "收藏老手", "d": "收集 40 種強化卡", "k": "cards", "g": 40},
 {"id": "col80", "i": "📚", "n": "卡片博物館", "d": "收集 80 種強化卡", "k": "cards", "g": 80},
 {"id": "col120", "i": "🏛️", "n": "卡片大全", "d": "收集全部 120 種強化卡", "k": "cards", "g": 120},
 {"id": "clv5", "i": "🔺", "n": "爐火純青", "d": "把一張強化卡升到 5 級", "k": "clv", "g": 5},
 {"id": "train", "i": "🧠", "n": "獲利王", "d": "員工訓練升到滿級", "k": "train", "g": 3},
 {"id": "em20", "i": "🧯", "n": "破財消災", "d": "使用 20 次花錢消災或緊急處理", "k": "em", "g": 20},
 {"id": "leg1", "i": "🌟", "n": "傳說降臨", "d": "翻開 1 張傳說卡", "k": "leg", "g": 1},
 {"id": "leg10", "i": "💫", "n": "傳說收藏家", "d": "翻開 10 張傳說卡", "k": "leg", "g": 10},
 {"id": "solo", "i": "🧑‍🍳", "n": "獨當一面", "d": "帶著「一人廚房」通過 7 天挑戰", "k": "solo", "g": 1},
 {"id": "combo", "i": "🎶", "n": "停不下來", "d": "連擊疊到 10 層", "k": "combo", "g": 10},
 {"id": "idle", "i": "💤", "n": "放空", "d": "站著發呆 60 秒", "k": "idle", "g": 1, "h": 1},
 {"id": "broke", "i": "🪙", "n": "身無分文", "d": "在挑戰中把錢花到剩 $0", "k": "broke", "g": 1, "h": 1},
 {"id": "lang", "i": "🌐", "n": "雙語主廚", "d": "切換過遊戲語言", "k": "lang", "g": 1, "h": 1}];
// prettier-ignore
const SKINS=[
 {id:'chef',n:'經典主廚',d:'一開始就有',o:{coat:'#f97316',hat:'#ffffff',scarf:'#dc2626',pants:'#334155',chef:true},q:0},
 {id:'winter',n:'雪地工人',d:'完成 5 個成就',o:{coat:'#2563eb',hat:'#f43f5e',scarf:'#fde047',pants:'#1e293b'},q:5},
 {id:'king',n:'魚王披風',d:'取得成就「屠王者」',o:{coat:'#be123c',hat:'#facc15',scarf:'#fff7ed',pants:'#4c0519',style:'crown',cape:'#f43f5e'},a:'king1'},
 {id:'angler',n:'老漁夫',d:'完成 12 個成就',o:{coat:'#facc15',hat:'#eab308',scarf:'#0ea5e9',pants:'#0f766e',style:'brim'},q:12},
 {id:'seal',n:'海豹裝',d:'取得成就「海豹剋星」',o:{coat:'#8d9cb6',hat:'#8d9cb6',scarf:'#38bdf8',pants:'#64748b',style:'seal'},a:'seal50'},
 {id:'night',n:'夜市老闆',d:'完成 20 個成就',o:{coat:'#27272a',hat:'#ef4444',scarf:'#ef4444',pants:'#18181b',style:'band'},q:20},
 {id:'mystic',n:'傳說大廚',d:'取得成就「傳說收藏家」',o:{coat:'#9333ea',hat:'#e9d5ff',scarf:'#fbbf24',pants:'#3b0764',chef:true,cape:'#c084fc'},a:'leg10'},
 {id:'gold',n:'黃金主廚',d:'完成 32 個成就',o:{coat:'#fbbf24',hat:'#fde68a',scarf:'#fffbeb',pants:'#92400e',chef:true,cape:'#fef3c7'},q:32}];
const byStat = {};
for (const a of ACH) (byStat[a.k] || (byStat[a.k] = [])).push(a);
let metaDirty = false,
  popQ = [],
  popping = false,
  hush = false;
const achN = () => Object.keys(META.ach || {}).length,
  skinOK = (k) => (k.a ? !!META.ach?.[k.a] : achN() >= k.q);
function bump(k, n = 1, force) {
  if (onTitle && !force) return;
  const st = META.st || (META.st = {});
  st[k] = (st[k] || 0) + n;
  metaDirty = true;
  checkAch(k);
}
function hi(k, v) {
  const st = META.st || (META.st = {});
  if (!(v > (st[k] || 0))) return;
  st[k] = v;
  metaDirty = true;
  checkAch(k);
}
function checkAch(k) {
  for (const a of byStat[k] || [])
    if (!META.ach?.[a.id] && META.st[k] >= a.g) {
      const had = SKINS.filter(skinOK);
      META.ach = Object.assign({}, META.ach, { [a.id]: 1 });
      if (!hush) {
        popQ.push([a.i, '成就達成！', a.n, a.d]);
        for (const q of SKINS)
          if (skinOK(q) && !had.includes(q)) popQ.push(['👕', '新服裝！', q.n, '到「成就」頁更換']);
      }
      saveMeta();
    }
  if (popQ.length) popNext();
}
function popNext() {
  if (popping || !popQ.length) return;
  popping = true;
  const [i, t, n, d] = popQ.shift(),
    e = $('achPop');
  e.innerHTML = `<span>${i}</span><small>${tr(t)}</small><b>${tr(n)}</b><i>${tr(d)}</i>`;
  e.classList.add('on');
  sfx('ach');
  setTimeout(() => {
    e.classList.remove('on');
    setTimeout(() => {
      popping = false;
      popNext();
    }, 420);
  }, 2700);
}
/* 依舊存檔補發 */
function backfill() {
  const n = achN();
  hush = true;
  const f = read(KEY);
  if (META.lv > 1) {
    hi('lvw', META.lv - 1);
    hi('win', 1);
    hi('king', 1);
    hi('day', 7);
  }
  hi('cards', Object.keys(META.col || {}).length);
  hi('leg', Object.values(META.col || {}).filter((q) => q === 3).length);
  if (f) {
    hi('sold', Math.round(f.served || 0));
    if (f.own?.pond) hi('pond', 1);
    if (f.own?.tower) hi('tower', 1);
    hi('dev', DEV.filter((k) => f.own?.[k]).length);
    hi('dvl', Math.max(0, ...Object.values(f.dv || {})));
  }
  hush = false;
  const m = achN() - n;
  if (m > 0) toast(`依照過去的紀錄，補發 ${m} 個成就`);
}
let worn = 'chef';
function dress() {
  const k = SKINS.find((q) => q.id === META.skin && skinOK(q)) || SKINS[0];
  if (k.id === worn) return;
  worn = k.id;
  const p = person(k.o);
  scene.remove(p);
  const old = hero.children.find((c) => c !== back);
  hero.remove(old);
  old.traverse((m) => m.geometry?.dispose());
  hero.add(p.children[0]);
  Object.assign(hero.userData, p.userData);
}
let achTab = 0;
function openAch() {
  closeAll();
  renderAch();
  $('ach').style.display = 'flex';
  $('ach').firstElementChild.scrollTop = $('achList').scrollTop = 0;
}
function renderAch() {
  const seg = $('achTabs');
  seg.innerHTML = '';
  ['成就', '服裝'].forEach((t, i) => {
    const b = document.createElement('button');
    b.textContent = tr(t);
    b.setAttribute('aria-pressed', achTab === i);
    b.onclick = () => {
      achTab = i;
      renderAch();
    };
    seg.appendChild(b);
  });
  const box = $('achList'),
    fmt = (n) => Math.floor(n).toLocaleString('en-US');
  box.innerHTML = '';
  if (!achTab) {
    $('achN').textContent = tr(`已完成 ${achN()}/${ACH.length}`);
    const st = META.st || {},
      rows = ACH.map((a) => ({ a, done: !!META.ach?.[a.id], v: Math.min(a.g, st[a.k] || 0) }));
    rows.sort((x, y) => x.done - y.done || (x.a.h || 0) - (y.a.h || 0) || y.v / y.a.g - x.v / x.a.g);
    box.innerHTML = rows
      .map(({ a, done, v }) => {
        const hid = a.h && !done;
        return `<div class="bk1 ach ${done ? 'done' : ''}"><span>${hid ? '❔' : a.i}</span><b>${tr(hid ? '？？？' : a.n)}</b><i style="font-style:normal">${tr(hid ? '隱藏成就，自己發現吧' : a.d)}</i>${done || hid || a.g === 1 ? '' : `<div class="bar"><i style="width:${(v / a.g) * 100}%"></i></div><small>${fmt(v)} / ${fmt(a.g)}</small>`}</div>`;
      })
      .join('');
  } else {
    $('achN').textContent = tr('服裝只改變外觀，不影響能力');
    for (const k of SKINS) {
      const ok = skinOK(k),
        on = (SKINS.find((q) => q.id === META.skin && skinOK(q)) || SKINS[0]).id === k.id,
        d = document.createElement('div');
      d.className = 'dev';
      d.style.gridTemplateColumns = 'auto 1fr auto';
      d.innerHTML = `<div class="sw" style="${ok ? '' : 'filter:grayscale(.8) opacity(.5)'}">${[k.o.hat, k.o.coat, k.o.scarf].map((c) => `<i style="background:${c}"></i>`).join('')}</div><b style="grid-column:2">${tr(k.n)}</b><span style="grid-column:2">${tr(k.d)}</span><div class="btns" style="grid-column:3"><button style="min-width:74px" ${ok && !on ? '' : 'disabled'}>${ok ? tr(on ? '穿著中' : '穿上') : '🔒'}</button></div>`;
      d.querySelector('button').onclick = () => {
        META.skin = k.id;
        saveMeta();
        dress();
        sfx('wear');
        renderAch();
      };
      box.appendChild(d);
    }
  }
}
const saveMeta = () => {
  metaDirty = false;
  try {
    localStorage.setItem(MKEY, JSON.stringify(META));
    touch();
  } catch (e) {}
};
try {
  const d = window.claude?.hot?.data?.S || JSON.parse(localStorage.getItem(KEY));
  if (d && d.paid) {
    S = Object.assign(fresh(), d);
    if (!S.own.tower) S.won = false;
    booted = !!window.claude?.hot?.data?.S;
  }
} catch (e) {}
window.claude?.hot?.snapshot?.(() => (onTitle ? {} : { S }));
const save = () => {
  if (onTitle) return;
  if (metaDirty) saveMeta();
  try {
    localStorage.setItem(S.run ? RKEY : KEY, JSON.stringify(S));
    touch(1);
  } catch (e) {}
};
for (const p of pads) {
  p.ring = ring(p.pos, '#facc15', '🔨');
  p.ring.visible = false;
  p.label = document.createElement('div');
  p.label.className = 'lab padl';
  document.body.appendChild(p.label);
}
const tags = [
  ['取肉', pilePos],
  ['下鍋', inZone],
  ['端湯', pickZone],
  ['上菜', sellZone],
  ['收錢', cashPos],
  ['釣魚', dockZone, 1],
  ['烤魚', grillZone, 1],
  ['取魚排', steakZone, 1],
].map(([t, p, two]) => {
  const e = document.createElement('div');
  e.className = 'lab';
  say(e, t);
  document.body.appendChild(e);
  return { e, p, two };
});
