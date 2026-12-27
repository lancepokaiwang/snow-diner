/* ---------- 自架同步的連線物件 ----------
   介面與 Claude 平台的文件物件相同（set、onSnapshot），讓 09 的合併與衝突流程共用。
   rev 只記在記憶體裡：同一瀏覽器的另一個分頁上傳後，這頁才會收到 409，而不是悄悄蓋掉對方 */
const LINK_KEY = 'snow-diner-link-v1';
function makeCloudLink({ api, load, store, fetch, now, defer }) {
  const raw = load();
  let me =
      raw && typeof raw.token === 'string' && raw.token && Number.isInteger(raw.rev)
        ? { token: raw.token, rev: raw.rev, sent: Array.isArray(raw.sent) ? raw.sent : [] }
        : null,
    onData = null,
    onErr = null,
    lastGet = -Infinity,
    writes = 0;
  const put = (v) => store((me = v));
  async function call(method, path, body, opt = {}) {
    const headers = {};
    if (me) headers.Authorization = 'Bearer ' + me.token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (opt.rev !== undefined) headers['If-Match'] = String(opt.rev);
    const o = { method, headers, cache: 'no-store' };
    if (body !== undefined) o.body = body;
    if (opt.keepalive) o.keepalive = true;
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
    if (r.status === 401 && me) {
      put(null);
      e.gone = true;
      defer(() => onErr?.(e));
    }
    throw e;
  }
  const give = (data, mine) => onData?.({ exists: true, data: () => data, metadata: { fromCache: false, mine } });
  async function refresh(force) {
    if (!me || (!force && now() - lastGet < 30000)) return;
    lastGet = now();
    const w = writes;
    let r;
    try {
      r = await call('GET', '/save');
    } catch (e) {
      if (!e.gone) defer(() => onErr?.(e));
      return;
    }
    if (!me || w !== writes) return;
    const mine = me.sent.includes(r.data.t);
    put({ ...me, rev: r.rev, sent: [] });
    give(r.data, mine);
  }
  async function set(save, { keepalive = false } = {}) {
    if (!me) throw Object.assign(new Error('unlinked'), { status: 401, code: '' });
    writes++;
    const body = JSON.stringify(save),
      opt = { keepalive: keepalive && new TextEncoder().encode(body).length <= 60000 };
    put({ ...me, sent: [...me.sent, save.t].slice(-20) });
    for (let again = false; ; again = true) {
      try {
        const r = await call('PUT', '/save', body, { ...opt, rev: me.rev });
        if (me) put({ ...me, rev: r.rev, sent: [] });
        writes++;
        return;
      } catch (e) {
        if (e.status !== 409 || !me) throw e;
        const c = e.data;
        // 雲端那份是自己先前送出、只是沒收到回應的，換上新版本重送一次
        const mine = me.sent.includes(c.data.t);
        put({ ...me, rev: c.rev, sent: mine && !again ? me.sent : [] });
        if (mine && !again) continue;
        writes++;
        defer(() => give(c.data, false));
        throw e;
      }
    }
  }
  return {
    lazy: true,
    linked: () => !!me,
    set,
    refresh,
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
      put({ token: r.token, rev: r.rev, sent: [] });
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
