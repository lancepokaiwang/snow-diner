/* ---------- 同步視窗：開始同步、配對、解除、刪除 ----------
   只在自架同步時顯示；Claude 平台與無法同步時整塊隱藏 */
const UNLINK = ['解除連接', '只解除這台裝置。若是最後一台，雲端存檔會一併刪除。再按一次確認'],
  REMOVE = ['刪除雲端存檔', '所有裝置都會解除連接，本機進度會保留。再按一次確認'];
function renderCloudUI() {
  const on = !!cdoc?.lazy;
  $('cloudBox').hidden = !cloudLink;
  $('cloudOff').hidden = on;
  $('cloudOn').hidden = !on;
}
function resetCloudUI() {
  $('pairIn').value = '';
  $('pairOut').textContent = '';
  $('pairInfo').hidden = true;
  say($('cloudMsg'), '');
  say($('cloudUnlink'), UNLINK[0]);
  say($('cloudDelete'), REMOVE[0]);
  renderCloudUI();
}
const cloudFail = (e) =>
  ({
    bad_code: '配對碼錯誤或已過期',
    device_limit: '連接的裝置太多，請先解除一台',
    daily_limit: '今天的新存檔已達上限，請明天再試',
  })[e.code] ||
  { 404: '配對碼錯誤或已過期', 409: '連接的裝置太多，請先解除一台', 429: '試太多次了，請稍後再試' }[e.status] ||
  '連線失敗，請稍後再試';
/* 請求期間停用整塊按鈕，連點只會送出一次 */
async function cloudAct(fn) {
  const all = [...$('cloudBox').querySelectorAll('button')];
  if (all.some((q) => q.disabled)) return;
  all.forEach((q) => (q.disabled = true));
  say($('cloudMsg'), '');
  try {
    await fn();
  } catch (e) {
    if (!e.gone) {
      say($('cloudMsg'), cloudFail(e));
      sfx('deny');
    }
  }
  all.forEach((q) => (q.disabled = false));
}
$('cloudStart').onclick = () =>
  cloudAct(async () => {
    save();
    const b = bundle(),
      was = [CL.dirty, CL.play];
    CL.dirty = CL.play = false;
    try {
      await cloudLink.create(b);
    } catch (e) {
      CL.dirty = CL.dirty || was[0];
      CL.play = CL.play || was[1];
      saveCL();
      throw e;
    }
    // 建立時已經上傳過，直接視為已同步
    cloud = b;
    CL.synced = b.t;
    CL.h = [b.t];
    CL.sig = sig(b);
    saveCL();
    attachCloud();
  });
$('pairGo').onclick = () =>
  cloudAct(async () => {
    const b = vet(await cloudLink.claim($('pairIn').value));
    // 第一次配對的兩份存檔沒有前後世代關係，先對齊 era，解鎖內容才會合併而不是整份丟掉
    if (b) {
      META.era = b.meta.era;
      saveMeta();
    }
    title();
    cloud = null;
    CL.synced = 0;
    delete CL.sig;
    delete CL.h;
    CL.dirty = CL.play = hasProg(bundle());
    saveCL();
    attachCloud();
  });
$('pairIn').onkeydown = (e) => {
  if (e.key === 'Enter') $('pairGo').click();
};
$('pairNew').onclick = () =>
  cloudAct(async () => {
    const { code } = await cloudLink.pair();
    $('pairOut').textContent = code.slice(0, 4) + '-' + code.slice(4);
    $('pairInfo').hidden = false;
  });
for (const [id, text, act] of [
  ['cloudUnlink', UNLINK, () => cloudLink.unlink()],
  ['cloudDelete', REMOVE, () => cloudLink.remove()],
])
  $(id).onclick = () => {
    if ($(id).dataset.zh === text[0]) {
      say($(id), text[1]);
      return;
    }
    cloudAct(async () => {
      await act();
      detachCloud();
      resetCloudUI();
    });
  };
