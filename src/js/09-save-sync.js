/* ---------- 存檔與同步 ----------
   本機永遠先存；雲端只放一份「整包存檔」。synced 記住這台最後看過的雲端版本，
   雲端版本變了而這台也有新進度時，才算衝突，由玩家選擇 */
const CK = 'snow-diner-cloud-v1';
let CL = null,
  cloud = null,
  cdoc = null,
  cState = 'connect',
  pushing = false,
  pushT = 0,
  lastPush = 0,
  told = 0,
  cloudLink = null, // 自架同步的連線物件；Claude 平台或無法使用時是 null
  known = false, // 是否成功下載過，用來分辨「雲端是空的」與「還不知道」
  again = false, // 上傳途中又遇到上傳時機
  linkGen = 0, // 連接或解除時加一，讓先前還沒回來的上傳結果作廢
  retryN = 0,
  retryT = 0;
const RETRY = [30, 120, 600];
const saveCL = () => {
  try {
    localStorage.setItem(CK, JSON.stringify(CL));
  } catch (e) {}
};
/* 外來資料只留數字、布林與短英數字串，避免壞資料進到畫面 */
function clean(x, d = 0) {
  if (x === null || typeof x === 'boolean') return x;
  if (typeof x === 'number') return Number.isFinite(x) ? x : 0;
  if (typeof x === 'string') return /^[A-Za-z0-9]{0,14}$/.test(x) ? x : null;
  if (d > 6 || typeof x !== 'object') return null;
  if (Array.isArray(x))
    return x
      .slice(0, 200)
      .map((v) => clean(v, d + 1))
      .filter((v) => v !== null);
  const o = {};
  for (const k of Object.keys(x).slice(0, 300))
    if (/^[A-Za-z0-9_]{1,16}$/.test(k) && k !== '__proto__') o[k] = clean(x[k], d + 1);
  return o;
}
const isO = (x) => !!x && typeof x === 'object' && !Array.isArray(x),
  num = (x, d) => (typeof x === 'number' ? x : d);
const rwOK = (k) => (['card', 'rare'].includes(k) ? k : '');
function vet(b) {
  b = clean(b);
  if (!isO(b) || b.v !== 1) return null;
  const okS = (q) => isO(q) && isO(q.own) && isO(q.paid) && isO(q.carry) && typeof q.money === 'number';
  if (!okS(b.free) || b.free.run) b.free = null;
  const R = b.run?.run;
  if (
    !okS(b.run) ||
    !isO(R) ||
    typeof R.day !== 'number' ||
    typeof R.t !== 'number' ||
    !KITS.some((k) => k.id === R.kit) ||
    !['play', 'choice', 'cards', 'over'].includes(R.phase)
  )
    b.run = null;
  else {
    for (const k of ['cards', 'offer', 'ev', 'next', 'bag']) if (!Array.isArray(R[k])) R[k] = [];
    R.cards = R.cards.filter((id) => CARD[id]);
    R.offer = R.offer.filter((o) => CARD[o.id || o]);
    R.ev = R.ev.filter((k) => EV[k]);
    R.next = R.next.filter((k) => EV[k]);
    R.road = (Array.isArray(R.road) ? R.road : [])
      .filter((o) => isO(o) && Array.isArray(o.ev))
      .slice(0, 2)
      .map((o) => ({ ev: o.ev.filter((k) => EV[k]), rw: rwOK(o.rw) }));
    R.rw = rwOK(R.rw);
    R.nextRw = rwOK(R.nextRw);
    R.calm = num(R.calm, 0);
    for (const k of ['rar', 'clv']) if (!isO(R[k])) R[k] = {};
  }
  const m = isO(b.meta) ? b.meta : {};
  b.meta = {
    lv: Math.max(1, num(m.lv, 1)),
    best: num(m.best, 0),
    col: isO(m.col) ? m.col : {},
    era: num(m.era, 0),
    skin: SKINS.some((k) => k.id === m.skin) ? m.skin : 'chef',
    st: {},
    ach: {},
  };
  for (const k in byStat) if (typeof m.st?.[k] === 'number') b.meta.st[k] = m.st[k];
  for (const a of ACH) if (m.ach?.[a.id]) b.meta.ach[a.id] = 1;
  b.t = num(b.t, 0);
  return b;
}
const bundle = () =>
  vet(JSON.parse(JSON.stringify({ v: 1, t: Date.now(), free: read(KEY), run: read(RKEY), meta: META })));
const hasProg = (b) =>
  !!b &&
  ((b.free && (b.free.served > 0 || Object.keys(b.free.own).length > 0)) ||
    (b.run && b.run.run.phase !== 'over') ||
    b.meta.lv > 1 ||
    b.meta.best > 0 ||
    Object.keys(b.meta.ach).length > 0);
const mergeMeta = (a, b) => {
  const ea = a.era || 0,
    eb = b.era || 0;
  if (ea !== eb) return Object.assign({ st: {}, ach: {}, col: {} }, ea > eb ? a : b);
  const st = Object.assign({}, a.st);
  for (const k in b.st || {}) st[k] = Math.max(st[k] || 0, b.st[k]);
  const col = Object.assign({}, a.col);
  for (const k in b.col || {}) if (CARD[k]) col[k] = Math.max(col[k] ?? 0, num(b.col[k], 0));
  return {
    lv: Math.max(a.lv, b.lv),
    best: Math.max(a.best, b.best),
    col,
    era: ea,
    skin: a.skin || b.skin || 'chef',
    st,
    ach: Object.assign({}, a.ach, b.ach),
  };
};
const stable = (x) =>
  Array.isArray(x)
    ? '[' + x.map(stable) + ']'
    : isO(x)
      ? '{' +
        Object.keys(x)
          .sort()
          .map((k) => k + stable(x[k])) +
        '}'
      : String(x);
const sig = (b) => {
  let h = 5381;
  for (const c of stable([b.free, b.run])) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return h;
};
/* 這台的進度已經和雲端的 c 對齊。h 是存檔的來歷（最近的存檔時間），用來認出「雲端那份是接著這台玩下去的」 */
const settle = (c) => {
  CL.synced = c.t;
  if (!cdoc?.lazy) return;
  CL.h = [...(c.h || []), c.t].slice(-100);
  cdoc.accept(c.rev);
};
const takeOver = () => {
  if (cloud && CL) settle(cloud);
  lastPush = 0;
};
function initCL() {
  CL = Object.assign({ synced: 0, dirty: false }, read(CK));
  if (!read(CK)) {
    CL.dirty = CL.play = hasProg(bundle());
    saveCL();
  }
}
function touch(play) {
  if (!CL) return;
  if (play && !CL.play) {
    CL.play = true;
    saveCL();
  }
  if (!CL.dirty) {
    CL.dirty = true;
    saveCL();
    if (cdoc?.lazy) showCloud();
  }
  if (!cdoc?.lazy) queuePush();
}
/* 自架同步只在重要節點上傳：打烊、一局結束、回標題、離開頁面 */
function flushCloud() {
  if (!cdoc?.lazy || !CL.dirty) return;
  if (pushing) again = true;
  else queuePush(0);
}
function retryCloud(fn) {
  clearTimeout(retryT);
  retryT = setTimeout(fn, cdoc?.lazy ? RETRY[Math.min(retryN++, RETRY.length - 1)] * 1000 : 30000);
}
function setCloud(q) {
  cState = q;
  showCloud();
}
function showCloud() {
  // 自架同步要等重要節點才上傳，這段期間不能說已同步
  const q = cState === 'ok' && cdoc?.lazy && CL.dirty ? 'wait' : cState;
  txt(
    $('syncS'),
    {
      ok: '雲端同步：已同步',
      wait: '雲端同步：有新進度，打烊或離開時上傳',
      busy: '雲端同步：同步中…',
      connect: '雲端同步：連線中…',
      off: '雲端同步：這裡無法使用，請用存檔碼',
      err: '雲端同步：暫時失敗，稍後會重試',
      conflict: '雲端同步：兩邊進度不同，回標題選擇',
      old: '雲端同步：請重新整理以更新遊戲',
      none: '雲端同步：尚未開始',
    }[q],
  );
  renderCloudUI();
  txt($('cloudT'), { ok: '☁️ 已同步', wait: '☁️ 等待上傳', busy: '☁️ 同步中…' }[q] || '');
}
function queuePush(ms = 1500) {
  if (!cdoc || pushT || cState === 'old') return;
  pushT = setTimeout(
    () => {
      pushT = 0;
      push();
    },
    Math.max(ms, 20000 - (Date.now() - lastPush)),
  );
}
async function push(leaving) {
  if (leaving && pushing) again = true;
  if (!cdoc || pushing || cState === 'old' || !CL.dirty || (cloud && cloud.t !== CL.synced)) return;
  const b = bundle();
  b.t = Math.max(Date.now(), (cloud?.t || 0) + 1);
  if (cdoc.lazy) {
    b.t = Math.max(b.t, CL.synced + 1);
    b.h = CL.h || [];
  }
  pushing = true;
  const pl = CL.play,
    lazy = !!cdoc.lazy,
    gen = linkGen;
  let ok = false;
  again = false;
  CL.dirty = CL.play = false;
  lastPush = Date.now();
  setCloud('busy');
  try {
    await (lazy ? cdoc.set(b, { sig: sig(b) }) : cdoc.set(b));
    if (gen !== linkGen) return;
    ok = true;
    retryN = 0;
    cloud = b;
    CL.synced = b.t;
    if (lazy) CL.h = [...b.h, b.t].slice(-100);
    CL.sig = sig(b);
    saveCL();
    setCloud('ok');
  } catch (e) {
    if (gen !== linkGen) return;
    CL.dirty = true;
    CL.play = CL.play || pl;
    saveCL();
    setCloud('err');
    if (!lazy) setTimeout(() => queuePush(), 30000);
    else if (e.status === 413) toast('存檔太大，無法同步，請改用存檔碼');
    else if (e.status !== 409 && !e.gone) retryCloud(() => queuePush());
  }
  pushing = false;
  if (CL.dirty && (!lazy || (ok && again))) queuePush();
}
/* 把一份存檔寫進本機（只在標題畫面呼叫） */
function adopt(b) {
  popQ = [];
  try {
    for (const [k, v] of [
      [KEY, b.free],
      [RKEY, b.run],
    ])
      v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k);
    META = mergeMeta(META, b.meta);
    localStorage.setItem(MKEY, JSON.stringify(META));
  } catch (e) {}
  memFree = b.free;
  titleButtons();
}
function pull(b) {
  adopt(b);
  settle(b);
  CL.sig = sig(b);
  CL.play = false;
  CL.dirty = JSON.stringify(mergeMeta(b.meta, META)) !== JSON.stringify(mergeMeta(b.meta, b.meta));
  saveCL();
  setCloud('ok');
  if (CL.dirty) queuePush();
  sfx('load');
  toast('已載入雲端進度');
}
function tellNewer() {
  if (told === cloud.t) return;
  told = cloud.t;
  toast('雲端有另一份進度，回標題可以選擇');
}
function reconcile() {
  if (pushing && cdoc?.lazy && CL.dirty) again = true;
  if (!cdoc || pushing || cState === 'connect' || cState === 'old') return;
  if (!cloud) {
    if (CL.dirty) queuePush();
    if (!cdoc.lazy || known) setCloud('ok');
    return;
  }
  if (cloud.t === CL.synced) {
    if (cloud.rev) settle(cloud);
    if (CL.dirty && (!cdoc.lazy || onTitle)) queuePush();
    if (cState !== 'err') setCloud('ok');
    return;
  }
  const mine = bundle();
  if (!CL.dirty || !CL.play || !hasProg(mine)) {
    if (onTitle) pull(cloud);
    else if (cdoc.lazy) {
      setCloud('conflict');
      tellNewer();
    }
    return;
  }
  if (CL.sig && sig(cloud) === CL.sig) {
    META = mergeMeta(META, cloud.meta);
    try {
      localStorage.setItem(MKEY, JSON.stringify(META));
    } catch (e) {}
    settle(cloud);
    saveCL();
    setCloud('ok');
    queuePush();
    return;
  }
  setCloud('conflict');
  if (onTitle) {
    if (!anyModal()) askSave(mine);
  } else tellNewer();
}
const when = (t) =>
  new Date(t).toLocaleString(CFG.lang === 'zh' ? 'zh-TW' : 'en-US', {
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const sumUp = (b) => {
  const n = Math.round(b.free?.served || 0),
    R = b.run?.run;
  return R && R.phase !== 'over'
    ? `挑戰：難度 ${R.lv} 第 ${R.day} 天・自由經營：賣出 ${n} 份`
    : `沒有進行中的挑戰・自由經營：賣出 ${n} 份`;
};
function askSave(mine) {
  const c = cloud;
  dialog('<h2>兩邊的進度不同</h2><p>這台裝置和雲端各有新的進度，要用哪一份？已解鎖的難度和卡片圖鑑會合併保留。</p>', [
    [
      `用雲端的進度<span class="sub">${tr(sumUp(c))} · ${when(c.t)}</span>`,
      'pill big sky',
      () => {
        closeAll();
        if (cloud?.t !== c.t) return reconcile(); // 詢問期間雲端又更新了，重新詢問
        pull(c);
      },
    ],
    [
      `用這台裝置的進度<span class="sub">${sumUp(mine)}</span>`,
      'pill big go',
      () => {
        closeAll();
        if (cloud?.t !== c.t) return reconcile();
        META = mergeMeta(META, c.meta);
        settle(c);
        CL.dirty = true;
        saveMeta();
        saveCL();
        lastPush = 0;
        titleButtons();
        push();
      },
    ],
  ]);
}
function onCloud(q) {
  if (q.metadata?.fromCache || pushing) return;
  const raw = q.exists ? q.data() : null;
  if (raw && raw.v > 1) {
    setCloud('old');
    return;
  }
  const b = raw ? vet(JSON.parse(JSON.stringify(raw))) : null;
  // 自架版有版本號，不靠時間判斷新舊，避免裝置時鐘不準時漏掉別台的進度
  if (b && cloud && b.t < cloud.t && !cdoc.lazy) return;
  if (b && cdoc.lazy) b.rev = q.metadata.rev;
  cloud = b;
  known = true;
  retryN = 0;
  // 這份是自己先前送出、只是沒收到回應的，不算別台的新進度
  if (b && q.metadata?.mine) {
    settle(b);
    CL.sig = sig(b);
    saveCL();
  } else if (b && cdoc.lazy) {
    // 上次離開時其實有送達，別台又接著玩下去：這台沒有更新的內容，直接載入，不必詢問
    const now = sig(bundle());
    if (q.metadata.sent.some(([t, g]) => g === now && (b.h || []).includes(t))) CL.play = false;
  }
  if (cState === 'connect' || cState === 'err') setCloud('ok');
  reconcile();
}
function attachCloud() {
  cdoc = cloudLink;
  linkGen++;
  known = pushing = false;
  retryN = 0;
  setCloud('connect');
  cdoc.onSnapshot(onCloud, (e) => {
    if (e.gone) {
      detachCloud();
      toast('雲端存檔已不存在，這台裝置已解除連接');
      return;
    }
    setCloud('err');
    retryCloud(() => cloudLink.refresh(true));
  });
}
function detachCloud() {
  clearTimeout(pushT);
  clearTimeout(retryT);
  pushT = 0;
  cdoc = cloud = null;
  linkGen++;
  known = again = pushing = false;
  CL.synced = 0;
  delete CL.sig;
  delete CL.h;
  CL.dirty = CL.play = hasProg(bundle());
  saveCL();
  setCloud('none');
}
async function connectCloud() {
  try {
    const use = window.claude?.use;
    if (!use) {
      if (!CLOUD_API || location.protocol === 'file:') {
        setCloud('off');
        return;
      }
      cloudLink = makeCloudLink({
        api: CLOUD_API,
        load: () => read(LINK_KEY),
        store: (v) => {
          try {
            v ? localStorage.setItem(LINK_KEY, JSON.stringify(v)) : localStorage.removeItem(LINK_KEY);
          } catch (e) {}
        },
        fetch: (u, o) => fetch(u, o),
        now: () => Date.now(),
        defer: (f) => setTimeout(f, 0),
        newToken: () => b64(crypto.getRandomValues(new Uint8Array(32))),
      });
      if (cloudLink.linked()) attachCloud();
      else setCloud('none');
      return;
    }
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = db && user && (await user.id());
    if (!id) {
      setCloud('off');
      return;
    }
    cdoc = db.doc('data/users/' + id + '/save');
    cdoc.onSnapshot(onCloud, () => {
      setCloud(cState === 'connect' ? 'off' : 'err');
    });
  } catch (e) {
    setCloud('off');
  }
}
/* 離開頁面時一定要先存檔再上傳，否則傳出去的是舊進度 */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    if (cdoc?.lazy) cloudLink.refresh();
    return;
  }
  save();
  if (CL?.dirty) {
    clearTimeout(pushT);
    pushT = 0;
    push(true);
  }
});
/* 存檔碼：JSON → 壓縮 → base64url */
const b64 = (u) => {
    let q = '';
    for (const c of u) q += String.fromCharCode(c);
    return btoa(q).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  un64 = (q) => Uint8Array.from(atob(q.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pipe = async (u, T) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(T)).arrayBuffer());
async function makeCode() {
  const u = new TextEncoder().encode(JSON.stringify(bundle()));
  try {
    return 'SDZ' + b64(await pipe(u, new CompressionStream('deflate')));
  } catch (e) {
    return 'SDJ' + b64(u);
  }
}
async function readCode(q) {
  q = q.replace(/\s+/g, '');
  if (q.length > 60000) return null;
  try {
    let u = un64(q.slice(3));
    if (q.startsWith('SDZ')) u = await pipe(u, new DecompressionStream('deflate'));
    else if (!q.startsWith('SDJ')) return null;
    return vet(JSON.parse(new TextDecoder().decode(u)));
  } catch (e) {
    return null;
  }
}
$('syncBtn').onclick = async () => {
  save();
  closeAll();
  resetCloudUI();
  showCloud();
  $('codeOut').value = '';
  $('codeIn').value = '';
  say($('codeCopy'), '複製存檔碼');
  say($('codeLoad'), '載入存檔碼');
  $('sync').style.display = 'flex';
  $('codeOut').value = await makeCode();
};
$('codeCopy').onclick = async () => {
  const e = $('codeOut');
  e.focus();
  e.select();
  try {
    await navigator.clipboard.writeText(e.value);
    say($('codeCopy'), '已複製');
  } catch (x) {
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (y) {}
    say($('codeCopy'), ok ? '已複製' : '請長按上面的文字手動複製');
  }
};
$('codeIn').oninput = () => say($('codeLoad'), '載入存檔碼');
$('codeLoad').onclick = async () => {
  const b = await readCode($('codeIn').value);
  if (!b) {
    say($('codeLoad'), '存檔碼不正確，請重新複製');
    sfx('deny');
    return;
  }
  if (hasProg(bundle()) && $('codeLoad').dataset.zh !== '會取代這台裝置的進度，再按一次確認') {
    say($('codeLoad'), '會取代這台裝置的進度，再按一次確認');
    return;
  }
  onTitle = true;
  S = demo();
  META.era = b.meta.era = Math.max(META.era || 0, b.meta.era);
  adopt(b);
  takeOver();
  touch(1);
  title();
  sfx('load');
  toast('進度已載入');
};
