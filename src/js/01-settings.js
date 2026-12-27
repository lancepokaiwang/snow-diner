'use strict';
/* 設定 */
const SKEY = 'snow-diner-set-v1',
  CFG = {
    lang: 'zh',
    music: 2,
    sound: 2,
    stick: 1,
    cam: 1,
    gfx: 0,
    shake: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1,
  };
try {
  Object.assign(CFG, JSON.parse(localStorage.getItem(SKEY)) || {});
} catch (e) {}
const saveCfg = () => {
  try {
    localStorage.setItem(SKEY, JSON.stringify(CFG));
  } catch (e) {}
};
