/* 狀態與升級 */
const HOME = [pilePos, V(3.7, 0, -0.5), V(-4.2, 0, 5.9), V(5.1, 0, -7.8), V(0.7, 0, -6.3)];
const pads = [
  { id: 'saw1', name: '鋸子 1', cost: 60, pos: V(-2.4, 0, -4.2), need: null },
  { id: 'saw2', name: '鋸子 2', cost: 150, pos: V(-2.4, 0, -4.2), need: 'saw1' },
  { id: 'bag', name: '大背包', cost: 200, pos: V(5.15, 0, 2.4), need: 'saw1' },
  { id: 'saw3', name: '鋸子 3', cost: 350, pos: V(-2.4, 0, -4.2), need: 'saw2' },
  { id: 'stove', name: '快速爐', cost: 300, pos: V(-2.4, 0, -2.4), need: 'saw2' },
  { id: 'helper', name: '搬肉助手', cost: 500, pos: V(5.15, 0, 0.8), need: 'bag' },
  { id: 'pond', name: '大漁場', cost: 1500, pos: V(1.2, 0, -4.4), need: 'saw3' },
  { id: 'grill', name: '烤台＋碼頭', cost: 600, pos: V(5.15, 0, -0.8), need: 'pond' },
  { id: 'waiter', name: '送湯助手', cost: 900, pos: V(5.15, 0, 4), need: 'grill' },
  { id: 'clerk', name: '收銀助手', cost: 1200, pos: V(-5.2, 0, 5.9), need: 'grill' },
  { id: 'angler', name: '釣魚助手', cost: 800, pos: V(5.6, 0, -3.6), need: 'grill' },
  { id: 'server', name: '魚排助手', cost: 900, pos: V(-0.7, 0, -6.3), need: 'grill' },
  { id: 'tower', name: '燈塔餐廳', cost: 6000, pos: V(-1, 0, -8), need: 'grill' },
];
const KEY = 'snow-diner-v1';
const fresh = () => ({
  money: 60,
  paid: {},
  own: {},
  pile: 0,
  raw: 0,
  out: 0,
  sell: 0,
  cash: 0,
  time: 0,
  served: 0,
  carry: { type: null, n: 0 },
  won: false,
  tuna: 0,
  steak: 0,
  dock: 40,
  dv: {},
  sx: 0,
  sellSteak: 0,
  lv: { speed: 0, bag: 0, price: 0, train: 0 },
  noHold: false,
  run: null,
});
const RKEY = 'snow-diner-run-v2',
  MKEY = 'snow-diner-meta-v1',
  DAY = 90,
  BASE = [550, 1300, 2600, 5000, 10500, 19000, 8000];
/* 難度：目標倍率與新增規則 */
const LV = [
  [1, '標準規則'],
  [1.2, '第 2～6 天每天都有事件'],
  [1.4, '設備價格 +30%'],
  [1.6, '助手會累，睡著要靠近叫醒'],
  [1.8, '每天同時發生兩種事件'],
  [2, '魚王更耐打'],
];
const lvMul = (l) => (l <= 6 ? LV[l - 1][0] : 2 * Math.pow(1.15, l - 6)),
  lvText = (l) => LV[Math.min(l, 6) - 1][1];
const KITS = [
  { id: 'std', i: '👨‍🍳', n: '小廚師', d: '沒有特長，也沒有缺點', lv: 0 },
  { id: 'porter', i: '💪', n: '搬運工', d: '背包容量 +10，移動速度 −12%', lv: 1 },
  { id: 'fisher', i: '🎣', n: '釣客', d: '開局就有烤台（不佔設備位），湯的售價 −20%', lv: 2 },
  { id: 'boss', i: '👩‍💼', n: '老闆娘', d: '設備位 +1，每天目標 +10%', lv: 3 },
];
const STAFF = ['helper', 'waiter', 'clerk', 'angler', 'server'],
  DEV = ['saw2', 'saw3', 'bag', 'stove', 'helper', 'grill', 'waiter', 'clerk', 'angler', 'server'];
const EV = {
  storm: ['🌨️', '暴風雪', '爐火會熄滅，熄火後鍋子和助手全部停工。搬木柴去「下鍋」添火'],
  seal: ['🦭', '海豹佔櫃台', '海豹坐上櫃台就賣不出東西，靠近才能趕走'],
  jam: ['🔧', '設備故障', '鍋子、烤台或櫃台會壞掉，站過去 1.5 秒才能修好'],
  rush: ['📣', '尖峰時段', '📣 變成綠色時售價 2 倍，其餘時間 8 折，請先囤貨'],
  boss: ['👑', '魚王', '打倒牠之前售價減半；站到 ⚔️ 攻擊，看到紅圈就閃開'],
  fox: ['🦊', '雪狐偷湯', '雪狐會叼走鍋邊的湯，囤越多偷越多，靠近就能趕走'],
  haul: ['🐟', '大豐收', '魚肉 3 倍、搬運量 1.5 倍，但售價 8 折'],
  taste: ['😋', '換口味', '客人每 15 秒輪流想吃湯或魚排，想吃的售價 +60%，另一種 −40%'],
  dark: ['🔌', '停電', '助手停工，但你的移動速度 +30%、售價 +30%'],
};
/* 出現條件，沒列出的隨時可以出現；EVBAN 是不會同一天出現的組合 */
const EVOK = {
    taste: () => !!S.own.grill,
    dark: () => !has('solo') && STAFF.filter((k) => S.own[k]).length >= 2,
  },
  EVBAN = [
    ['storm', 'dark'],
    ['rush', 'taste'],
  ];
let META = { lv: 1, best: 0 };
const freshRun = (lv = 1, kit = 'std') => {
  const f = Object.assign(fresh(), {
    own: { saw1: true, pond: true },
    run: {
      lv,
      kit,
      day: 1,
      t: DAY,
      earned: 0,
      total: 0,
      cards: [],
      rar: {},
      clv: {},
      fame: 0,
      cb: 0,
      ct: 0,
      od: 0,
      phase: 'play',
      heat: 1,
      bossHp: 500,
      offer: [],
      bag: [],
      ev: [],
      next: [],
      road: [],
      rw: '',
      nextRw: '',
      calm: 0,
      push: 0,
      target: 0,
      picks: 0,
      rr: 0,
    },
  });
  if (kit === 'fisher') f.own.grill = true;
  return f;
};
let S = fresh(),
  booted = false;
// prettier-ignore
const CARDS=[
 {id:'solo',i:'🧑‍🍳',n:'一人廚房',d:'不能用任何助手，但所有售價變 {} 倍',v:[[1.4,1.55,1.7,2]],lv:0},
 {id:'last',i:'🌙',n:'打烊衝刺',d:'每天最後 20 秒售價 {} 倍，其餘時間 9 折',v:[[1.9,2.1,2.4,3]],lv:0},
 {id:'bowl',i:'🍜',n:'大碗公',d:'兩塊肉才煮一碗湯，但湯的售價變 {} 倍',v:[[2.2,2.4,2.7,3.3]],lv:0},
 {id:'full',i:'🛎️',n:'整批出清',d:'一次上菜每滿 25 份，其中 {} 份再收一次錢',v:[[10,14,18,25]],lv:0},
 {id:'light',i:'👟',n:'輕裝上陣',d:'移動速度 +{}%，但背包最多只能裝 {} 份',v:[[40,50,65,90],[14,16,20,28]],lv:0},
 {id:'big',i:'🎒',n:'貪心背包',d:'背包容量變 {} 倍，但背越多走越慢，最多慢 {}%',v:[[2,2.4,2.8,3.5],[30,25,15,5]],lv:0},
 {id:'fire',i:'🔥',n:'猛火快炒',d:'煮烤快 3 倍、售價 +{}%，但每天都要添木柴',v:[[10,18,28,45]],lv:0},
 {id:'magnet',i:'🧲',n:'磁力手套',d:'鈔票自動飛進口袋、拿取範圍 +40%，而且售價 +{}%',v:[[5,12,20,35]],lv:0},
 {id:'wage',i:'💼',n:'高薪團隊',d:'助手不會累、速度加倍，每天薪水是目標的 {}%，付不出就罷工一天',v:[[18,15,12,6]],lv:0},
 {id:'loan',i:'💰',n:'地下錢莊',d:'立刻拿到 ${}，但之後每天目標 +{}%',v:[[1200,1500,2000,3000],[15,15,12,8]],lv:0},
 {id:'chef',i:'🥩',n:'魚排名店',d:'魚排售價變 {} 倍，湯的售價減半',v:[[1.7,2,2.3,3]],lv:0},
 {id:'gold',i:'👑',n:'黃金魚潮',d:'每 12 秒來一條金魚，切完直接噴出 {} 碗湯的錢',v:[[12,15,19,28]],lv:1},
 {id:'sushi',i:'🍣',n:'生魚片',d:'魚肉不用煮，可以直接上菜，售價是湯的 {}%',v:[[90,110,135,180]],lv:1},
 {id:'late',i:'⏰',n:'延長營業',d:'每天多 {} 秒，但助手會累，睡著要叫醒',v:[[15,20,25,40]],lv:2},
 {id:'seal',i:'🦭',n:'收編海豹',d:'海豹不再搗亂，助手每趟搬 {} 倍',v:[[1.6,2,2.4,3]],lv:2},
 {id:'vip',i:'💎',n:'VIP 會員',d:'VIP 訂單更常出現、獎金變 {} 倍，但失敗一次賠 $300',v:[[1.6,2,2.5,4]],lv:3},
 {id:'combo',i:'⚡',n:'連擊上菜',d:'一次上菜滿 8 份算一次連擊，14 秒內接著上菜，售價每層 +{}%，最多 10 層',v:[[4,5,7,11]],lv:0},
 {id:'fame',i:'🌟',n:'人氣名店',d:'每賣出 100 份，售價永久 +{}%，最多 +{}%',v:[[2,2.5,3,4],[30,45,60,90]],lv:0},
 {id:'thrift',i:'🏷️',n:'二手設備',d:'設備、強化和設備位的價格 −{}%',v:[[25,35,45,60]],lv:0},
 {id:'early',i:'🌅',n:'早鳥優惠',d:'每天前 30 秒售價 {} 倍，其餘時間 9 折',v:[[1.7,1.9,2.2,2.9]],lv:0},
 {id:'runner',i:'🏃',n:'飛毛腿',d:'背包空著的時候，移動速度 +{}%',v:[[60,80,110,160]],lv:0},
 {id:'dice',i:'🎲',n:'幸運骰子',d:'每份餐點有 {}% 機率賣出 5 倍價錢，其他打 9 折',v:[[6,8,10,15]],lv:0},
 {id:'stew',i:'🍲',n:'慢火細燉',d:'煮湯速度減半，但湯的售價變 {} 倍',v:[[1.3,1.45,1.6,2]],lv:0},
 {id:'second',i:'🛟',n:'起死回生',d:'沒達標、加碼失敗或魚王沒倒時，自動多營業 {} 秒，每輪只能用一次',v:[[20,25,35,60]],lv:0},
 {id:'bank',i:'🏦',n:'錢滾錢',d:'每天打烊得到存款 {}% 的利息，最多 $4000',v:[[30,45,70,120]],lv:1},
 {id:'hero',i:'🦸',n:'危機處理',d:'修好設備、趕走海豹或叫醒助手，得到 {} 碗湯的錢',v:[[10,14,20,32]],lv:1},
 {id:'express',i:'🛵',n:'外送服務',d:'每 {} 秒自動送出 15 碗煮好的湯',v:[[8,7,5,3]],lv:1},
 {id:'meal',i:'🍱',n:'超值套餐',d:'湯和魚排交替賣出時，售價 +{}%',v:[[35,50,70,110]],lv:2},
 {id:'dock',i:'⚓',n:'深海漁場',d:'碼頭的魚上限和補魚速度加倍，魚排售價 +{}%',v:[[15,25,40,75]],lv:2},
 {id:'permit',i:'🏗️',n:'擴建許可',d:'設備位多 {} 格',v:[[1,2,3,4]],lv:2},
 {id:'hunter',i:'🗡️',n:'魚王獵人',d:'對魚王的傷害 +{}%，打倒後當天售價 2 倍',v:[[40,60,90,150]],lv:3},
 {id:'luck',i:'🍀',n:'幸運符',d:'抽卡機率提高 {} 階，重抽價格 −{}%',v:[[1,1,2,3],[30,50,60,80]],lv:3},
 /* 規則卡：m 是 [效果, 條件, 數值]，字串代表取 v 的第幾列；t 是觸發時機，獎勵以幾碗湯計價 */
 {id:'x01',i:'🥖',n:'招牌好味道',d:'售價 +{}%',v:[[12, 16, 22, 32]],lv:0,m:[['price','','0']]},
 {id:'x02',i:'🌄',n:'晨間特餐',d:'開店前 30 秒，售價 +{}%',v:[[40, 54, 72, 108]],lv:0,m:[['price','early','0']]},
 {id:'x03',i:'🌆',n:'晚餐尖峰',d:'最後 30 秒，售價 +{}%',v:[[45, 61, 81, 122]],lv:0,m:[['price','end','0']]},
 {id:'x04',i:'🧂',n:'重口味',d:'售價 +{}%；但移動速度 −10%',v:[[19, 26, 34, 51]],lv:0,m:[['price','','0'],['speed','',-10]]},
 {id:'x05',i:'🥣',n:'祖傳湯底',d:'湯的售價 +{}%',v:[[18, 24, 32, 49]],lv:0,m:[['soup','','0']]},
 {id:'x06',i:'🐟',n:'現撈鮮排',d:'魚排售價 +{}%',v:[[25, 34, 45, 68]],lv:0,m:[['steak','','0']]},
 {id:'x07',i:'🎽',n:'輕便圍裙',d:'移動速度 +{}%',v:[[14, 19, 25, 38]],lv:0,m:[['speed','','0']]},
 {id:'x08',i:'🧺',n:'大竹籃',d:'背包容量 +{}%',v:[[35, 47, 63, 94]],lv:0,m:[['cap','','0']]},
 {id:'x09',i:'🧤',n:'隔熱手套',d:'煮湯速度 +{}%；拿取範圍 +{}%',v:[[40, 54, 72, 108], [15, 20, 27, 40]],lv:0,m:[['cook','','0'],['reach','','1']]},
 {id:'x10',i:'🍳',n:'雙面烤盤',d:'烤魚速度 +{}%；魚排售價 +{}%',v:[[45, 61, 81, 122], [10, 14, 18, 27]],lv:0,m:[['grill','','0'],['steak','','1']]},
 {id:'x11',i:'📋',n:'排班表',d:'助手速度 +{}%',v:[[30, 40, 54, 81]],lv:0,m:[['staff','','0']]},
 {id:'x12',i:'🛒',n:'手推車',d:'助手搬運量 +{}%',v:[[40, 54, 72, 108]],lv:0,m:[['load','','0']]},
 {id:'x13',i:'💸',n:'窮則變',d:'存款低於 $300 時，售價 +{}%',v:[[35, 47, 63, 94]],lv:0,m:[['price','poor','0']]},
 {id:'x14',i:'💍',n:'財大氣粗',d:'存款超過 $2000 時，售價 +{}%',v:[[30, 40, 54, 81]],lv:0,m:[['price','rich','0']]},
 {id:'x15',i:'🏋️',n:'負重訓練',d:'背著 20 份以上時，移動速度 +{}%',v:[[28, 38, 50, 76]],lv:0,m:[['speed','heavy','0']]},
 {id:'x16',i:'🌬️',n:'空手快跑',d:'背包空著時，移動速度 +{}%；但背包容量 −10%',v:[[30, 40, 54, 81]],lv:0,m:[['speed','empty','0'],['cap','',-10]]},
 {id:'x17',i:'🏪',n:'小而美',d:'設備 3 種以下時，售價 +{}%',v:[[38, 51, 68, 103]],lv:0,m:[['price','small','0']]},
 {id:'x18',i:'🏭',n:'規模經濟',d:'設備 6 種以上時，售價 +{}%',v:[[28, 38, 50, 76]],lv:0,m:[['price','bigd','0']]},
 {id:'x19',i:'🧍',n:'親力親為',d:'沒有助手時，售價 +{}%',v:[[45, 61, 81, 122]],lv:0,m:[['price','nostaff','0']]},
 {id:'x20',i:'👪',n:'團隊合作',d:'助手 3 位以上時，售價 +{}%',v:[[28, 38, 50, 76]],lv:0,m:[['price','team','0']]},
 {id:'x21',i:'🥄',n:'湯品專賣',d:'沒有烤台時，湯的售價 +{}%',v:[[45, 61, 81, 122]],lv:0,m:[['soup','nogrill','0']]},
 {id:'x22',i:'📉',n:'絕地反攻',d:'營收未達目標一半時，售價 +{}%',v:[[22, 30, 40, 59]],lv:0,m:[['price','behind','0']]},
 {id:'x23',i:'🎉',n:'加班費',d:'達標之後，售價 +{}%',v:[[32, 43, 58, 86]],lv:0,m:[['price','ahead','0']]},
 {id:'x24',i:'📦',n:'薄利大堆',d:'櫃台有 30 份以上時，售價 +{}%',v:[[30, 40, 54, 81]],lv:0,m:[['price','stock','0']]},
 {id:'x25',i:'♨️',n:'湯滿為患',d:'煮好的湯超過 40 碗時，湯的售價 +{}%',v:[[40, 54, 72, 108]],lv:0,m:[['soup','pot','0']]},
 {id:'x26',i:'1️⃣',n:'單日特賣',d:'單數天，售價 +{}%；但雙數天，售價 −8%',v:[[34, 46, 61, 92]],lv:0,m:[['price','odd','0'],['price','even',-8]]},
 {id:'x27',i:'2️⃣',n:'雙日特賣',d:'雙數天，售價 +{}%；但單數天，售價 −8%',v:[[34, 46, 61, 92]],lv:0,m:[['price','even','0'],['price','odd',-8]]},
 {id:'x28',i:'🃏',n:'精兵主義',d:'強化卡 4 張以下時，售價 +{}%',v:[[28, 38, 50, 76]],lv:0,m:[['price','few','0']]},
 {id:'x29',i:'🔖',n:'殺價高手',d:'設備與強化價格 −{}%',v:[[18, 24, 32, 49]],lv:0,m:[['off','','0']]},
 {id:'x30',i:'🧯',n:'防災包',d:'花錢消災的費用 −{}%；修理速度 +{}%',v:[[35, 47, 63, 75], [50, 68, 90, 135]],lv:0,m:[['em','','0'],['fixs','','1']]},
 {id:'x31',i:'🪵',n:'耐燒木炭',d:'爐火消耗 −{}%；煮湯速度 +{}%',v:[[30, 40, 54, 75], [20, 27, 36, 54]],lv:0,m:[['cold','','0'],['cook','','1']]},
 {id:'x32',i:'🚧',n:'定期保養',d:'海豹與故障的間隔 +{}%',v:[[45, 61, 81, 122]],lv:0,m:[['calm','','0']]},
 {id:'x33',i:'🎟️',n:'集點卡',d:'每賣出 50 份，得到 {} 碗湯的錢',v:[[7, 9, 13, 19]],lv:0,t:'sold'},
 {id:'x34',i:'🔪',n:'磨刀霍霍',d:'每切 20 刀，得到 {} 碗湯的錢',v:[[8, 11, 14, 22]],lv:0,t:'cut'},
 {id:'x35',i:'🎊',n:'慶功宴',d:'每次達標時，得到 {} 碗湯的錢',v:[[40, 54, 72, 108]],lv:0,t:'goalhit'},
 {id:'x36',i:'🧧',n:'開店紅包',d:'每天開店時，得到 {} 碗湯的錢',v:[[30, 40, 54, 81]],lv:0,t:'open'},
 {id:'x37',i:'🧾',n:'設備補助',d:'每買 1 件設備，得到 {} 碗湯的錢',v:[[25, 34, 45, 68]],lv:0,t:'buy'},
 {id:'x38',i:'🩹',n:'保險理賠',d:'每次花錢消災或緊急處理後，得到 {} 碗湯的錢',v:[[16, 22, 29, 43]],lv:0,t:'spend'},
 {id:'x39',i:'⏳',n:'慢工細活',d:'每天營業秒數 +{}',v:[[8, 11, 14, 22]],lv:0,m:[['sec','','0']]},
 {id:'x40',i:'🥾',n:'雪地靴',d:'暴風雪時，移動速度 +{}%；暴風雪時，售價 +{}%',v:[[35, 47, 63, 94], [20, 27, 36, 54]],lv:0,m:[['speed','storm','0'],['price','storm','1']]},
 {id:'x41',i:'🌶️',n:'麻辣鍋底',d:'湯的售價 +{}%；但煮湯速度 −25%',v:[[34, 46, 61, 92]],lv:1,m:[['soup','','0'],['cook','',-25]]},
 {id:'x42',i:'🍋',n:'檸檬香煎',d:'魚排售價 +{}%；但烤魚速度 −20%',v:[[35, 47, 63, 94]],lv:1,m:[['steak','','0'],['grill','',-20]]},
 {id:'x43',i:'🛼',n:'直排輪',d:'移動速度 +{}%；但背包容量 −20%',v:[[30, 40, 54, 81]],lv:1,m:[['speed','','0'],['cap','',-20]]},
 {id:'x44',i:'🐫',n:'駱駝背包',d:'背包容量 +{}%；但移動速度 −12%',v:[[80, 108, 144, 216]],lv:1,m:[['cap','','0'],['speed','',-12]]},
 {id:'x45',i:'☕',n:'員工咖啡',d:'助手速度 +{}%；但售價 −6%',v:[[55, 74, 99, 148]],lv:1,m:[['staff','','0'],['price','',-6]]},
 {id:'x46',i:'🏗️',n:'大型推車',d:'助手搬運量 +{}%；但助手速度 −15%',v:[[85, 115, 153, 230]],lv:1,m:[['load','','0'],['staff','',-15]]},
 {id:'x47',i:'🎰',n:'孤注一擲',d:'加碼期間，售價 +{}%',v:[[45, 61, 81, 122]],lv:1,m:[['price','push','0']]},
 {id:'x48',i:'🌪️',n:'亂中取利',d:'有事件的日子，售價 +{}%',v:[[26, 35, 47, 70]],lv:1,m:[['price','trouble','0']]},
 {id:'x49',i:'🕊️',n:'歲月靜好',d:'沒有事件的日子，售價 +{}%',v:[[50, 68, 90, 135]],lv:1,m:[['price','calmd','0']]},
 {id:'x50',i:'🎩',n:'貴賓禮遇',d:'VIP 獎金 +{}%',v:[[90, 122, 162, 243]],lv:1,m:[['vipp','','0']]},
 {id:'x51',i:'🍾',n:'貴賓包廂',d:'VIP 訂單進行中，售價 +{}%',v:[[40, 54, 72, 108]],lv:1,m:[['price','vipon','0']]},
 {id:'x52',i:'🔥',n:'冬日暖爐',d:'爐火消耗 −{}%；暴風雪時，售價 +{}%',v:[[55, 74, 75, 75], [25, 34, 45, 68]],lv:1,m:[['cold','','0'],['price','storm','1']]},
 {id:'x53',i:'🧲',n:'長柄夾',d:'拿取範圍 +{}%；移動速度 +{}%',v:[[35, 47, 63, 94], [10, 14, 18, 27]],lv:1,m:[['reach','','0'],['speed','','1']]},
 {id:'x54',i:'🪤',n:'海豹圍欄',d:'海豹與故障的間隔 +{}%；但移動速度 −5%',v:[[90, 122, 162, 243]],lv:1,m:[['calm','','0'],['speed','',-5]]},
 {id:'x55',i:'🔩',n:'快拆零件',d:'修理速度 +{}%；海豹與故障的間隔 +{}%',v:[[150, 202, 270, 405], [20, 27, 36, 54]],lv:1,m:[['fixs','','0'],['calm','','1']]},
 {id:'x56',i:'🎯',n:'驅趕獎勵',d:'每趕走 1 隻海豹，得到 {} 碗湯的錢',v:[[18, 24, 32, 49]],lv:1,t:'seal'},
 {id:'x57',i:'⚒️',n:'維修津貼',d:'每修好 1 次故障，得到 {} 碗湯的錢',v:[[20, 27, 36, 54]],lv:1,t:'fix'},
 {id:'x58',i:'🪙',n:'金魚許願池',d:'每切開 1 條金魚，得到 {} 碗湯的錢',v:[[28, 38, 50, 76]],lv:1,t:'goldf'},
 {id:'x59',i:'🌋',n:'岩漿鍋',d:'煮湯速度 +{}%；湯的售價 +{}%；但爐火消耗 +40%',v:[[130, 176, 234, 351], [15, 20, 27, 40]],lv:2,m:[['cook','','0'],['soup','','1'],['cold','',40]]},
 {id:'x60',i:'⚓',n:'遠洋船隊',d:'碼頭補魚速度 +{}%；魚排售價 +{}%',v:[[90, 122, 162, 243], [20, 27, 36, 54]],lv:2,m:[['dock','','0'],['steak','','1']]},
 {id:'x61',i:'🍖',n:'炭火直烤',d:'背著 20 份以上時，魚排售價 +{}%',v:[[50, 68, 90, 135]],lv:2,m:[['steak','heavy','0']]},
 {id:'x62',i:'🚀',n:'火箭早餐',d:'開店前 30 秒，售價 +{}%；但最後 30 秒，售價 −15%',v:[[65, 88, 117, 176]],lv:2,m:[['price','early','0'],['price','end',-15]]},
 {id:'x63',i:'🌃',n:'深夜食堂',d:'最後 30 秒，售價 +{}%；但開店前 30 秒，售價 −15%',v:[[68, 92, 122, 184]],lv:2,m:[['price','end','0'],['price','early',-15]]},
 {id:'x64',i:'🏦',n:'資本家',d:'存款超過 $2000 時，售價 +{}%；但設備與強化價格 +12%',v:[[52, 70, 94, 140]],lv:2,m:[['price','rich','0'],['off','',12]]},
 {id:'x65',i:'🥀',n:'苦行僧',d:'存款低於 $300 時，售價 +{}%；但背包容量 −15%',v:[[65, 88, 117, 176]],lv:2,m:[['price','poor','0'],['cap','',-15]]},
 {id:'x66',i:'🤝',n:'黃金班底',d:'助手 3 位以上時，售價 +{}%；但設備與強化價格 +10%',v:[[45, 61, 81, 122]],lv:2,m:[['price','team','0'],['off','',10]]},
 {id:'x67',i:'🧘',n:'獨行俠',d:'沒有助手時，售價 +{}%；沒有助手時，移動速度 +{}%',v:[[75, 101, 135, 202], [15, 20, 27, 40]],lv:2,m:[['price','nostaff','0'],['speed','nostaff','1']]},
 {id:'x68',i:'📚',n:'百科全書',d:'強化卡 8 張以上時，售價 +{}%',v:[[45, 61, 81, 122]],lv:2,m:[['price','many','0']]},
 {id:'x69',i:'📯',n:'後勤部隊',d:'助手搬運量 +{}%；助手速度 +{}%',v:[[55, 74, 99, 148], [30, 40, 54, 81]],lv:2,m:[['load','','0'],['staff','','1']]},
 {id:'x70',i:'🎁',n:'貴賓回禮',d:'每完成 1 張 VIP 訂單，得到 {} 碗湯的錢',v:[[38, 51, 68, 103]],lv:2,t:'vip'},
 {id:'x71',i:'🌲',n:'伐木獎金',d:'每添 1 根木柴，得到 {} 碗湯的錢',v:[[4, 5, 7, 11]],lv:2,t:'wood'},
 {id:'x72',i:'🐉',n:'屠龍刀',d:'對魚王的傷害 +{}%；魚王在場時，售價 +{}%',v:[[70, 94, 126, 189], [50, 68, 90, 135]],lv:3,m:[['dmg','','0'],['price','boss','1']]},
 {id:'x73',i:'🦾',n:'機械手臂',d:'助手速度 +{}%；煮湯速度 +{}%',v:[[45, 61, 81, 122], [45, 61, 81, 122]],lv:3,m:[['staff','','0'],['cook','','1']]},
 {id:'x74',i:'🏔️',n:'雪山修行',d:'移動速度 +{}%；背包容量 +{}%；但每天目標 +5%',v:[[24, 32, 43, 65], [30, 40, 54, 81]],lv:3,m:[['speed','','0'],['cap','','1'],['goal','',5]]},
 {id:'x75',i:'🎭',n:'雙面人',d:'營收未達目標一半時，售價 +{}%；但達標之後，售價 −20%',v:[[38, 51, 68, 103]],lv:3,m:[['price','behind','0'],['price','ahead',-20]]},
 {id:'x76',i:'🥇',n:'乘勝追擊',d:'達標之後，售價 +{}%；但營收未達目標一半時，售價 −8%',v:[[62, 84, 112, 167]],lv:3,m:[['price','ahead','0'],['price','behind',-8]]},
 {id:'x77',i:'🧨',n:'豪賭之夜',d:'加碼期間，售價 +{}%；但每天目標 +6%',v:[[80, 108, 144, 216]],lv:3,m:[['price','push','0'],['goal','',6]]},
 {id:'x78',i:'🏰',n:'餐飲帝國',d:'設備 6 種以上時，售價 +{}%；但設備與強化價格 +10%',v:[[48, 65, 86, 130]],lv:3,m:[['price','bigd','0'],['off','',10]]},
 {id:'x79',i:'🪶',n:'極簡主義',d:'設備 3 種以下時，售價 +{}%；設備 3 種以下時，移動速度 +{}%',v:[[58, 78, 104, 157], [16, 22, 29, 43]],lv:3,m:[['price','small','0'],['speed','small','1']]},
 {id:'x80',i:'👑',n:'弒王賞金',d:'打倒魚王時，得到 {} 碗湯的錢',v:[[160, 216, 288, 432]],lv:3,t:'king'},
 {id:'x81',i:'⌛',n:'時間小偷',d:'每天營業秒數 +{}；但每天目標 +4%',v:[[12, 16, 22, 32]],lv:3,m:[['sec','','0'],['goal','',4]]},
 {id:'x82',i:'🌈',n:'彩虹湯',d:'湯的售價 +{}%；煮湯速度 +{}%；但每天目標 +6%',v:[[45, 61, 81, 122], [30, 40, 54, 81]],lv:4,m:[['soup','','0'],['cook','','1'],['goal','',6]]},
 {id:'x83',i:'🐋',n:'鯨吞大餐',d:'魚排售價 +{}%；烤魚速度 +{}%；但每天目標 +6%',v:[[42, 57, 76, 113], [40, 54, 72, 108]],lv:4,m:[['steak','','0'],['grill','','1'],['goal','',6]]},
 {id:'x84',i:'🛡️',n:'金鐘罩',d:'花錢消災的費用 −{}%；海豹與故障的間隔 +{}%',v:[[70, 75, 75, 75], [80, 108, 144, 216]],lv:4,m:[['em','','0'],['calm','','1']]},
 {id:'x85',i:'⚡',n:'超載運轉',d:'移動速度 +{}%；助手速度 +{}%；但爐火消耗 +40%',v:[[28, 38, 50, 76], [40, 54, 72, 108]],lv:4,m:[['speed','','0'],['staff','','1'],['cold','',40]]},
 {id:'x86',i:'🧪',n:'秘密配方',d:'第 5 天起，售價 +{}%',v:[[45, 61, 81, 122]],lv:4,m:[['price','d5','0']]},
 {id:'x87',i:'🌌',n:'極光之夜',d:'售價 +{}%；但每天目標 +8%',v:[[28, 38, 50, 76]],lv:5,m:[['price','','0'],['goal','',8]]},
 {id:'x88',i:'🗿',n:'老店招牌',d:'售價 +{}%；湯的售價 +{}%',v:[[18, 24, 32, 49], [12, 16, 22, 32]],lv:5,m:[['price','','0'],['soup','','1']]}];
/* 稀有度：同一張卡等級越高數值越強；加碼成功會提高機率 */
const RAR = ['普通', '稀有', '史詩', '傳說'],
  ODDS = [
    [58, 29, 11, 2],
    [42, 34, 19, 5],
    [27, 36, 27, 10],
    [16, 33, 34, 17],
    [8, 27, 39, 26],
    [3, 20, 41, 36],
  ],
  odds = () => ODDS[Math.min(5, (S.run.od || 0) + (has('luck') ? cardV('luck') : 0))];
const CARD = Object.fromEntries(CARDS.map((c) => [c.id, c])),
  rk = (id) => S.run?.rar?.[id] ?? 1,
  cl = (id) => S.run?.clv?.[id] || 1,
  cardV = (id, i = 0) => cval(CARD[id], i, rk(id), cl(id));
/* 卡片等級 1～5：每級效果 +20%。x 是倍率、p 是數值（第二格為上限）、d 是越低越好；沒列出的不能升級 */
const CLMAX = 5,
  X = ['x'],
  PP = ['p', 1e9],
  DD = ['d'],
  UPK = {
    solo: [X],
    last: [X],
    bowl: [X],
    full: [['p', 25]],
    light: [PP, PP],
    big: [X, DD],
    fire: [PP],
    magnet: [PP],
    wage: [DD],
    chef: [X],
    gold: [PP],
    sushi: [PP],
    late: [PP],
    seal: [X],
    vip: [X],
    combo: [PP],
    fame: [PP, PP],
    thrift: [['p', 75]],
    early: [X],
    runner: [PP],
    dice: [['p', 40]],
    stew: [X],
    second: [PP],
    bank: [PP],
    hero: [PP],
    express: [DD],
    meal: [PP],
    dock: [PP],
    hunter: [PP],
    luck: [null, ['p', 90]],
  };
const NEG = new Set(['off', 'cold', 'em']),
  canUp = (c) => !!(c.m || c.t || UPK[c.id]);
function cval(c, i, q, L) {
  const b = c.v[i][q];
  if (L < 2) return b;
  const k = c.t ? PP : c.m ? (NEG.has(c.m.find((m) => m[2] === String(i))[0]) ? ['p', 75] : PP) : UPK[c.id]?.[i];
  if (!k) return b;
  const f = 1 + 0.2 * (L - 1);
  if (k[0] === 'x') return Math.round((1 + (b - 1) * f) * 100) / 100;
  if (k[0] === 'd') return Math.max(1, Math.round(b * (1 - 0.13 * (L - 1)) * 10) / 10);
  const v = b * f;
  return Math.min(k[1], b < 10 ? Math.round(v * 10) / 10 : Math.round(v));
}
/* 條件：每格重新判斷，同一種效果的百分比先相加再計算，避免越疊越失控 */
const COND = {
  early: () => dayLen() - S.run.t < 30,
  end: () => S.run.t < 30,
  empty: () => !S.carry.n,
  heavy: () => S.carry.n >= 20,
  rich: () => S.money > 2000,
  poor: () => S.money < 300,
  storm: () => storm(),
  trouble: () => S.run.ev.length > 0,
  calmd: () => !S.run.ev.length,
  nostaff: () => has('solo') || !STAFF.some((k) => S.own[k]),
  team: () => !has('solo') && STAFF.filter((k) => S.own[k]).length >= 3,
  small: () => used2() <= 3,
  bigd: () => used2() >= 6,
  nogrill: () => !S.own.grill,
  behind: () => S.run.earned < S.run.target / 2,
  ahead: () => S.run.done || S.run.push > 0,
  push: () => S.run.push > 0,
  stock: () => S.sell + S.sellSteak >= 30,
  pot: () => S.out > 40,
  odd: () => S.run.day % 2 === 1,
  even: () => S.run.day % 2 === 0,
  few: () => S.run.cards.length <= 4,
  many: () => S.run.cards.length >= 8,
  vipon: () => !!order,
  boss: () => bossOn(),
  d5: () => S.run.day >= 5,
};
const MX = {},
  MK = [
    'price',
    'soup',
    'steak',
    'speed',
    'cap',
    'cook',
    'grill',
    'staff',
    'load',
    'dock',
    'dmg',
    'reach',
    'meat',
    'off',
    'cold',
    'calm',
    'fixs',
    'em',
    'vipp',
  ];
for (const k of MK) MX[k] = 1;
function recalc() {
  const a = {};
  if (S.run)
    for (const id of S.run.cards) {
      const c = CARD[id];
      if (c?.m)
        for (const [st, co, x] of c.m) {
          if (co && !COND[co]()) continue;
          const v = typeof x === 'string' ? cardV(id, +x) * (NEG.has(st) ? -1 : 1) : x;
          a[st] = (a[st] || 0) + v;
        }
    }
  for (const k of MK) MX[k] = Math.max(0.2, 1 + (a[k] || 0) / 100);
}
const flat = (st) => {
  let n = 0;
  if (S.run)
    for (const id of S.run.cards) {
      const c = CARD[id];
      if (c?.m) for (const [k, co, x] of c.m) if (k === st && !co) n += typeof x === 'string' ? cardV(id, +x) : x;
    }
  return n;
};
/* 觸發型卡片 */
function payout(t, times = 1) {
  if (!S.run || onTitle) return;
  let u = 0;
  for (const id of S.run.cards) if (CARD[id]?.t === t) u += cardV(id) * times;
  if (!u) return;
  const g = Math.round(u * unit(false));
  S.cash += g;
  earn(g);
  sfx('coin');
}
/* 相剋與相配：由卡片的條件與效果自動推得 */
const TG = {
  solo: ['nostaff'],
  wage: ['staffish'],
  seal: ['staffish'],
  early: ['early'],
  last: ['end'],
  light: ['light'],
  big: ['capish'],
  chef: ['steakish'],
  meal: ['steakish'],
  dock: ['steakish'],
  vip: ['vipon'],
  stew: ['soupish'],
  bowl: ['soupish'],
  bank: ['rich'],
  full: ['heavy'],
  express: ['pot'],
  fire: ['cold'],
};
const tagsOf = (c) => {
  const t = new Set(TG[c.id] || []);
  for (const [st, co, x] of c.m || []) {
    if (typeof x !== 'string') continue;
    if (co) t.add(co);
    const g = {
      staff: 'staffish',
      load: 'staffish',
      steak: 'steakish',
      grill: 'steakish',
      dock: 'steakish',
      cap: 'capish',
      soup: 'soupish',
      vipp: 'vipon',
      cold: 'cold',
    }[st];
    if (g) t.add(g);
  }
  return t;
};
const CLASH = [
    ['nostaff', 'team'],
    ['nostaff', 'staffish'],
    ['small', 'bigd'],
    ['few', 'many'],
    ['rich', 'poor'],
    ['nogrill', 'steakish'],
    ['light', 'capish'],
    ['light', 'heavy'],
  ],
  PAIR = [
    ['early', 'end'],
    ['odd', 'even'],
    ['behind', 'ahead'],
    ['team', 'staffish'],
    ['heavy', 'capish'],
    ['pot', 'soupish'],
    ['push', 'ahead'],
    ['nogrill', 'soupish'],
    ['storm', 'cold'],
  ];
const rel = (L, a, b) => L.some(([x, y]) => (a.has(x) && b.has(y)) || (a.has(y) && b.has(x)));
function relation(c) {
  const t = tagsOf(c);
  for (const id of S.run.cards) {
    if (id !== c.id && rel(CLASH, t, tagsOf(CARD[id]))) return ['bad', '⚠️ ', id];
  }
  for (const id of S.run.cards) if (id !== c.id && rel(PAIR, t, tagsOf(CARD[id]))) return ['good', '✨ ', id];
  return null;
}
/* 完全發揮不了作用的卡不進卡池 */
function dead(c) {
  const t = tagsOf(c),
    staff = STAFF.some((k) => S.own[k]);
  return (
    (t.has('steakish') && !S.own.grill) ||
    (t.has('nogrill') && S.own.grill) ||
    (t.has('staffish') && (!staff || has('solo'))) ||
    (t.has('team') && has('solo')) ||
    (t.has('capish') && has('light') && c.m)
  );
}
const cardDesc = (c, q, L = 1) => {
  let i = 0;
  return c.d.replace(/\{\}/g, () => cval(c, i++, q, L));
};
const rollRar = () => {
  let x = Math.random() * 100;
  const o = odds();
  for (let i = 0; i < 4; i++) if ((x -= o[i]) < 0) return i;
  return 0;
};
const has = (id) => !!S.run && S.run.cards.includes(id),
  earn = (n) => {
    bump('earn', n);
    if (S.run) S.run.earned += n;
  };
const dayLen = () => DAY + (has('late') ? cardV('late') : 0) + flat('sec');
const kit = (k) => !!S.run && S.run.kit === k,
  evOn = (k) => !!S.run && S.run.phase === 'play' && S.run.ev.includes(k) && S.run.t < dayLen() - 6;
/* 無盡營業：設備、訓練和卡片終究會升滿，所以目標最高只到這一輪最佳單日營收的 60%，不會變成必敗 */
const endCap = () => Math.max(200000, Math.round((S.run.bestDay || 0) * 0.06) * 10),
  capped = () => S.run.day > 7 && S.run.day % 7 > 0 && goal() >= endCap();
const goal = (d = S.run.day) => {
  const R = S.run,
    b = d <= 7 ? BASE[d - 1] : d % 7 ? 48000 * Math.pow(1.42, d - 8) : Math.min(125000, 24000 * Math.pow(1.42, d - 8));
  const raw =
      Math.round(
        (b *
          (1 + (lvMul(R.lv) - 1) * Math.min(1.4, d / 4)) *
          (has('loan') ? 1 + cardV('loan', 1) / 100 : 1) *
          (kit('boss') ? 1.1 : 1) *
          (1 + flat('goal') / 100)) /
          10,
      ) * 10,
    cap2 = endCap();
  return d > 7 && d % 7 ? Math.min(raw, cap2) : raw;
};
const storm = () => evOn('storm'),
  sealDay = () => evOn('seal') && !has('seal'),
  bossOn = () => evOn('boss') && S.run.bossHp > 0,
  needWood = () => storm() || has('fire');
const peak = () => evOn('rush') && S.run.t % 40 < 18;
/* 打烊清倉會暫時改掉 R.t，這時用 tasteT 記住真正的時間 */
let tasteT = null;
const haulDay = () => evOn('haul'),
  darkDay = () => evOn('dark'),
  tasteOn = () => evOn('taste') && !!S.own.grill,
  /* 開店後每 15 秒交換一次，先湯後魚排；為真代表想吃魚排 */
  tasteBig = (t = tasteT ?? S.run.t) => Math.floor((dayLen() - t) / 15) % 2 === 1,
  pileMax = () => (haulDay() ? 200 : 80);
const fameUp = () => Math.min(cardV('fame', 1), Math.floor((S.run.fame || 0) / 100) * cardV('fame'));
const unit = (big) => {
  let v = (big ? 30 : 10) * (1 + S.lv.price * 0.15);
  if (S.run) {
    if (has('magnet')) v *= 1 + cardV('magnet') / 100;
    if (has('chef')) v *= big ? cardV('chef') : 0.5;
    if (!big && has('bowl')) v *= cardV('bowl');
    if (has('fire')) v *= 1 + cardV('fire') / 100;
    if (has('solo')) v *= cardV('solo');
    if (has('last') || has('early'))
      v *= has('last') && S.run.t < 20 ? cardV('last') : has('early') && dayLen() - S.run.t < 30 ? cardV('early') : 0.9;
    if (!big && kit('fisher')) v *= 0.8;
    if (evOn('rush')) v *= peak() ? 2 : 0.8;
    if (bossOn()) v *= 0.5;
    if (haulDay()) v *= 0.8;
    if (darkDay()) v *= 1.3;
    if (tasteOn()) v *= tasteBig() === !!big ? 1.6 : 0.6;
    if (has('hunter') && S.run.ev.includes('boss') && S.run.bossHp <= 0) v *= 2;
    if (!big && has('stew')) v *= cardV('stew');
    if (big && has('dock')) v *= 1 + cardV('dock') / 100;
    v *= MX.price * (big ? MX.steak : MX.soup);
    if (has('combo')) v *= 1 + ((S.run.cb || 0) * cardV('combo')) / 100;
    if (has('fame')) v *= 1 + fameUp() / 100;
  }
  return Math.max(1, Math.round(v));
};
/* 設備等級：x 是超過 1 級的部分 */
const DVMAX = 5,
  dx = (k) => (S.own[k] ? (S.dv[k] || 1) - 1 : 0);
const DVTXT = {
  saw2: '每級每條魚多 1 塊肉',
  saw3: '每級每條魚多 1 塊肉',
  bag: '每級容量 +8',
  stove: '每級煮湯快 35%',
  helper: '每級快 20%、多搬 4 份',
  waiter: '每級快 20%、多搬 4 份',
  clerk: '每級收錢快 20%',
  angler: '每級快 20%、多搬 4 份',
  server: '每級快 20%、多搬 4 份',
  grill: '每級烤魚快 35%、碼頭多 15 條魚',
};
const dvCost = (p) => Math.round((cost(p) * 1.2 * Math.pow(2, (S.dv[p.id] || 1) - 1)) / 10) * 10,
  slotCost = () =>
    Math.round((1200 * Math.pow(2.2, S.sx) * (has('thrift') ? 1 - cardV('thrift') / 100 : 1) * MX.off) / 10) * 10;
const need = () => DEV.filter((k) => !(k === 'grill' && kit('fisher')) && !(has('solo') && STAFF.includes(k))).length;
const slots = () =>
    4 +
    S.sx +
    (has('permit') ? cardV('permit') : 0) +
    [3, 5, 8, 10].filter((d) => S.run.day >= d).length +
    (kit('boss') ? 1 : 0),
  used = () => DEV.filter((k) => S.own[k] && !(k === 'grill' && kit('fisher'))).length;
const cost = (p) =>
  S.run
    ? Math.round((p.cost * (S.run.lv >= 3 ? 1.3 : 1) * (has('thrift') ? 1 - cardV('thrift') / 100 : 1) * MX.off) / 10) *
      10
    : p.cost;
try {
  META = Object.assign(META, JSON.parse(localStorage.getItem(MKEY)) || {});
  const ob = JSON.parse(localStorage.getItem('snow-diner-best-v1'));
  if (ob && ob.day >= 7 && META.lv < 2) META.lv = 2;
} catch (e) {}
