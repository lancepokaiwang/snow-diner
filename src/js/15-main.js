function draw() {
  look.lerp(
    V(hero.position.x * 0.5 - (bossOn() ? 1.3 : 0), 0, hero.position.z * 0.7 - (camera.aspect > 1.15 ? 0.1 : 0.5)),
    1 - Math.exp(-lastDt * 16),
  );
  ambience();
  const wide = camera.aspect > 1.15,
    far = (wide ? 1.2 : Math.max(1, 0.75 / camera.aspect)) * [0.82, 1, 1.16][CFG.cam];
  camera.position.set(look.x, look.y + 16 * far, look.z + 13 * far);
  camera.lookAt(look);
  if (onTitle) {
    const w = Math.max(1, 0.5 / camera.aspect);
    const sx = wide ? -2.3 : 0;
    camera.position.set(1.05 + sx + Math.sin(clock * 0.25) * 0.55, wide ? 2.5 : 3, 2.7 + (wide ? 5.4 : 6.9) * w);
    camera.lookAt(0.8 + sx, wide ? 1.25 : 0.86, 1.3);
    hero.rotation.y = 0.12 + Math.sin(clock * 0.25) * 0.08;
    hero.userData.wave(clock);
  }
  if (shake > 0 && !CFG.shake) shake = 0;
  if (shake > 0) {
    shake -= lastDt;
    camera.position.x += rnd(-0.3, 0.3) * shake;
    camera.position.y += rnd(-0.3, 0.3) * shake;
  }
  for (const k in carry) carry[k].set(S.carry.type === k ? S.carry.n : 0);
  pileStack.set(S.pile);
  rawStack.set(S.raw);
  outStack.set(S.out);
  sellStack.set(S.sell);
  cashStack.set(Math.ceil(S.cash / 10));
  tunaStack.set(S.tuna);
  dockStack.set(Math.floor(S.dock));
  steakStack.set(S.steak);
  counterSteak.set(S.sellSteak);
  counterSteak.g.position.y = 0.86 + Math.min(24, Math.ceil(S.sell / 4)) * 0.17 * SC;
  drawCrowd(onTitle ? 0 : Math.min(MAXC, 54 + Math.floor(S.served * 0.6)), clock);
  renderer.render(scene, camera);
  for (const p of pads) {
    if (!p.open && !p.lock) {
      p.label.style.display = 'none';
      continue;
    }
    place(p.label, p.pos, 0.4);
    p.label.classList.toggle('full', p.lock);
    if (p.lock) {
      txt(p.label, '🔒 ' + p.name);
      continue;
    }
    const due = cost(p) - (S.paid[p.id] || 0),
      can = S.money >= due;
    p.label.classList.toggle('poor', !can && buying !== p.id);
    p.label.classList.toggle('near', !!p.near);
    txt(
      p.label,
      p.near
        ? buying === p.id
          ? '購買中'
          : can
            ? `停住購買　$${due}`
            : `還差 $${due - S.money}`
        : `${p.name}　$${due}`,
    );
    if (can && !p.near) edge2(p.label);
  }
  for (const t of tags) {
    if (t.two && !S.own.grill) t.e.style.display = 'none';
    else place(t.e, t.p, 0.1);
  }
  $('shopBtn').classList.toggle('hot', shopCan());
  hud();
  $('money').textContent = '$ ' + S.money;
  txt($('hintText'), hint());
}
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
let last = performance.now(),
  paused = false;
/* 跟不上螢幕更新率時自動降低解析度，避免操作延遲與一頓一頓的感覺 */
let ratio = 1,
  tier = 0,
  gaps = [],
  fPrev = null,
  noGain = 0,
  fTitle = null;
const TIERS = [1, 0.8, 0.65, 0.65, 0.5];
function applyGfx() {
  const base = Math.min(devicePixelRatio, 2),
    cap = Math.sqrt((CFG.gfx === 1 ? 8e6 : 3.7e6) / (innerWidth * innerHeight));
  ratio = CFG.gfx === 2 ? Math.min(1, base) : Math.min(base, cap) * (CFG.gfx ? 1 : TIERS[tier]);
  renderer.setPixelRatio(ratio);
  sun.castShadow = CFG.gfx !== 2 && (CFG.gfx === 1 || tier < 3);
  gaps = [];
}
applyGfx();
addEventListener('resize', applyGfx);
function watchFps(raw) {
  if (CFG.gfx || raw > 200 || document.hidden) return;
  /* 標題與遊戲中的負擔不同，切換後重新判斷 */
  if (fTitle !== onTitle) {
    fTitle = onTitle;
    noGain = 0;
    fPrev = null;
    gaps = [];
  }
  if (noGain > 1) return;
  gaps.push(raw);
  const n = gaps.length,
    sum = gaps.reduce((a, b) => a + b, 0);
  if (n < 70 || sum < 1000) return;
  /* base 接近螢幕的更新間隔；rough 是掉幀比例。高更新率螢幕的平均值再低，忽快忽慢也會覺得卡 */
  const avg = sum / n,
    base = gaps.sort((a, b) => a - b)[Math.floor(n * 0.1)],
    rough = gaps.filter((v) => v > base * 1.5).length / n;
  gaps = [];
  if (fPrev) {
    if (avg < fPrev.avg * 0.93 || rough < fPrev.rough * 0.6) noGain = 0;
    else noGain++;
    fPrev = null;
    /* 連降兩級都沒改善，問題不在解析度，還原清晰度 */
    if (noGain > 1) {
      tier -= 2;
      applyGfx();
      return;
    }
  }
  if ((avg > 19 && tier < TIERS.length - 1) || (rough > 0.15 && tier < 2)) {
    fPrev = { avg, rough };
    tier++;
    applyGfx();
  }
}
renderer.setAnimationLoop((now) => {
  const raw = now - last;
  last = now;
  if (paused) return;
  let t = Math.min(0.1, Math.max(0, raw / 1000));
  lastDt = t;
  watchFps(raw);
  if (!anyModal())
    while (t > 0) {
      const q = Math.min(t, 0.034);
      update(q);
      t -= q;
    }
  draw();
});
initCL();
backfill();
applyLang();
if (!booted) title();
else if (S.run && S.run.phase === 'cards') showCards();
else if (S.run && S.run.phase === 'choice') showChoice();
else if (S.run && S.run.phase === 'over') title();
connectCloud();
/* 測試入口，內含 eval。只在直接開啟檔案或本機網址時提供，公開網站上不存在 */
if (location.protocol === 'file:' || location.hostname === 'localhost')
  window.__game = {
    dev: (c) => eval(c),
    pick,
    title,
    near,
    woodZone,
    bossZone,
    seals,
    get slam() {
      return slam;
    },
    storm,
    bossOn,
    goal,
    get kingZ() {
      return kingZ;
    },
    scene,
    camera,
    renderer,
    get S() {
      return S;
    },
    hero,
    pads,
    update,
    draw,
    input,
    pause: (v) => (paused = v),
    pos: { pilePos, inZone, pickZone, sellZone, cashPos },
  };
