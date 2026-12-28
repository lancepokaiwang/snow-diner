/* 桌面快捷鍵 */
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /TEXTAREA|INPUT/.test(e.target.tagName || '') || onTitle)
    return;
  const k = e.key.toLowerCase(),
    up = (id) => $(id).style.display === 'flex',
    open = anyModal();
  if (k === 'b' && (!open || up('shop'))) {
    open ? $('shop').querySelector('[data-close]').click() : $('shopBtn').click();
  } else if (k === 'tab' && (!open || up('fxP')) && S.run) {
    e.preventDefault();
    open ? $('fxP').querySelector('[data-close]').click() : openFx();
  } else if (up('dlg') && /^[1-3]$/.test(k)) document.querySelectorAll('#deck .draw, #dlgIn .road')[k - 1]?.click();
  else if (up('dlg') && k === 'r') $('dlgIn').querySelector('[data-rr]')?.parentNode.click();
});
/* Esc：關閉目前的視窗；沒有視窗時打開選單。抽卡、加碼、結算必須做選擇，所以不能用 Esc 跳過 */
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.repeat) return;
  const m = [...document.querySelectorAll('.modal')].find((q) => q.style.display === 'flex');
  if (!m) {
    if (!onTitle) $('menuBtn').click();
    return;
  }
  const b = m.querySelector('[data-close]');
  if (b) b.click();
  else if (onTitle) {
    closeAll();
    sfx('click');
  }
});
/* 設定頁 */
const OPTS = [
  ['lang', '語言', ['繁體中文', 'English'], ['zh', 'en']],
  ['music', '背景音樂', ['關', '小', '大']],
  ['sound', '音效', ['關', '小', '大']],
  ['stick', '搖桿範圍', ['緊', '標準', '寬']],
  ['cam', '鏡頭距離', ['近', '標準', '遠']],
  ['gfx', '畫質', ['自動', '高', '省電']],
  ['shake', '畫面震動', ['關', '開']],
];
function renderSettings() {
  const box = $('setList');
  box.innerHTML = '';
  for (const [k, name, labels, vals] of OPTS) {
    const w = document.createElement('div');
    w.className = 'set';
    const n = document.createElement('span');
    n.textContent = tr(name);
    const seg = document.createElement('div');
    seg.className = 'seg';
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', tr(name));
    labels.forEach((t, i) => {
      const v = vals ? vals[i] : i,
        b = document.createElement('button');
      b.textContent = k === 'lang' ? t : tr(t);
      b.setAttribute('aria-pressed', CFG[k] === v);
      b.onclick = () => {
        unlockAudio();
        if (k === 'lang') {
          setLang(v);
          return;
        }
        CFG[k] = v;
        saveCfg();
        if (k === 'gfx') applyGfx();
        if (k === 'sound' || k === 'music') {
          applyVol();
          if (k === 'sound') sfx('upgrade');
        }
        renderSettings();
      };
      seg.appendChild(b);
    });
    w.append(n, seg);
    box.appendChild(w);
  }
}
const openSettings = () => {
    unlockAudio();
    closeAll();
    say($('wipe'), '清除所有進度');
    renderSettings();
    $('settings').style.display = 'flex';
  },
  openHow = () => {
    closeAll();
    $('how').style.display = 'flex';
  };
let bookTab = 0;
function openBook() {
  closeAll();
  const bt = $('bookTabs');
  bt.innerHTML = '';
  ['全部', '已收集', '未收集'].forEach((t, i) => {
    const b = document.createElement('button');
    b.textContent = tr(t);
    b.setAttribute('aria-pressed', bookTab === i);
    b.onclick = () => {
      bookTab = i;
      openBook();
    };
    bt.appendChild(b);
  });
  const col = META.col || {},
    got = CARDS.filter((c) => c.id in col).length;
  $('bookN').innerHTML = tr(
    `已收集 ${got}/${CARDS.length}<br>各等級數值：普通／稀有／史詩／傳說<br>衝突的卡：時段折扣只算一次，兩段加成都有效；不能共存的卡不會一起出現`,
  );
  $('bookList').innerHTML = CARDS.filter((c) => !bookTab || (bookTab === 1) === c.id in col)
    .map((c) => {
      const lock = c.lv >= META.lv,
        q = col[c.id];
      let i = 0;
      const d = tr(cardDesc(c, 0)),
        all = c.v.map((v) => v.join(' / ')).join('　');
      return `<div class="bk1 ${lock ? 'lock' : 'rr' + (q ?? 0)}"><span>${c.i}</span><b>${tr(c.n)}</b><i style="font-style:normal">${d}</i><small>${lock ? tr(`通過難度 ${c.lv} 解鎖`) : `${all}　・　${tr(q === undefined ? '還沒拿過' : '最高 ' + RAR[q])}`}</small></div>`;
    })
    .join('');
  $('book').style.display = 'flex';
  $('book').firstElementChild.scrollTop = $('bookList').scrollTop = 0;
}
$('tBook').onclick = $('mBook').onclick = openBook;
$('tAch').onclick = $('mAch').onclick = openAch;
$('tSet').onclick = $('mSet').onclick = openSettings;
$('tHow').onclick = $('mHow').onclick = openHow;
$('tLang').onclick = () => setLang(CFG.lang === 'zh' ? 'en' : 'zh');
$('wipe').onclick = () => {
  if ($('wipe').dataset.zh === '清除所有進度') {
    say($('wipe'), '再按一次就會清除，無法復原');
    return;
  }
  try {
    for (const k of [KEY, RKEY, MKEY, 'snow-diner-best-v1']) localStorage.removeItem(k);
  } catch (e) {}
  META = { lv: 1, best: 0, era: Date.now() };
  memFree = null;
  try {
    localStorage.setItem(MKEY, JSON.stringify(META));
  } catch (e) {}
  takeOver();
  touch(1);
  onTitle = true;
  title();
  toast('進度已清除');
};
/* 開局設定：點一下切換 */
function setup(lv, kid) {
  const ks = KITS.filter((k) => k.lv < META.lv),
    k = ks.find((q) => q.id === kid) || ks[0],
    nk = KITS.find((q) => q.lv >= META.lv),
    nc = CARDS.filter((c) => c.lv === META.lv).length;
  dialog(
    `<h2>7 天挑戰</h2><p class="sub">${nk ? `通過難度 ${META.lv} 可解鎖店主「${nk.n}」${nc ? `和 ${nc} 張新強化卡` : ''}` : '所有店主都解鎖了'}</p>`,
    [
      [
        `難度 ${lv}${META.lv > 1 ? '　🔁' : ''}<span class="sub">目標 ×${+lvMul(lv).toFixed(2)}・${lvText(lv)}${lv > 2 ? '（含前面所有規則）' : ''}</span>`,
        'pill big',
        () => setup((lv % META.lv) + 1, k.id),
      ],
      [
        `${k.i} ${k.n}${ks.length > 1 ? '　🔁' : ''}<span class="sub">${k.d}</span>`,
        'pill big',
        () => setup(lv, ks[(ks.indexOf(k) + 1) % ks.length].id),
      ],
      [
        (() => {
          const o = read(RKEY);
          return o && o.run && o.run.phase !== 'over'
            ? `開始營業<span class="sub">會放棄進行中的第 ${o.run.day} 天</span>`
            : '開始營業';
        })(),
        'pill big go',
        () => {
          S = freshRun(lv, k.id);
          leaveTitle();
          startDay();
          save();
          dayIntro();
        },
      ],
      ['返回', 'pill big', () => (onTitle ? closeAll() : title())],
    ],
  );
}
