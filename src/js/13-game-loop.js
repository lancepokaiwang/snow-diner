/* 邏輯 */
const near = (a, b, r = 1.15) => Math.hypot(a.x - b.x, a.z - b.z) < r,
  nr = (a, b, r = 1.15) => near(a, b, r * (has('magnet') ? 1.4 : 1) * (S.run ? MX.reach : 1));
const vel = { x: 0, z: 0 };
let cutN = 0,
  sold50 = 0,
  kingHit = false,
  wentCold = false,
  lastS = null,
  lastSold = 0,
  stillT = 0,
  lastBig = false,
  exT = 0,
  visit = 0,
  brk = null,
  brkT = 5,
  stun = 0,
  slam = 5,
  shake = 0,
  batch = 0,
  kingZ = -12;
/* 碰撞：不能穿過設備，會沿著邊緣滑開 */
const solids = [
  [0, -1.4, 1.2],
  [3.2, -1.6, 0.95],
  [4, -5.7, 0.95, 1],
  [1.4, -7.2, 0.8, 1],
];
function collide(p) {
  for (const [x, z, q, two] of solids) {
    if (two && !S.own.grill) continue;
    const dx = p.x - x,
      dz = p.z - z,
      l = Math.hypot(dx, dz) || 0.01;
    if (l < q) {
      p.x = x + (dx / l) * q;
      p.z = z + (dz / l) * q;
    }
  }
  if (p.z < 2.3 && p.x < -3.15) {
    if (p.x < -3.9 && p.z > 1.5) p.z = 2.3;
    else p.x = -3.15;
  }
}
let buying = null,
  lockT = 0,
  dustT = 0,
  fishWait = 0,
  grillT = 0,
  spawnT = 0,
  cookT = 0,
  sellT = 0,
  moveT = 0,
  payT = 0,
  saveT = 0,
  clock = 0;
hero.position.set(-0.5, 0, 2.8);
HOME.forEach((p, i) => workers[i].g.position.copy(p));
const cap = () => {
  const c =
    ((S.own.bag ? 30 : 12) + S.lv.bag * 4 + dx('bag') * 8 + (kit('porter') ? 10 : 0)) *
    (has('big') ? cardV('big') : 1) *
    (S.run ? MX.cap : 1);
  return Math.floor((has('light') ? Math.min(cardV('light', 1), c) : c) * (haulDay() ? 1.5 : 1));
};
const sealSit = () => seals.some((q) => q.on && q.sit && !q.flee),
  bad = (k) => !!brk && brk.k === k,
  cold = () => storm() && S.run.heat <= 0;
function update(dt) {
  if (onTitle) {
    S.out = Math.min(S.out, 90);
    S.raw = Math.max(S.raw, 8);
  }
  if (S.run) {
    if (S.run.phase !== 'play') return;
    S.run.t -= dt;
    if (S.run.t <= 0) {
      S.run.t = 0;
      endDay();
      return;
    }
    recalc();
    events(dt);
    if (S.run.phase !== 'play') return;
  }
  clock += dt;
  if (!S.won) S.time += dt;
  let ix = input.x + (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0),
    iz = input.z + (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  let l = Math.hypot(ix, iz);
  if (l > 1) {
    ix /= l;
    iz /= l;
  }
  if (stun > 0) {
    stun -= dt;
    ix = iz = 0;
  }
  stillT = l > 0.08 ? 0 : stillT + dt;
  const spd =
    7.25 *
    (1 + S.lv.speed * 0.08) *
    (S.run ? MX.speed : 1) *
    (darkDay() ? 1.3 : 1) *
    (has('light') ? 1 + cardV('light') / 100 : 1) *
    (kit('porter') ? 0.88 : 1) *
    (has('runner') && !S.carry.n ? 1 + cardV('runner') / 100 : 1) *
    (has('big') ? 1 - ((cardV('big', 1) / 100) * S.carry.n) / cap() : 1);
  if (stun > 0) l = 0;
  if (onTitle) l = 0;
  const go = l > 0.08,
    ease = 1 - Math.exp(-dt / (go ? 0.038 : 0.022));
  vel.x += ((go ? ix * spd : 0) - vel.x) * ease;
  vel.z += ((go ? iz * spd : 0) - vel.z) * ease;
  if (stun > 0 || onTitle || (!go && Math.hypot(vel.x, vel.z) < 0.25)) vel.x = vel.z = 0;
  if (vel.x || vel.z) {
    hero.position.x = THREE.MathUtils.clamp(hero.position.x + vel.x * dt, -5.7, 6.4);
    hero.position.z = THREE.MathUtils.clamp(hero.position.z + vel.z * dt, -9, 6);
    collide(hero.position);
  }
  if (go) {
    let da = (Math.atan2(ix, iz) - hero.rotation.y) % (Math.PI * 2);
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    hero.rotation.y += da * (1 - Math.exp(-dt * 20));
    dustT -= dt;
    if (dustT <= 0) {
      dustT = 0.14;
      sfx('step');
      puff(hero.position);
    }
  }
  hero.userData.anim(l > 0.08, S.carry.n > 0, dt);

  slats.position.z = (clock * 2.6) % 1;
  goldT -= dt;
  if (!bossOn()) spawnT -= dt;
  if (spawnT <= 0) {
    const gold = goldT <= 0 && !!S.own.saw1;
    spawnFish(gold);
    if (gold) {
      goldT = has('gold') ? 12 : 45;
      sfx('shimmer');
    }
    spawnT = 1.6;
  }
  saws.forEach((s, i) => {
    s.g.visible = !!S.own['saw' + (i + 1)];
    s.d.rotation.y += dt * 14;
  });
  for (let i = fishes.length - 1; i >= 0; i--) {
    const f = fishes[i];
    f.g.position.z += 2.6 * dt;
    f.g.position.y = 1.2 + Math.sin(clock * 8 + i) * 0.06;
    f.sq = Math.max(0, f.sq - dt * 5);
    f.g.rotation.z = Math.sin(clock * 7 + i) * 0.05;
    f.g.scale.set(f.k * (1 + f.sq * 0.3), f.k * (1 - f.sq * 0.3), f.k);
    const cut = (q) => {
      sfx('saw');
      bump('cut');
      if (q.gold && !q.n) {
        bump('gold');
        payout('goldf');
      }
      if (++cutN % 20 === 0) payout('cut');
      q.n++;
      q.sq = 1;
      q.k *= 0.88;
      burst(q.g.position, '#a3e635', 7);
      burst(q.g.position, '#ff8a8a', 6);
    };
    saws.forEach((s, k) => {
      if (s.g.visible && !(f.hit & (1 << k)) && f.g.position.z >= s.z) {
        f.hit |= 1 << k;
        cut(f);
      }
    });
    if (f.g.position.z >= END) {
      if (f.n) {
        if (f.gold && has('gold')) {
          const u = unit(false) * cardV('gold');
          S.cash += u;
          earn(u);
          burst(f.g.position, '#22c55e', 30);
          sfx('gold');
          toast('黃金魚 +$' + u);
        }
        S.pile = Math.max(
          S.pile,
          Math.min(
            pileMax(),
            S.pile +
              (Math.round(f.n * (f.gold ? 8 : 2) * (S.run ? MX.meat : 1)) + dx('saw2') + dx('saw3')) *
                (haulDay() ? 3 : 1),
          ),
        );
        burst(f.g.position, '#e0485a', 10);
      } else burst(f.g.position, '#ffffff', 5);
      sfx('splat');
      scene.remove(f.g);
      fishes.splice(i, 1);
    }
  }

  moveT -= dt;
  if (moveT <= 0) {
    moveT = 0.06;
    const c = S.carry,
      p = hero.position,
      chest = p.clone().setY(1.4);
    const take = (type, have, from) => {
      if (have > 0 && (c.type === null || c.type === type) && c.n < cap()) {
        c.type = type;
        c.n++;
        if (c.n >= 30) hi('carry', c.n);
        fly(COL[type], from, chest);
        sfx({ tuna: 'fish', wood: 'wood' }[type] || 'pick', c.n);
        return 1;
      }
      return 0;
    };
    const give = (type, to) => {
      if (c.type === type && c.n > 0) {
        c.n--;
        if (!c.n) c.type = null;
        fly(COL[type], chest, to);
        sfx({ meat: near(p, sellZone, 2) ? 'plate' : 'cook', tuna: 'cook', wood: 'fuel' }[type] || 'plate', c.n);
        return 1;
      }
      return 0;
    };
    if (nr(p, pilePos, 1.5)) S.pile -= take('meat', S.pile, pilePos.clone().setY(1));
    if (nr(p, inZone) && c.type === 'wood') {
      give('wood', V(0, 0.5, -0.3));
      if (S.run) S.run.heat = Math.min(1, S.run.heat + 0.14);
      payout('wood');
    }
    if (needWood() && nr(p, woodZone) && --fishWait <= 0 && take('wood', 99, V(6.6, 0.6, 5.7))) fishWait = 2;
    if (nr(p, inZone)) S.raw += give('meat', V(-1.6, 1, -1.4));
    if (nr(p, pickZone)) S.out -= take('dish', S.out, V(3.2, 1, -1.6));
    if (nr(p, sellZone)) {
      const k = give('dish', V(2, 1.2, 6.7));
      S.sell += k;
      plate(k);
    } else batch = visit = 0;
    if (has('sushi') && nr(p, sellZone) && !sealSit() && !bad('till') && give('meat', V(2, 1.2, 6.7))) {
      const u = Math.max(1, Math.round(((unit(false) / (has('bowl') ? cardV('bowl') : 1)) * cardV('sushi')) / 100));
      S.cash += u;
      S.served++;
      earn(u);
      cheer();
      plate(1);
    }
    if (S.own.grill) {
      if (nr(p, dockZone) && --fishWait <= 0) {
        if (take('tuna', Math.floor(S.dock), V(5.3, 0.5, -9.6))) {
          S.dock--;
          fishWait = 1;
        }
      }
      if (nr(p, grillZone)) S.tuna += give('tuna', V(4, 1, -5.7));
      if (nr(p, steakZone)) S.steak -= take('steak', S.steak, V(1.4, 1, -7.2));
      if (nr(p, sellZone) && give('steak', V(2, 1.8, 6.7))) {
        S.sellSteak++;
        plate(1);
        if (order) order.n++;
      }
    }
    if ((has('magnet') || nr(p, cashPos, 1.4)) && S.cash > 0) {
      const g = Math.min(S.cash, Math.max(10, Math.ceil(S.cash / 8)));
      S.cash -= g;
      S.money += g;
      fly('#22c55e', V(-2.3, 1, 5.6), chest);
      sfx('coin');
    }
  }
  const meat = has('bowl') ? 2 : 1,
    hot = !needWood() || S.run.heat > 0;
  cookT -= dt;
  if (cookT <= 0 && S.raw >= meat && hot && !bad('pot')) {
    S.raw -= meat;
    S.out++;
    cookT =
      (((has('stew') ? 2 : 1) / (S.run ? MX.cook : 1)) * (S.own.stove ? 0.12 : 0.35)) /
      (1 + 0.35 * dx('stove')) /
      (has('fire') ? 3 : 1) /
      (needWood() ? 0.3 + 0.7 * S.run.heat : 1);
  }
  flame.scale.y = S.raw > 0 ? 0.8 + Math.sin(clock * 20) * 0.2 : 0.2;
  sellT -= dt;
  if (sellT <= 0 && (S.sell > 0 || S.sellSteak > 0) && !sealSit() && !bad('till') && !holdWhy()) {
    const bulk = S.sell + S.sellSteak >= 30 ? 10 : 1;
    for (let i = 0; i < bulk; i++) {
      const both = has('meal') && S.sell > 0 && S.sellSteak > 0,
        big = both ? !lastBig : S.sellSteak > 0,
        alt = both || (has('meal') && big !== lastBig);
      lastBig = big;
      big ? S.sellSteak-- : S.sell--;
      S.served++;
      if (S.run) S.run.fame = (S.run.fame || 0) + 1;
      let u = unit(big);
      if (alt) u = Math.round(u * (1 + cardV('meal') / 100));
      if (has('dice')) {
        if (Math.random() * 100 < cardV('dice')) {
          u *= 5;
          sfx('gold');
        } else u = Math.max(1, Math.round(u * 0.9));
      }
      S.cash += u;
      earn(u);
      cheer();
      advance++;
    }
    if (bulk > 1) {
      sfx('cheer');
      burst(V(rnd(-3, 4), 1.2, 8.6), '#22c55e', 9);
    }
    sfx('sale');
    sellT = 0.16;
    fly('#22c55e', V(rnd(0, 4), 1, 8.2), V(-2.3, 1, 5.6));
  }
  if (S.own.grill) {
    S.dock = Math.min(
      (40 + 15 * dx('grill')) * (has('dock') ? 2 : 1),
      S.dock + dt * 1.5 * (S.run ? MX.dock : 1) * (1 + 0.35 * dx('grill')) * (has('dock') ? 2 : 1),
    );
    grillT -= dt;
    if (grillT <= 0 && S.tuna > 0 && hot && !bad('grill')) {
      S.tuna--;
      S.steak++;
      grillT =
        (has('fire') ? 0.1 : 0.3) /
        (S.run ? MX.grill : 1) /
        (1 + 0.35 * dx('grill')) /
        (needWood() ? 0.3 + 0.7 * S.run.heat : 1);
    }
  }
  for (const w of workers) {
    w.g.visible = !!S.own[w.id] && !has('solo') && !(S.run && S.run.strike);
    if (!w.g.visible) continue;
    if (S.run) {
      if (!has('wage') && (S.run.lv >= 4 || has('late')) && w.e > 0 && !darkDay()) w.e -= dt / 38;
      w.nap = w.e <= 0 && !darkDay();
      w.g.rotation.z = w.nap ? 1.2 : 0;
      w.g.position.y = w.nap ? 0.35 : 0;
      if (w.nap && near(hero.position, w.g.position, 1.4)) {
        w.e = 1;
        w.nap = false;
        sfx('wake');
        crisis();
      }
      if (w.nap || cold() || darkDay()) {
        w.g.userData.anim(false, false, dt);
        for (const q in w.sts || {}) w.sts[q].set(0);
        continue;
      }
    } else if (w.nap) {
      w.nap = false;
      w.g.rotation.z = 0;
      w.g.position.y = 0;
    }
    if (!w.job) w.job = HOMEJOB[w.id] || 'cash';
    const jb = JOBS[w.job],
      a = jb ? jb.a : CLERK[0],
      b = jb ? jb.b : CLERK[1];
    const d = (w.go ? b : a).clone().sub(w.g.position).setY(0),
      len = d.length(),
      moving = len > 0.15;
    if (moving) {
      w.g.position.addScaledVector(
        d,
        Math.min(1, (4.5 * (S.run ? MX.staff : 1) * (has('wage') ? 2 : 1) * (1 + 0.2 * dx(w.id)) * dt) / len),
      );
      w.g.rotation.y = Math.atan2(d.x, d.z);
    } else {
      w.t -= dt;
      if (w.t <= 0) {
        w.t = 0.3;
        work(w);
      }
    }
    const kind = w.id === 'clerk' ? 'cash' : w.job,
      cs = carryStack(w, kind);
    for (const q in w.sts) if (w.sts[q] !== cs) w.sts[q].set(0);
    cs.set(w.id === 'clerk' ? (w.go ? 8 : 0) : w.n);
    w.g.userData.anim(moving, w.n > 0, dt);
  }
  autoCare(dt);
  if (S.own.grill) {
    if (order) {
      order.t -= dt;
      if (order.n >= order.need) {
        const pay = Math.round(order.pay * (S.run ? MX.vipp : 1));
        S.money += pay;
        earn(pay);
        payout('vip');
        sfx('orderOk');
        sfx('cheer');
        bump('vip');
        order = null;
        orderT = has('vip') ? 14 : 45;
      } else if (order.t <= 0) {
        if (has('vip')) {
          S.money = Math.max(0, S.money - 300);
          toast('VIP 失望離開 −$300');
        }
        sfx('orderNo');
        sfx('aww');
        order = null;
        orderT = has('vip') ? 14 : 30;
      }
    } else {
      orderT -= dt;
      if (orderT <= 0) order = { need: 10, n: 0, t: 40, pay: has('vip') ? 600 * cardV('vip') : 600 };
    }
  }
  $('order').style.display = order ? 'block' : 'none';
  if (order) txt($('order'), `VIP 訂單：魚排 ${order.n}/${order.need}　剩 ${Math.ceil(order.t)} 秒　賞 $${order.pay}`);

  if (!onTitle) cues(dt);
  if (S.run) {
    const R = S.run;
    if (R.cb > 0 && (R.ct -= dt) <= 0) R.cb = 0;
    if (has('express') && (exT -= dt) <= 0) {
      exT = cardV('express');
      const k = Math.min(15, S.out);
      if (k) {
        S.out -= k;
        const u = Math.max(1, unit(false)) * k;
        S.cash += u;
        S.served += k;
        R.fame = (R.fame || 0) + k;
        earn(u);
        sfx('scooter');
        for (let i = 0; i < 4; i++) fly('#f59e0b', V(3.2, 1.4, -1.6), V(7.5, 1, 2));
      }
    }
  }
  payT -= dt;
  for (const p of pads) {
    p.open =
      !S.own[p.id] &&
      (S.run
        ? DEV.includes(p.id) &&
          (p.id !== 'saw3' || S.own.saw2) &&
          (S.run.day > 1 || !['grill', 'waiter', 'clerk'].includes(p.id)) &&
          (!['angler', 'server'].includes(p.id) || S.own.grill) &&
          !(has('solo') && STAFF.includes(p.id))
        : !p.need || !!S.own[p.need]);
    p.lock = p.open && !!S.run && used() >= slots();
    if (p.lock) p.open = false;
    p.ring.visible = (p.open || p.lock) && !onTitle;
    p.ring.material.opacity = p.lock ? 0.3 : 1;
  }
  if (clock > lockT && S.run) {
    const q = stillT > 0.3 && pads.find((p) => p.lock && near(hero.position, p.pos, 0.95));
    if (q) {
      lockT = clock + 6;
      sfx('deny');
      toast('設備位滿了', '到升級商店加開設備位，或拆掉舊設備');
    }
  }
  for (const p of pads) p.near = p.open && !bossOn() && near(hero.position, p.pos, 0.95);
  const on =
    stillT > 0.3 ? pads.find((p) => p.near && (p.id === buying || S.money >= cost(p) - (S.paid[p.id] || 0))) : null;
  buying = on ? on.id : null;
  if (on && payT <= 0 && S.money > 0) {
    payT = 0.05;
    const oc = cost(on),
      left = oc - (S.paid[on.id] || 0),
      k = Math.min(left, S.money, Math.ceil(oc / 25));
    S.money -= k;
    S.paid[on.id] = (S.paid[on.id] || 0) + k;
    fly('#22c55e', hero.position.clone().setY(1.4), on.pos);
    sfx('pay', S.paid[on.id] / oc);
    if (S.paid[on.id] >= oc) {
      S.own[on.id] = true;
      if (on.id === 'pond' || on.id === 'tower') bump(on.id);
      hi('dev', used2());
      payout('buy');
      burst(on.pos.clone().setY(1), '#facc15', 30);
      sfx(
        {
          helper: 'hire',
          waiter: 'hire',
          clerk: 'hire',
          angler: 'hire',
          server: 'hire',
          saw1: 'knife',
          saw2: 'knife',
          saw3: 'knife',
          stove: 'stove',
          grill: 'dockup',
          pond: 'dockup',
        }[on.id] || 'build',
      );
      if (on.id === 'tower' || on.id === 'pond') sfx('cheer');
      const tm = `花了 ${Math.floor(S.time / 60)} 分 ${Math.floor(S.time % 60)} 秒，出餐 ${S.served} 份。`;
      if (on.id === 'pond') celebrate('大漁場開張！', tm + '第二章開始：蓋烤台和碼頭，賣更貴的烤魚排。');
      if (on.id === 'tower') {
        S.won = true;
        celebrate('燈塔餐廳落成！', tm);
      }
      save();
    }
  }
  pond.visible = !!S.own.pond;
  woods.visible = !pond.visible;
  tower.visible = !!S.own.tower;
  ch2.visible = !!S.own.grill;
  ch2rings.forEach((m) => (m.visible = ch2.visible));
  if (pond.visible)
    for (const j of jumpers) {
      const a = clock * 1.6 + j.p,
        h = Math.sin(a);
      j.g.position.set(j.x, h * 2, -14.6 + Math.cos(a) * 2);
      j.g.rotation.x = Math.sin(a * 1) * 0.9;
    }

  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.t += dt * 4;
    if (f.t >= 1) {
      scene.remove(f.m);
      flyers.splice(i, 1);
      continue;
    }
    f.m.position.lerpVectors(f.a, f.b, f.t);
    f.m.position.y += Math.sin(f.t * Math.PI) * 1.6;
  }
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t -= dt;
    b.v.y -= 15 * dt;
    b.m.position.addScaledVector(b.v, dt);
    if (b.t <= 0) {
      scene.remove(b.m);
      bits.splice(i, 1);
    }
  }
  if (!onTitle) {
    if (lastS !== S) {
      lastS = S;
      lastSold = S.served;
    } else if (S.served > lastSold) {
      const n = S.served - lastSold;
      bump('sold', n);
      sold50 += n;
      if (sold50 >= 50) {
        payout('sold', Math.floor(sold50 / 50));
        sold50 %= 50;
      }
      lastSold = S.served;
    }
    if (cold()) wentCold = true;
    if (stillT > 60) hi('idle', 1);
    if (S.run && S.money === 0 && S.run.t < dayLen() - 1) hi('broke', 1);
  }
  saveT += dt;
  if (saveT > 2) {
    saveT = 0;
    save();
  }
}

/* 狀態剛改變時響一次 */
/* 四種搬運工作：src 來源存量、dst 目的地存量。員工訓練 1 級後，會依存量決定先做哪一種 */
const JOBS = {
  meat: {
    a: V(BX + 0.9, 0, 3.8),
    b: V(-1.2, 0, 0.4),
    src: () => S.pile,
    dst: () => S.raw,
    take: (k) => (S.pile -= k),
    put: (k) => (S.raw += k),
  },
  dish: {
    a: V(3.7, 0, -0.5),
    b: V(1.2, 0, 5.3),
    src: () => S.out,
    dst: () => 0,
    take: (k) => (S.out -= k),
    put: (k) => {
      S.sell += k;
      staffPlate(k);
    },
  },
  tuna: {
    a: V(5.1, 0, -7.8),
    b: V(5, 0, -4.9),
    grill: 1,
    src: () => Math.floor(S.dock),
    dst: () => S.tuna,
    take: (k) => (S.dock -= k),
    put: (k) => (S.tuna += k),
  },
  steak: {
    a: V(0.7, 0, -6.3),
    b: V(2.9, 0, 5.3),
    grill: 1,
    src: () => S.steak,
    dst: () => 0,
    take: (k) => (S.steak -= k),
    put: (k) => {
      S.sellSteak += k;
      if (order) order.n += k;
      staffPlate(k);
    },
  },
};
const HOMEJOB = { helper: 'meat', waiter: 'dish', angler: 'tuna', server: 'steak' },
  CLERK = [V(-2.9, 0, 4.8), V(-4.2, 0, 5.9)],
  trained = (n) => (S.lv.train || 0) >= n;
const loadOf = (id) =>
  Math.floor((8 + 4 * dx(id)) * (has('seal') ? cardV('seal') : 1) * (S.run ? MX.load : 1) * (haulDay() ? 1.5 : 1));
/* 員工上菜也能觸發「整批出清」與「連擊上菜」 */
let staffN = 0;
function staffPlate(k) {
  if (!trained(1) || !S.run) return;
  if (has('combo') && k >= 8) {
    const R = S.run;
    if (R.cb > 0) R.ct = 14;
  }
  if (has('full')) {
    staffN += k;
    while (staffN >= 25) {
      staffN -= 25;
      const u = cardV('full') * unit(S.sellSteak > 0);
      S.cash += u;
      earn(u);
      sfx('bulk');
      toast('整批出清 +$' + u);
    }
  }
}
/* 選工作：本行有得做就做本行；沒貨或目的地塞滿時，去支援最缺人的線 */
function chooseJob(w) {
  const home = HOMEJOB[w.id],
    L = loadOf(w.id),
    ok = (k) => !JOBS[k].grill || S.own.grill,
    use = (k) => JOBS[k].src() >= Math.min(6, L) && JOBS[k].dst() < 60;
  if (!trained(1) || use(home)) return home;
  const taken = (k) => workers.filter((q) => q !== w && q.g.visible && q.job === k).length;
  let best = home,
    top = 0;
  for (const k in JOBS)
    if (k !== home && ok(k) && use(k)) {
      const v =
        (Math.min(60, JOBS[k].src()) *
          (k === 'steak' && order ? 2 : 1) *
          (k === 'steak' ? 1.6 : k === 'dish' ? 1.3 : 1)) /
        (1 + taken(k) * 2);
      if (v > top + 8) {
        top = v;
        best = k;
      }
    }
  return best;
}
const carryStack = (w, k) => {
  const all = w.sts || (w.sts = { [HOMEJOB[w.id] || 'cash']: w.st });
  if (!all[k]) {
    const st = stack(w.g, k, 24, 24, 1);
    st.g.position.set(0, 0.9, 0.65);
    all[k] = st;
  }
  return all[k];
};
function work(w) {
  if (w.id === 'clerk') {
    if (w.go) w.go = 0;
    else if (S.cash > 0 && (!trained(1) || S.cash >= unit(false) * 12 || (w.wait = (w.wait || 0) + 0.3) > 2.5)) {
      w.wait = 0;
      S.money += S.cash;
      S.cash = 0;
      w.go = 1;
    }
    return;
  }
  const j = JOBS[w.job];
  if (w.go) {
    j.put(w.n);
    w.n = 0;
    w.go = 0;
    w.job = chooseJob(w);
    return;
  }
  const L = loadOf(w.id),
    src = j.src(),
    late = S.run && S.run.t < 9;
  if (src < 1 || (trained(1) && j.dst() >= 60)) {
    w.wait = 0;
    w.job = chooseJob(w);
    return;
  }
  if (trained(1) && src < L && !late && (w.wait = (w.wait || 0) + 0.3) < 2.4) {
    return;
  }
  w.wait = 0;
  const k = Math.min(L, src);
  j.take(k);
  w.n = k;
  w.go = 1;
}
/* 囤貨：訓練 2 級後，櫃台在「等一下會更好賣」時先不賣。最後 12 秒一定全賣 */
let selling = false;
function holdWhy() {
  if (!S.run || onTitle || !trained(2) || S.noHold || darkDay() || has('solo') || !STAFF.some((k) => S.own[k]))
    return '';
  const R = S.run,
    t = R.t,
    n = S.sell + S.sellSteak,
    own = (k) =>
      S.run.cards.some((id) =>
        CARD[id]?.m?.some(
          (m) => m[1] === k && (m[0] === 'price' || m[0] === 'steak' || m[0] === 'soup') && typeof m[2] === 'string',
        ),
      );
  if (t < 12 || n >= 240 || (R.earned + n * unit(false) >= R.target && t < 20)) return '';
  if (bossOn() && R.bossHp < (R.bossMax || 500) * 0.5 && t > 22) return '囤貨中：等魚王倒下';
  if (evOn('rush') && !peak() && t % 40 < 40 && (t % 40) - 18 < 16 && t > 18) return '囤貨中：等尖峰';
  if (has('last') && t > 20 && t < 34) return '囤貨中：等打烊加成';
  if (own('end') && t > 30 && t < 44) return '囤貨中：等打烊加成';
  if (own('stock')) {
    if (n >= 60) selling = true;
    if (n < 30) selling = false;
    if (!selling) return '囤貨中：等滿 30 份';
  }
  if (
    has('meal') &&
    S.own.grill &&
    n < 50 &&
    (!S.sell || !S.sellSteak) &&
    (S.sell ? S.steak + S.tuna > 4 || workers.some((w) => w.job === 'steak' && w.n) : S.out + S.raw > 4)
  )
    return '囤貨中：等開賣套餐';
  return '';
}
/* 自動應變：訓練 3 級 */
function autoCare(dt) {
  if (!S.run || !trained(3) || darkDay() || has('solo') || !workers.some((w) => w.g.visible && !w.nap)) return;
  if (brk) {
    brk.v += dt / 7;
    if (brk.v >= 1) {
      burst(brk.p.clone().setY(1), '#facc15', 14);
      sfx('fixed');
      brk = null;
      brkT = rnd(7, 11);
    }
  }
  for (const q of seals)
    if (q.on && q.sit && !q.flee && (q.care = (q.care || 0) + dt) > 5) {
      q.care = 0;
      q.flee = true;
      sfx('shoo');
    }
  if (foxNear() && fox.eat > 2) foxFlee();
  if (needWood() && S.run.heat > 0 && S.run.heat < 0.55)
    S.run.heat = Math.min(1, S.run.heat + (dt * MX.cold) / (storm() ? 13 : 22));
}
/* 打烊清倉：沒賣完的 8 折賣掉、櫃台的錢收好，不會白白浪費 */
function closeOut() {
  const R = S.run,
    n = S.sell + S.sellSteak;
  if (n > 0 && !sealSit() && !bad('till')) {
    const t = R.t;
    tasteT = Math.max(t, 0.01);
    R.t = 40;
    recalc();
    const g = Math.round((S.sell * unit(false) + S.sellSteak * unit(true)) * 0.8);
    R.t = t;
    tasteT = null;
    S.sell = S.sellSteak = 0;
    S.served += n;
    R.fame = (R.fame || 0) + n;
    S.cash += g;
    earn(g);
    toast('打烊清倉 +$' + g, `剩下的 ${n} 份以 8 折賣出`);
    sfx('till');
  }
  S.money += S.cash;
  S.cash = 0;
  if (R.earned >= R.target && !R.done && !R.picks) {
    R.picks = R.push + 1;
    if (R.push) bump('push');
  }
}
const crisis = () => {
  if (!has('hero')) return;
  const u = cardV('hero') * unit(false);
  S.cash += u;
  earn(u);
  toast('危機處理 +$' + u);
};
const was = {};
const edge = (k, v, n) => {
  if (v && !was[k]) sfx(n);
  was[k] = v;
};
function cues() {
  edge('order', !!order, 'order');
  edge('snow', storm(), 'storm');
  edge('peak', peak(), 'bell');
  edge('brk', !!brk, 'alarm');
  edge('seal', sealSit(), 'bark');
  edge('fox', foxNear(), 'evseal');
  edge('taste', tasteOn() && tasteBig(), 'bell');
  edge('cold', needWood() && S.run.heat < 0.35, 'alarm');
  edge('boss', bossOn(), 'roar');
  edge('rage', bossOn() && S.run.bossHp < (S.run.bossMax || 500) / 2, 'rage');
  edge('out', cold(), 'fireout');
  edge('lit', needWood() && S.run.heat > 0.6 && !!was.dim, 'relight');
  was.dim = needWood() && (S.run.heat < 0.35 || (was.dim && S.run.heat <= 0.6));
  edge('bag', S.carry.n >= cap(), 'full');
  edge('till', S.cash >= 600 && !has('magnet') && !S.own.clerk, 'till');
  edge('lake', hero.position.z < -7.5, 'splash');
  if (S.run) {
    const R = S.run;
    edge('half', R.t < dayLen() / 2 && R.t > 5, 'half');
    edge('hurry', R.t < 15 && R.t > 5 && R.earned < R.target, 'hurry');
    edge('near', R.earned >= R.target * 0.8 && R.earned < R.target, 'near');
    if (was.cb >= 3 && !R.cb) sfx('lostcombo');
    was.cb = R.cb || 0;
  } else was.half = was.hurry = was.near = true;
  edge('slam', bossOn() && kingZ >= bossZone.z && slam < 1.2, 'warn');
  if (workers.some((w) => w.g.visible && w.nap)) {
    if (clock - (was.zz || 0) > 2.6) {
      was.zz = clock;
      sfx('snore');
    }
  }
  if (S.run) {
    const t = Math.ceil(S.run.t);
    if (t <= 5 && t > 0 && t !== was.t) sfx('tick', t);
    was.t = t;
  }
}
function plate(k) {
  if (!k) return;
  if (++visit === 8 && has('combo')) {
    const R = S.run;
    R.cb = Math.min(10, (R.cb || 0) + 1);
    R.ct = 14;
    sfx('combo', R.cb);
    hi('combo', R.cb);
  }
  if (!has('full')) return;
  if (++batch % 25 === 0) {
    const u = cardV('full') * unit(S.sellSteak > 0);
    S.cash += u;
    earn(u);
    sfx('bulk');
    toast('整批出清 +$' + u);
  }
}
const puffs = [];
function puff(p) {
  if (puffs.length > 10) return;
  const q = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0.7 }),
  );
  q.position.set(p.x + rnd(-0.1, 0.1), 0.2, p.z);
  scene.add(q);
  puffs.push({ q, t: 0.4 });
}
function events(dt) {
  const R = S.run,
    p = hero.position;
  if (R.earned >= R.target && !R.done) {
    reached();
    if (R.phase !== 'play') return;
  }
  if (needWood()) R.heat = Math.max(0, R.heat - (dt * MX.cold) / (storm() ? 16 : 26));
  /* 設備故障 */
  if (evOn('jam')) {
    if (!brk) {
      brkT -= dt / MX.calm;
      if (brkT <= 0) {
        const o = [
            ['pot', inZone],
            ['till', sellZone],
          ].concat(S.own.grill ? [['grill', grillZone]] : []),
          q = o[Math.floor(Math.random() * o.length)];
        brk = { k: q[0], p: q[1], v: 0 };
        0;
      }
    } else {
      if (Math.random() < dt * 6) burst(brk.p.clone().setY(1), '#64748b', 1);
      if (near(p, brk.p, 1.4)) {
        brk.v += (dt / 1.5) * MX.fixs;
        sfx('ratchet');
        if (brk.v >= 1) {
          burst(brk.p.clone().setY(1), '#facc15', 14);
          sfx('fixed');
          bump('fix');
          payout('fix');
          crisis();
          brk = null;
          brkT = rnd(7, 11);
        }
      }
    }
  } else brk = null;
  /* 海豹佔櫃台 */
  for (const q of seals) {
    if (!q.on) {
      q.t -= dt / MX.calm;
      if (sealDay() && q.t <= 0) {
        q.on = true;
        q.sit = false;
        q.flee = false;
        q.g.position.set(-1.2 + (q === seals[0] ? -1 : 0), 0, 9.5);
        q.g.visible = true;
      }
      continue;
    }
    const goalP = q.flee ? V(-9, 0, 9) : V(q === seals[0] ? 1 : 3.3, 0, 4.7),
      d = goalP.clone().sub(q.g.position).setY(0),
      len = d.length();
    if (len > 0.2) {
      q.g.position.addScaledVector(d, Math.min(1, ((q.flee ? 8 : 3) * dt) / len));
      q.g.position.y = Math.abs(Math.sin(clock * 9)) * 0.2;
      q.g.rotation.y = Math.atan2(d.x, d.z);
    } else if (q.flee) {
      q.on = false;
      q.g.visible = false;
      q.t = rnd(5, 9);
    } else {
      q.sit = true;
      q.g.position.y = 0.1;
    }
    if (!q.flee && near(p, q.g.position, 1.5)) {
      q.flee = true;
      S.money += 40;
      earn(40);
      burst(q.g.position.clone().setY(1), '#ffffff', 12);
      sfx('shoo');
      bump('seal');
      payout('seal');
      toast('趕跑海豹 +$40');
      crisis();
    }
    if (!sealDay()) {
      q.on = false;
      q.g.visible = false;
    }
  }
  foxStep(dt);
  /* 魚王 */
  const on = bossOn();
  king.visible = on;
  danger.visible = false;
  if (!on) {
    kingZ = -12;
    return;
  }
  if (kingZ < bossZone.z) {
    kingZ += dt * 3;
    fishes.splice(0).forEach((f) => {
      burst(f.g.position, '#ffffff', 4);
      scene.remove(f.g);
    });
  }
  king.position.set(BX, 2.1 + Math.sin(clock * 3) * 0.1, kingZ);
  king.rotation.y = 0.35 + Math.sin(clock * 2) * 0.1;
  if (kingZ < bossZone.z) return;
  slam -= dt;
  const close = near(p, bossZone, 2);
  let dmg = saws.filter((q) => q.g.visible).length * 0;
  if (close && stun <= 0) dmg += 24 * dt * MX.dmg * (has('hunter') ? 1 + cardV('hunter') / 100 : 1);
  R.bossHp -= dmg;
  if (close && stun <= 0 && Math.random() < dt * 9) {
    burst(king.position.clone().add(V(1.4, rnd(-0.5, 0.8), 0.5)), '#ff8a8a', 3);
    sfx('hit');
    hero.userData.chop = 1;
  }
  if (slam < 1.2) {
    danger.visible = true;
    danger.scale.setScalar(1 - (Math.max(0, slam) / 1.2) * 0.7);
    king.position.y += (1.2 - slam) * 1.2;
  }
  if (slam <= 0) {
    slam = R.bossHp < R.bossMax / 2 ? 3.2 : 5;
    shake = 0.5;
    burst(bossZone.clone().setY(0.3), '#ffffff', 26);
    sfx('slam');
    if (near(p, bossZone, 2.3)) {
      stun = 1.1;
      p.x = Math.min(5.5, p.x + 2.6);
      S.carry.n = Math.floor(S.carry.n / 2);
      if (!S.carry.n) S.carry.type = null;
      kingHit = true;
      sfx('hurt');
      toast('被魚王震飛！', '看到紅圈要離開');
    }
  }
  if (R.bossHp <= 0) {
    R.bossHp = 0;
    S.pile += 40;
    S.money += 800;
    earn(800);
    shake = 0.7;
    for (let i = 0; i < 4; i++) burst(king.position, ['#ff8a8a', '#facc15'][i % 2], 30);
    king.visible = false;
    danger.visible = false;
    bump('king');
    payout('king');
    if (!kingHit) bump('nohit');
    sfx('win');
    toast('打倒魚王！+$800', '售價恢復正常');
  }
}
function hint() {
  if (S.run) {
    const c = S.carry.type,
      R = S.run;
    if (bossOn() && kingZ >= bossZone.z) return slam < 1.2 ? '快離開紅圈！' : '站到 ⚔️ 攻擊魚王';
    if (c === 'wood') return '把木柴送去「下鍋」添火';
    if (brk) return '設備故障！站到紅色標籤處修理';
    if (sealSit()) return '海豹佔住櫃台，賣不出去！快把牠趕走';
    if (foxNear()) return '雪狐來偷湯了！快把牠趕走';
    if (needWood() && R.heat < 0.35) return '爐火快熄了！去搬木柴 🪵';
    if (workers.some((w) => w.g.visible && w.nap)) return '助手睡著了 💤 靠近叫醒';
    if (peak()) return '尖峰時段，售價 2 倍，快上菜！';
  }
  const c = S.carry,
    o = S.own;
  if (o.grill && c.type === 'tuna') return '把大魚送去「烤魚」';
  if (c.type === 'steak') return '把魚排端去「上菜」';
  if (!o.saw1) return '拖曳螢幕移動，停在黃框上裝第一把鋸子';
  if (c.type === 'meat') return '把魚肉送去「下鍋」';
  if (c.type === 'dish') return '把熱湯端去「上菜」';
  if (pads.some((p) => p.lock) && S.money >= slotCost() && !S.cash) return '設備位滿了，到「升級商店」加開或強化設備';
  if (pads.some((p) => p.open && S.money >= cost(p) - (S.paid[p.id] || 0))) return '錢夠了！停在黃框上購買';
  if (S.cash >= 100) return '去「收錢」';
  if (S.out >= 6) return '熱湯好了，去「端湯」';
  if (S.pile > 0 && !o.helper) return '去輸送帶尾端「取肉」';
  if (shopCan()) return '錢夠了！打開「升級商店」';
  if (S.run) return '去輸送帶尾端「取肉」';
  return o.tower
    ? '自由經營：挑戰 VIP 訂單、買滿商店升級'
    : o.grill
      ? '釣魚烤魚排，存錢蓋「燈塔餐廳」'
      : o.pond
        ? '到黃框蓋「烤台＋碼頭」'
        : '把營地升級到「大漁場」';
}
const look = V(0, 0, 0);
let lastDt = 0.016;
