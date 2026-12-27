/* ---------- 自架同步的連線物件 ----------
   介面與 Claude 平台的文件物件相同（set、onSnapshot），讓 09 的合併與衝突流程共用。
   rev 是「已經處理過」的雲端版本，不是「看過」的版本：下載到或 409 收到的新版本，要等 09 呼叫 accept()
   才算數。這樣不論下載失敗、離開頁面或時鐘不準，伺服器都會擋下可能蓋掉別台進度的上傳。
   rev 以記憶體為準，同一瀏覽器的另一個分頁上傳後，這頁也會收到 409。
   sent 是送出後還沒確認結果的紀錄 [存檔時間, 內容指紋] */
const LINK_KEY = 'snow-diner-link-v1';
function makeCloudLink({ api, load, store, fetch, now, defer }) {
  const raw = load();
  let me =
      raw && typeof raw.token === 'string' && raw.token && Number.isInteger(raw.rev)
        ? { token: raw.token, rev: raw.rev, sent: Array.isArray(raw.sent) ? raw.sent.filter(Array.isArray) : [] }
        : null,
    onData = null,
    onErr = null,
    lastGet = -Infinity,
    writes = 0;
  // 別的分頁可能已經解除或換了新連接，那時只改自己的記憶體，不動儲存的資料
  const put = (v) => {
    const same = !me || load()?.token === me.token;
    me = v;
    if (same) store(v);
  };
  const isMine = (t) => me.sent.some((q) => q[0] === t);
  async function call(method, path, body, opt = {}) {
    const headers = {},
      token = me?.token;
    if (me) headers.Authorization = 'Bearer ' + me.token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (opt.rev !== undefined) headers['If-Match'] = String(opt.rev);
    const o = { method, headers, cache: 'no-store' };
    if (body !== undefined) o.body = body;
    if (opt.keepalive) o.keepalive = true;
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) o.signal = AbortSignal.timeout(20000);
    let r,
      data = null;
    try {
      r = await fetch(api + path, o);
      if (r.status !== 204) data = await r.json();
    } catch (e) {
      throw Object.assign(new Error('offline'), { status: r && !r.ok ? r.status : 0, code: '' });
    }
    if (r.ok) return data;
    const e = Object.assign(new Error('http ' + r.status), { status: r.status, code: data?.error || '', data });
    if (r.status === 401 && me && me.token === token) {
      put(null);
      e.gone = true;
      defer(() => onErr?.(e));
    }
    throw e;
  }
  const give = (r, mine) =>
    onData?.({
      exists: true,
      data: () => r.data,
      metadata: { fromCache: false, mine, rev: r.rev, sent: me ? me.sent : [] },
    });
  async function refresh(force) {
    if (!me || (!force && now() - lastGet < 30000)) return;
    lastGet = now();
    const w = writes,
      token = me.token;
    let r;
    try {
      r = await call('GET', '/save');
    } catch (e) {
      if (!e.gone) defer(() => onErr?.(e));
      return;
    }
    if (me?.token !== token || w !== writes) return;
    give(r, isMine(r.data.t));
  }
  async function set(save, { sig = 0 } = {}) {
    if (!me) throw Object.assign(new Error('unlinked'), { status: 401, code: '' });
    writes++;
    const token = me.token,
      body = JSON.stringify(save),
      keepalive = new TextEncoder().encode(body).length <= 60000;
    put({ ...me, sent: [...me.sent, [save.t, sig]].slice(-20) });
    for (let again = false; ; again = true) {
      try {
        const r = await call('PUT', '/save', body, { keepalive, rev: me.rev });
        if (me?.token === token) put({ ...me, rev: r.rev, sent: [] });
        writes++;
        return;
      } catch (e) {
        if (e.status !== 409 || me?.token !== token) throw e;
        const c = e.data;
        // 雲端那份是自己先前送出、只是沒收到回應的，換上新版本重送一次
        if (isMine(c.data.t) && !again) {
          put({ ...me, rev: c.rev });
          continue;
        }
        writes++;
        defer(() => me?.token === token && give(c, false));
        throw e;
      }
    }
  }
  return {
    lazy: true,
    linked: () => !!me,
    set,
    refresh,
    /* 玩家的進度已經和這個雲端版本對齊，之後可以在它上面繼續上傳 */
    accept(rev) {
      if (me && Number.isInteger(rev)) put({ ...me, rev, sent: [] });
    },
    onSnapshot(cb, err) {
      onData = cb;
      onErr = err;
      refresh(true);
    },
    async create(save) {
      const r = await call('POST', '/save', JSON.stringify(save));
      put({ token: r.token, rev: r.rev, sent: [] });
    },
    async claim(code) {
      const r = await call('POST', '/pair/claim', JSON.stringify({ code }));
      put({ token: r.token, rev: 0, sent: [] });
      return r.data;
    },
    pair: () => call('POST', '/pair'),
    async unlink() {
      await call('DELETE', '/device');
      put(null);
    },
    async remove() {
      await call('DELETE', '/save');
      put(null);
    },
  };
}
