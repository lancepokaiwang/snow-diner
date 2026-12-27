/* 聲音 */
/* 全部聲音都用 WebAudio 即時合成，沒有外部音檔 */
let ac = null,
  bus = null;
const lastFx = {};
function buildBus() {
  const g = (v) => {
      const n = ac.createGain();
      n.gain.value = v;
      return n;
    },
    comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  const out = g(1.5);
  comp.connect(out).connect(ac.destination);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 9000;
  const fx = g(1),
    mu = g(1),
    duck = g(1);
  fx.connect(comp);
  mu.connect(lp).connect(duck).connect(comp);
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
    d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  bus = { fx, mu, lp, duck, nb };
  applyVol();
}
function applyVol() {
  if (!bus) return;
  bus.fx.gain.value = [0, 0.35, 1][CFG.sound];
  bus.mu.gain.value = [0, 0.4, 1][CFG.music];
}
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/* 單音：f 起始頻率、to 滑到的頻率、d 長度、v 音量、at 延遲 */
function tone(
  f,
  { to = 0, d = 0.12, v = 0.12, type = 'sine', at = 0, a = 0.004, out = bus.fx, t0 = ac.currentTime } = {},
) {
  const t = t0 + at,
    o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + a + d + 0.02);
}
function hiss(
  f,
  { to = 0, d = 0.12, v = 0.12, q = 1, type = 'bandpass', at = 0, a = 0.004, out = bus.fx, t0 = ac.currentTime } = {},
) {
  const t = t0 + at,
    o = ac.createBufferSource(),
    b = ac.createBiquadFilter(),
    g = ac.createGain();
  o.buffer = bus.nb;
  o.loop = true;
  b.type = type;
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  if (to) b.frequency.exponentialRampToValueAtTime(to, t + d);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  o.connect(b).connect(g).connect(out);
  o.start(t, Math.random() * 0.8);
  o.stop(t + a + d + 0.02);
}
const arp = (ms, gap, o) => ms.forEach((m, i) => tone(hz(m), Object.assign({}, o, { at: (o.at || 0) + i * gap })));
const FX = {
  cheer: () => {
    for (let i = 0; i < 7; i++)
      tone(380 + Math.random() * 420, {
        to: 620 + Math.random() * 500,
        d: 0.22 + Math.random() * 0.2,
        v: 0.018,
        type: 'sawtooth',
        at: Math.random() * 0.14,
        a: 0.05,
      });
    hiss(1400, { to: 2400, d: 0.45, v: 0.05, a: 0.09, q: 0.6 });
  },
  aww: () => {
    for (let i = 0; i < 6; i++)
      tone(420 + Math.random() * 160, {
        to: 230 + Math.random() * 60,
        d: 0.55,
        v: 0.02,
        type: 'sawtooth',
        at: Math.random() * 0.08,
        a: 0.08,
      });
  },
  full: () => {
    tone(150, { to: 90, d: 0.1, v: 0.16, type: 'triangle' });
    hiss(500, { d: 0.06, v: 0.08 });
  },
  till: () => {
    hiss(3000, { d: 0.04, v: 0.1 });
    tone(2100, { d: 0.25, v: 0.07, at: 0.05 });
    tone(2640, { d: 0.35, v: 0.05, at: 0.1 });
  },
  hire: () => {
    arp([67, 71, 74], 0.09, { d: 0.2, v: 0.1, type: 'triangle' });
    tone(hz(79), { to: hz(83), d: 0.25, v: 0.08, at: 0.3, type: 'square' });
  },
  knife: () => {
    [0, 0.09, 0.18].forEach((at) => hiss(5200, { to: 3200, d: 0.06, v: 0.12, at, q: 3 }));
  },
  stove: () => {
    tone(90, { to: 180, d: 0.4, v: 0.16, type: 'sawtooth', a: 0.1 });
    hiss(700, { to: 2600, d: 0.5, v: 0.12, a: 0.1 });
  },
  dockup: () => {
    hiss(500, { to: 1800, d: 0.4, v: 0.16, q: 0.7 });
    arp([60, 67, 72], 0.1, { d: 0.3, v: 0.09, at: 0.2 });
  },
  cardup: () => {
    arp([72, 75, 79, 84], 0.06, { d: 0.3, v: 0.1, type: 'triangle' });
    hiss(3000, { to: 7000, d: 0.45, v: 0.05, a: 0.1 });
  },
  ward: () => {
    arp([88, 84, 91], 0.11, { d: 0.6, v: 0.08 });
    tone(330, { to: 660, d: 0.5, v: 0.06, a: 0.1 });
  },
  rescue: () => {
    [0, 0.11].forEach((at) => tone(880, { to: 1320, d: 0.1, v: 0.09, type: 'square', at }));
    arp([76, 79, 84], 0.07, { d: 0.25, v: 0.1, type: 'triangle', at: 0.24 });
  },
  fireout: () => {
    hiss(3200, { to: 300, d: 0.8, v: 0.2, q: 0.5 });
    tone(180, { to: 50, d: 0.6, v: 0.14, type: 'triangle' });
  },
  relight: () => {
    hiss(400, { to: 2400, d: 0.35, v: 0.16, q: 0.6 });
    tone(120, { to: 240, d: 0.3, v: 0.12, type: 'triangle' });
  },
  shimmer: () => {
    for (let i = 0; i < 7; i++) tone(1900 + i * 260, { d: 0.18, v: 0.03, at: i * 0.045 });
  },
  splash: () => {
    hiss(1200, { to: 350, d: 0.28, v: 0.05, q: 0.6 });
    tone(300, { to: 140, d: 0.14, v: 0.03 });
  },
  half: () => arp([76, 83], 0.14, { d: 0.5, v: 0.07 }),
  hurry: () => {
    [0, 0.16].forEach((at) => tone(1180, { d: 0.09, v: 0.09, type: 'square', at }));
  },
  near: () => arp([79, 81, 83], 0.06, { d: 0.12, v: 0.08, type: 'triangle' }),
  lostcombo: () => tone(520, { to: 300, d: 0.18, v: 0.06, type: 'triangle' }),
  rage: () => {
    tone(140, { to: 40, d: 1.2, v: 0.32, type: 'sawtooth', a: 0.04 });
    tone(210, { to: 62, d: 1.1, v: 0.14, type: 'square', a: 0.05 });
    hiss(400, { to: 120, d: 1.1, v: 0.28, q: 0.6 });
  },
  swoosh: () => hiss(600, { to: 2600, d: 0.22, v: 0.09, a: 0.06 }),
  wear: () => {
    hiss(1800, { to: 900, d: 0.16, v: 0.1 });
    arp([76, 81], 0.09, { d: 0.2, v: 0.09, type: 'triangle', at: 0.08 });
  },
  load: () => arp([60, 64, 67, 72], 0.07, { d: 0.3, v: 0.09 }),
  evseal: () => {
    [0, 0.2, 0.33].forEach((at) => tone(300, { to: 200, d: 0.13, v: 0.1, type: 'sawtooth', at }));
    arp([60, 59, 58], 0.12, { d: 0.2, v: 0.07, type: 'square', at: 0.55 });
  },
  evjam: () => {
    for (let i = 0; i < 5; i++) tone(900 - i * 110, { d: 0.05, v: 0.08, type: 'square', at: i * 0.08 });
    hiss(300, { d: 0.4, v: 0.16, at: 0.4 });
  },
  evrush: () => arp([72, 76, 79, 84, 79, 84, 88], 0.07, { d: 0.16, v: 0.09, type: 'square' }),
  calm: () => arp([76, 79, 83, 86], 0.13, { d: 0.5, v: 0.06 }),
  ach: () => {
    arp([79, 84, 88, 91, 96], 0.075, { d: 0.4, v: 0.11, type: 'triangle' });
    arp([72, 76, 79], 0, { d: 0.9, v: 0.05, at: 0.3 });
  },
  combo: (n) => arp([72 + n, 76 + n, 79 + n], 0.045, { d: 0.14, v: 0.09, type: 'square' }),
  scooter: () => {
    tone(130, { to: 260, d: 0.35, v: 0.08, type: 'sawtooth' });
    tone(990, { d: 0.08, v: 0.07, type: 'square', at: 0.08 });
    tone(990, { d: 0.12, v: 0.07, type: 'square', at: 0.2 });
  },
  click: () => {
    tone(620, { to: 880, d: 0.05, v: 0.09, type: 'triangle' });
  },
  open: () => tone(330, { to: 620, d: 0.12, v: 0.08, type: 'triangle' }),
  deny: () => {
    tone(190, { d: 0.09, v: 0.1, type: 'square' });
    tone(150, { d: 0.14, v: 0.1, type: 'square', at: 0.1 });
  },
  step: () => hiss(900, { d: 0.04, v: 0.022, q: 0.8 }),
  pick: (n) => {
    tone(420 * Math.pow(2, Math.min(n || 0, 36) / 26), {
      to: 640 * Math.pow(2, Math.min(n || 0, 36) / 26),
      d: 0.06,
      v: 0.085,
      type: 'triangle',
    });
  },
  fish: (n) => {
    hiss(1500, { to: 500, d: 0.12, v: 0.09 });
    tone(500 + (n || 0) * 12, { to: 260, d: 0.09, v: 0.07 });
  },
  wood: () => {
    tone(210, { to: 120, d: 0.07, v: 0.16, type: 'triangle' });
    hiss(1200, { d: 0.03, v: 0.06 });
  },
  cook: () => {
    hiss(4200, { to: 2600, d: 0.16, v: 0.055, q: 0.7 });
    tone(260, { to: 150, d: 0.07, v: 0.08 });
  },
  plate: (n) => {
    tone(1250 + ((n || 0) % 5) * 120, { d: 0.09, v: 0.06 });
    tone(2500, { d: 0.05, v: 0.03 });
  },
  fuel: () => {
    hiss(700, { to: 1800, d: 0.35, v: 0.13, q: 0.6 });
    tone(110, { to: 180, d: 0.25, v: 0.1, type: 'triangle' });
  },
  saw: () => {
    tone(150, { to: 95, d: 0.13, v: 0.05, type: 'sawtooth' });
    hiss(2600, { to: 900, d: 0.12, v: 0.075, q: 1.5 });
  },
  splat: () => hiss(600, { to: 180, d: 0.13, v: 0.13, q: 0.7 }),
  coin: () => {
    const f = 1050 + Math.random() * 260;
    tone(f, { d: 0.05, v: 0.05, type: 'square' });
    tone(f * 1.5, { d: 0.1, v: 0.04, type: 'square', at: 0.045 });
  },
  sale: () => {
    tone(1320, { d: 0.07, v: 0.045 });
    tone(1760, { d: 0.12, v: 0.045, at: 0.05 });
  },
  pay: (x) => tone(280 + 620 * (x || 0), { d: 0.05, v: 0.09, type: 'triangle' }),
  build: () => {
    [0, 0.1, 0.2].forEach((at) => {
      hiss(1500, { d: 0.05, v: 0.16, at });
      tone(230, { to: 120, d: 0.07, v: 0.16, type: 'triangle', at });
    });
    arp([72, 76, 79, 84], 0.07, { d: 0.24, v: 0.11, type: 'triangle', at: 0.32 });
  },
  upgrade: () => arp([67, 72, 76, 79], 0.055, { d: 0.18, v: 0.11, type: 'triangle' }),
  remove: () => {
    tone(330, { to: 110, d: 0.25, v: 0.12, type: 'triangle' });
    hiss(500, { to: 160, d: 0.25, v: 0.12 });
  },
  day: () => {
    arp([72, 76, 79], 0.12, { d: 0.3, v: 0.1, type: 'triangle' });
    tone(1568, { d: 0.7, v: 0.06, at: 0.38 });
  },
  goal: () => arp([72, 76, 79, 84, 88], 0.08, { d: 0.32, v: 0.11, type: 'triangle' }),
  raise: () => {
    tone(220, { to: 880, d: 0.4, v: 0.09, type: 'sawtooth' });
    arp([79, 84], 0.1, { d: 0.25, v: 0.1, type: 'square', at: 0.38 });
  },
  win: () => {
    arp([67, 72, 76, 79, 76, 79, 84], 0.13, { d: 0.36, v: 0.12, type: 'triangle' });
    arp([60, 64, 67], 0, { d: 1.2, v: 0.07, at: 0.9 });
  },
  lose: () => arp([67, 63, 60, 55], 0.19, { d: 0.4, v: 0.11, type: 'triangle' }),
  close: () => arp([76, 72], 0.13, { d: 0.35, v: 0.09, type: 'triangle' }),
  tick: (n) => tone(n <= 1 ? 1500 : 1050, { d: 0.06, v: 0.12, type: 'square' }),
  storm: () => hiss(500, { to: 1500, d: 1.4, v: 0.2, q: 1.6, a: 0.35 }),
  alarm: () => [0, 0.17, 0.34].forEach((at) => tone(at === 0.17 ? 660 : 880, { d: 0.12, v: 0.08, type: 'square', at })),
  bell: () => [0, 0.13, 0.26, 0.39].forEach((at) => tone(1900, { d: 0.12, v: 0.07, type: 'triangle', at })),
  ratchet: () => {
    hiss(2400, { d: 0.035, v: 0.1, q: 3 });
    tone(420, { d: 0.03, v: 0.06, type: 'square' });
  },
  fixed: () => arp([76, 83], 0.08, { d: 0.22, v: 0.11, type: 'triangle' }),
  bark: () => {
    [0, 0.17].forEach((at) => tone(330, { to: 210, d: 0.12, v: 0.12, type: 'sawtooth', at }));
  },
  shoo: () => {
    tone(560, { to: 1500, d: 0.2, v: 0.1, type: 'triangle' });
    hiss(1200, { to: 3000, d: 0.18, v: 0.07 });
  },
  snore: () => {
    tone(105, { to: 75, d: 0.5, v: 0.12, type: 'sawtooth', a: 0.12 });
  },
  wake: () => arp([74, 81], 0.07, { d: 0.14, v: 0.1, type: 'triangle' }),
  order: () => arp([84, 79, 84], 0.1, { d: 0.2, v: 0.09 }),
  orderOk: () => arp([79, 84, 88, 91], 0.07, { d: 0.28, v: 0.11, type: 'triangle' }),
  orderNo: () => arp([64, 58], 0.16, { d: 0.3, v: 0.1, type: 'sawtooth' }),
  gold: () => arp([84, 88, 91, 96], 0.05, { d: 0.25, v: 0.08 }),
  bulk: () => arp([76, 79, 84], 0.05, { d: 0.18, v: 0.1, type: 'square' }),
  roar: () => {
    tone(95, { to: 48, d: 0.9, v: 0.3, type: 'sawtooth', a: 0.05 });
    hiss(260, { to: 110, d: 0.9, v: 0.25, q: 0.8, a: 0.05 });
  },
  warn: () => [0, 0.2, 0.4].forEach((at, i) => tone(520 + i * 150, { d: 0.12, v: 0.1, type: 'square', at })),
  slam: () => {
    tone(120, { to: 32, d: 0.45, v: 0.5 });
    hiss(300, { to: 70, d: 0.4, v: 0.4, q: 0.5 });
  },
  hit: () => {
    hiss(1900, { to: 700, d: 0.07, v: 0.12 });
    tone(190 + Math.random() * 70, { to: 110, d: 0.07, v: 0.12, type: 'square' });
  },
  hurt: () => tone(620, { to: 120, d: 0.4, v: 0.14, type: 'square' }),
  shuffle: () => {
    for (let i = 0; i < 9; i++) hiss(2200 + i * 160, { d: 0.035, v: 0.09, at: i * 0.035 });
  },
  deal: () => [0, 0.1, 0.2].forEach((at) => hiss(1400, { to: 3600, d: 0.12, v: 0.13, at })),
  flip: () => {
    hiss(3200, { to: 1300, d: 0.07, v: 0.15 });
  },
  charge: (q) => {
    tone(q === 3 ? 110 : 150, { to: q === 3 ? 880 : 600, d: q === 3 ? 1.1 : 0.6, v: 0.1, type: 'sawtooth', a: 0.1 });
    hiss(400, { to: 5000, d: q === 3 ? 1.1 : 0.6, v: 0.1, a: 0.15 });
  },
  reveal: (q) => {
    if (q === 0) tone(523, { d: 0.14, v: 0.09, type: 'triangle' });
    else if (q === 1) arp([72, 79], 0.07, { d: 0.26, v: 0.11, type: 'triangle' });
    else if (q === 2) {
      arp([69, 73, 76, 81], 0.065, { d: 0.42, v: 0.12, type: 'triangle' });
      tone(1760, { d: 0.7, v: 0.04, at: 0.25 });
    } else {
      tone(65, { to: 38, d: 0.7, v: 0.4 });
      arp([60, 67, 72, 76, 79, 84, 88, 91], 0.06, { d: 0.6, v: 0.12, type: 'triangle' });
      arp([72, 76, 79, 84], 0, { d: 1.7, v: 0.06, type: 'sawtooth', at: 0.5 });
      for (let i = 0; i < 10; i++) tone(2000 + Math.random() * 2400, { d: 0.3, v: 0.03, at: 0.5 + i * 0.11 });
    }
  },
  get: (q) => {
    arp(
      [72, 76, 79].map((m) => m + q * 2),
      0.05,
      { d: 0.25, v: 0.12, type: 'triangle' },
    );
    tone(hz(84 + q * 2), { d: 0.6, v: 0.08, at: 0.17 });
  },
};
const UIFX = new Set(['wear', 'load', 'cardup', 'ach', 'click', 'open', 'deny', 'upgrade']),
  GAP = {
    cheer: 0.7,
    full: 0.8,
    splash: 0.5,
    till: 0.5,
    step: 0.12,
    saw: 0.08,
    coin: 0.06,
    sale: 0.09,
    ratchet: 0.16,
    cook: 0.05,
    hit: 0.08,
    snore: 1.5,
    splat: 0.1,
    deny: 0.4,
  };
function sfx(n, x) {
  if (!CFG.sound || !ac || !bus || (onTitle && !UIFX.has(n)) || ac.state !== 'running') return;
  const t = ac.currentTime;
  if (t - (lastFx[n] ?? -9) < (GAP[n] || 0.04)) return;
  lastFx[n] = t;
  FX[n](x);
}
/* 背景音樂：原創旋律，八分音符步進。數字是 C 大調音階級數（0＝中央 C，7＝高八度），- 是休止 */
const DEG = [0, 2, 4, 5, 7, 9, 11],
  deg = (n) => 60 + 12 * Math.floor(n / 7) + DEG[((n % 7) + 7) % 7],
  bars = (q) =>
    q
      .trim()
      .split(/\s+/)
      .map((c) => (c === '-' ? null : +c));
/* 每首曲子：和弦、旋律，加上節奏型（x 有聲、- 休止，八分音符一格）。bass 是相對根音的半音 */
// prettier-ignore
const SONG={
 title:{bpm:84,ch:[3,4,2,5,3,4,0,0],mel:bars('7 - - 9 - - 8 - 6 - - 8 - - 7 - 6 - - 4 - - 6 - 5 - - - - 4 5 - 7 - - 9 - - 10 - 11 - - 8 - - 6 - 7 - - 4 - 2 - - 4 - - - - - - -'),soft:1},
 draw:{bpm:96,ch:[5,3,0,4],mel:bars('9 - 12 - 11 - 9 - 7 - 10 - 9 - 7 - 9 - 11 - 14 - 11 - 13 - 11 - 8 - - -'),soft:1,lead:'sine'},
 shop:{bpm:104,ch:[0,5,1,4],mel:bars('4 - 6 7 - 4 - - 2 - 4 5 - 7 - - 3 - 5 8 - 7 - 5 6 - 4 - 1 - - -'),lead:'sine',kick:'x--x--x-',snare:'--------',hat:'x-xxx-xx',bass:[0,null,null,7,null,null,7,null],v:.06},
 play:{bpm:118,ch:[0,4,5,3,0,4,3,4],mel:bars('4 - 2 4 7 - 4 - 6 - 4 6 8 - 6 - 7 - 5 7 9 - 7 5 5 - 7 - 8 7 5 - 4 - 2 4 7 - 9 - 8 - 6 - 4 - 6 8 7 5 3 5 7 - 8 - 6 - 8 - 6 4 - -'),kick:'x---x---',snare:'--x---x-',hat:'xxxxxxxx',bass:[0,null,7,null,0,null,7,12],chop:1},
 play2:{bpm:112,ch:[0,3,5,4,3,0,1,4],mel:bars('7 - 9 - 7 4 2 - 5 - 7 - 10 9 7 - 9 - - 7 5 - 4 5 6 - 8 - 4 - - - 10 9 7 - 5 - 7 9 11 - 9 7 4 - - - 8 - 7 5 3 - 5 - 6 4 6 8 11 - - -'),kick:'x--x--x-',snare:'--x---x-',hat:'x-xxx-xx',bass:[0,null,null,0,null,7,12,null],chop:1},
 free:{bpm:106,ch:[3,0,4,5],mel:bars('5 - 7 9 - 7 5 - 4 - 7 - 9 - - - 6 - 8 - 11 - 8 6 7 - 5 - 4 - 2 -'),lead:'triangle',kick:'x---x---',snare:'----x---',hat:'-x-x-x-x',bass:[0,null,null,7,null,null,12,null],chop:1,v:.062},
 endless:{bpm:126,ch:[5,3,0,4],mel:bars('9 - 9 7 - 5 7 - 10 - 7 - 5 3 5 - 7 - 9 11 - 9 7 4 8 6 - 8 - 11 - -'),kick:'x-xx--x-',snare:'--x---xx',hat:'xxxxxxxx',bass:[0,null,12,0,null,12,7,10],chop:1,lead:'square',v:.03},
 storm:{bpm:122,ch:[5,5,3,2],mel:bars('12 - - 11 - 9 - - 12 - - 14 - 11 - - 10 - - 9 - 7 - - 8 - 9 - 6 - - -'),kick:'x--x----',snare:'----x---',hat:'x-x-x-x-',bass:[0,0,null,0,0,null,7,null],lead:'sine',v:.075,bell:1},
 seal:{bpm:138,ch:[0,0,4,0],mel:bars('4 - 3 - 4 - 0 - 2 3 4 - 7 - - - 6 - 5 - 6 - 1 - 4 6 7 - 0 - - -'),kick:'x---x---',snare:'--x---x-',hat:'--------',bass:[0,null,7,null,0,null,7,null],lead:'square',v:.032,oct:-12,tuba:1},
 jam:{bpm:144,ch:[1,1,5,2],mel:bars('8 8 - 8 7 - 8 - 10 - 8 7 5 - - - 9 9 - 9 7 - 5 - 6 - 8 - 6 8 9 -'),kick:'x-x-x-x-',snare:'---x---x',hat:'xxxxxxxx',bass:[0,null,0,12,null,0,7,0],lead:'sawtooth',v:.022,clank:1},
 rush:{bpm:164,ch:[0,3,4,4],mel:bars('7 7 9 7 11 - 9 7 10 10 9 7 5 - 7 9 11 - 11 13 11 9 8 6 8 9 11 - 13 - 11 -'),kick:'x-x-x-x-',snare:'--x---x-',hat:'xxxxxxxx',bass:[0,12,0,12,0,12,7,12],chop:1,lead:'square',v:.032},
 tense:{bpm:138,ch:[5,3,4,2,5,3,1,2],mel:bars('5 - 7 5 9 - 7 5 5 - 7 5 10 - 7 - 6 - 8 6 11 - 8 6 6 - 8 - 9 8 6 - 12 - 9 - 7 9 - 7 10 - 7 - 5 7 - 5 8 - 5 - 3 5 - 8 9 - 8 - 6 - 8 -'),kick:'x---x---',snare:'--x---x-',hat:'xxxxxxxx',bass:[0,0,7,0,0,0,7,12],dbl:1},
 boss:{bpm:152,ch:[5,5,3,4,1,5,2,2],mel:bars('5 5 - 5 7 - 5 - 5 5 - 5 8 7 5 - 3 3 - 3 7 - 5 - 4 4 - 4 8 - 6 - 8 8 - 10 8 - 5 - 9 - 7 - 5 - 7 9 9 - 8 - 6 - 8 - 6 6 - 6 9 8 6 -'),kick:'x--xx---',snare:'--x---x-',hat:'xxxxxxxx',bass:[0,0,7,0,0,0,7,12],dbl:1,edge:1},
 rage:{bpm:176,ch:[5,3,1,2],mel:bars('12 - 12 11 12 - 9 - 10 - 10 9 10 12 10 - 8 10 12 - 15 - 12 10 11 - 9 - 8 9 11 13'),kick:'x-xxx-x-',snare:'--x---xx',hat:'xxxxxxxx',bass:[0,0,12,0,0,12,0,12],dbl:1,edge:1,lead:'sawtooth',v:.03},
 over:{bpm:76,ch:[5,3,0,4],mel:bars('9 - - 7 - - 5 - 7 - - 5 - - 3 - 4 - - 2 - - 4 - 6 - - - - - - -'),soft:1},
 party:{bpm:132,ch:[0,3,4,0],mel:bars('7 - 9 11 - 11 9 7 10 - 12 10 9 - 7 - 11 - 8 11 13 - 11 - 14 - 11 9 7 - - -'),kick:'x---x---',snare:'--x---x-',hat:'xxxxxxxx',bass:[0,null,7,null,0,null,7,12],chop:1}};
let mus = { song: null, step: 0, next: 0 };
/* 依狀態選曲：魚王 > 最後倒數 > 尖峰 > 當天事件 > 一般營業 */
let endSong = 'over';
function wantSong() {
  if (onTitle) return 'title';
  const R = S.run;
  if ($('shop').style.display === 'flex') return 'shop';
  if (!R) return clock % 360 < 180 ? 'free' : 'play2';
  if (R.phase === 'over') return endSong;
  if (R.phase === 'cards') return 'draw';
  if (R.phase !== 'play') return mus.song || 'play';
  if (bossOn()) return R.bossHp < (R.bossMax || 500) / 2 ? 'rage' : 'boss';
  if (R.t < 15 && R.earned < R.target) return 'tense';
  if (peak()) return 'rush';
  for (const k of ['storm', 'jam', 'seal']) if (evOn(k) && !(k === 'seal' && has('seal'))) return k;
  return R.day > 7 ? 'endless' : R.day % 2 ? 'play' : 'play2';
}
function playStep(k, st, t) {
  const g = SONG[k],
    b = st % g.mel.length,
    bar = b >> 3,
    i = b % 8,
    root = g.ch[bar % g.ch.length],
    o = { out: bus.mu, t0: t },
    len = 30 / g.bpm,
    m = g.mel[b],
    bass = deg(root) - (root > 3 ? 24 : 12) - (root > 3 ? 0 : 0),
    hit = (q) => q && q[i] === 'x';
  if (m !== null) {
    const f = hz(deg(m) + (g.oct || 0));
    tone(f, {
      ...o,
      d: g.soft ? 0.9 : g.lead === 'sawtooth' || g.lead === 'square' ? 0.18 : 0.26,
      v: g.v || (g.soft ? 0.06 : 0.072),
      type: g.lead || 'triangle',
    });
    if (!g.oct) tone(f * 2, { ...o, d: g.soft ? 0.5 : 0.1, v: 0.016 });
    if (g.edge) tone(f, { ...o, d: 0.14, v: 0.022, type: 'square' });
    if (g.bell) tone(f * 3, { ...o, d: 0.6, v: 0.012 });
  }
  if (g.soft) {
    if (i === 0) {
      tone(hz(bass), { ...o, d: 2.2, v: 0.07, type: 'triangle' });
      [0, 2, 4].forEach((n) => tone(hz(deg(root + n) - 12), { ...o, d: 2.4, v: 0.02, a: 0.25, type: 'triangle' }));
    }
    tone(hz(deg(root + [0, 2, 4, 7][i % 4])), { ...o, d: 0.35, v: 0.016 });
    return;
  }
  const bn = g.bass?.[i];
  if (bn !== null && bn !== undefined)
    tone(hz(bass + bn), {
      ...o,
      d: g.dbl ? 0.12 : 0.2,
      v: g.tuba ? 0.12 : 0.095,
      type: g.tuba ? 'sawtooth' : 'triangle',
    });
  if (g.chop && i % 2 === 1)
    [0, 2, 4].forEach((n) => tone(hz(deg(root + n)), { ...o, d: 0.07, v: 0.017, type: 'triangle' }));
  if (hit(g.kick)) tone(125, { ...o, to: 45, d: 0.12, v: 0.12 });
  if (hit(g.snare)) hiss(1800, { ...o, d: 0.08, v: g.dbl ? 0.06 : 0.04, q: 0.8 });
  if (hit(g.hat)) hiss(8000, { ...o, d: 0.025, v: i % 2 ? 0.022 : 0.012, type: 'highpass' });
  if (g.clank && (i === 3 || i === 6)) tone(1480, { ...o, d: 0.09, v: 0.022, type: 'square' });
  if (g.dbl && st % 2 === 1) hiss(8000, { ...o, d: 0.02, v: 0.012, type: 'highpass', at: len / 2 });
}
/* 環境聲：持續的噪音層，音量跟著場面走 */
function buildAmb() {
  const mk = (type, f, q) => {
    const o = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = ac.createGain();
    o.buffer = bus.nb;
    o.loop = true;
    o.playbackRate.value = 0.6 + Math.random() * 0.3;
    b.type = type;
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.value = 0;
    o.connect(b).connect(g).connect(bus.fx);
    o.start();
    return { b, g };
  };
  bus.amb = {
    wind: mk('bandpass', 420, 1.4),
    crowd: mk('bandpass', 620, 0.9),
    lake: mk('lowpass', 380, 0.4),
    boil: mk('bandpass', 260, 2.5),
  };
}
let crackT = 0;
function ambTick(now) {
  const A = bus.amb,
    live = !onTitle && !anyModal(),
    w = Math.sin(now * 0.7) + Math.sin(now * 1.9) * 0.5,
    set = (k, v) => A[k].g.gain.setTargetAtTime(live ? v : 0, now, 0.35),
    p = hero.position;
  const st = live && storm();
  set('wind', st ? 0.13 + 0.035 * w : 0.012 + 0.004 * w);
  A.wind.b.frequency.setTargetAtTime(st ? 560 + 240 * w : 380, now, 0.3);
  set('crowd', 0.007 + Math.min(0.022, S.served * 0.00004) + (peak() ? 0.02 : 0) + Math.max(0, p.z) * 0.0016);
  set('lake', p.z < -4 ? Math.min(0.06, (-4 - p.z) * 0.014) * (1 + 0.4 * Math.sin(now * 0.9)) : 0);
  const heat = !needWood() || S.run.heat > 0,
    near = Math.max(0, 1 - Math.hypot(p.x, p.z + 1.4) / 6);
  set('boil', S.raw > 0 && heat ? 0.05 * near : 0);
  if (live && CFG.sound && heat && now > crackT) {
    crackT = now + 0.08 + Math.random() * (needWood() ? 0.25 : 0.6);
    hiss(2500 + Math.random() * 3000, { d: 0.015, v: 0.02 + 0.05 * near, q: 4 });
  }
}
function musicTick() {
  if (!bus || ac.state !== 'running') return;
  if (!bus.amb) buildAmb();
  const now = ac.currentTime;
  ambTick(now);
  if (!CFG.music) return;
  const want = wantSong();
  if (!mus.song || mus.next < now - 0.3) {
    mus.song = mus.song || want;
    mus.next = now + 0.06;
  }
  const muff =
    !onTitle &&
    anyModal() &&
    $('shop').style.display !== 'flex' &&
    (!S.run || S.run.phase === 'play' || S.run.phase === 'choice');
  bus.lp.frequency.setTargetAtTime(muff ? 650 : 9000, now, 0.12);
  while (mus.next < now + 0.22) {
    if (want !== mus.song && mus.step % 8 === 0) {
      mus.song = want;
      mus.step = 0;
    }
    playStep(mus.song, mus.step, mus.next);
    mus.next += 30 / SONG[mus.song].bpm;
    mus.step++;
  }
}
setInterval(musicTick, 60);
const unlockAudio = () => {
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      buildBus();
    }
    if (ac.state !== 'running' && !document.hidden) ac.resume();
  } catch (e) {}
};
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlockAudio, true);
document.addEventListener('visibilitychange', () => {
  if (ac) document.hidden ? ac.suspend() : ac.resume();
});
addEventListener(
  'click',
  (e) => {
    const b = e.target.closest?.('button');
    if (b && !b.disabled && !b.closest('#deck,#shopList')) sfx('click');
  },
  true,
);
