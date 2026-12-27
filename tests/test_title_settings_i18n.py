from _env import GAME, GAME_PATH, THREE, SHOTS
import re,json
from playwright.sync_api import sync_playwright
src=open(GAME_PATH,encoding='utf-8').read()
i=src.index('function hint()');hints=src[i:src.index('\n}\n',i)]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    D=lambda c:pg.evaluate('c=>{const r=__game.dev(c);return typeof r==="object"&&r?JSON.stringify(r):r}',c)
    btn=lambda t:pg.locator('#dlg button',has_text=t).first.click()
    shot=lambda n,w=400:(pg.wait_for_timeout(w),pg.screenshot(path=SHOTS+n))
    pg.goto(GAME);shot('v1.png',6000)
    print('title keeps save:',pg.evaluate("localStorage.getItem('snow-diner-v1')"))
    pg.click('#tSet');shot('v2.png');pg.locator('#setList button',has_text='English').click();shot('v3.png');pg.locator('#settings [data-close]').click();shot('v4.png')
    pg.reload();pg.wait_for_timeout(1500);print('lang kept',pg.evaluate("document.documentElement.lang"))
    pg.click('#tHow');shot('v5.png');pg.locator('#how [data-close]').click()
    # 收集所有未翻譯文字
    D("window.miss=new Set();{const o=tr;tr=q=>{const v=o(q);if(CFG.lang==='en'&&han.test(v.replace(/中文|繁體中文/g,'')))miss.add(q+' => '+v);return v}}")
    D("[...CARDS,...KITS].forEach(c=>{tr(c.n);tr(c.d)});LV.forEach(l=>tr(l[1]));Object.values(EV).forEach(v=>{tr(v[1]);tr(v[2]);tr(v[0]+' '+v[1]+'：'+v[2])});pads.forEach(p=>tr(p.name+'　$100'))")
    D("META.lv=4");pg.locator('#titleBtns button',has_text='7-Day').click();pg.wait_for_timeout(200)
    for i in range(4): pg.locator('#dlg button').nth(0).click();pg.locator('#dlg button').nth(1).click()
    D("setup(6,'boss')");shot('v6.png');D("setup(1,'std')");btn('Open for');pg.wait_for_timeout(300);print('in game',D("[onTitle,document.body.className,hero.position.x]"));shot('v7.png')
    # 所有提示與對話框
    D("""(()=>{const R=S.run;for(const lv of [1,4,5])for(const d of [1,2,3,6,7,8]){R.lv=lv;R.day=d;for(const ev of [[],['storm'],['seal','jam'],['rush','storm'],['boss']]){R.next=ev;startDay();dayIntro();hud()}}
      R.day=2;R.ev=[];R.t=60;R.target=1100;R.earned=1100;R.picks=1;showChoice();R.push=1;R.picks=2;showChoice();pushOn();hud();
      R.ev=['storm','rush'];R.t=50;R.heat=.2;hud();hint();R.next=['seal','jam'];R.picks=2;roll();S.money=5000;showCards();R.picks=0;R.push=1;showCards();R.next=[];R.push=0;showCards();
      R.day=3;R.earned=0;R.ev=[];endDay();R.day=7;R.ev=['boss'];R.bossHp=0;R.earned=99999;R.lv=META.lv=1;endDay();R.earned=99999;R.bossHp=5;endDay();R.lv=3;META.lv=3;R.bossHp=0;endDay();
      R.phase='play';S.own.saw2=true;renderShop();S.lv.speed=6;renderShop();toast('整批出清 +$90');toast('黃金魚 +$90');toast('趕跑海豹 +$40');toast('打倒魚王！+$800','售價恢復正常');toast('被魚王震飛！','看到紅圈要離開');toast('VIP 失望離開 −$300');toast('薪水付不出來','助手今天罷工');toast('目標達成！','打烊後可選 2 張強化卡');
      celebrate('大漁場開張！','花了 3 分 2 秒，出餐 9 份。第二章開始：蓋烤台和碼頭，賣更貴的烤魚排。');celebrate('燈塔餐廳落成！','花了 3 分 2 秒，出餐 9 份。');closeAll();return 1})()""")
    for h in set(re.findall(r"return [^;]*?'([^'\n]*[\u4e00-\u9fff][^'\n]*)'",hints)+re.findall(r"'([^'\n]*[\u4e00-\u9fff][^'\n]*)'",hints)): D('tr('+json.dumps(h)+')')
    D("tr('🔧 故障 40%');tr('VIP 訂單：魚排 3/10　剩 20 秒　賞 $600')")
    print('未翻譯:',D("JSON.stringify([...miss],null,1)"))
    D("S.run.phase='cards';S.run.picks=2;S.run.next=['seal'];S.run.earned=1200;S.run.push=0;S.run.rr=0;roll();showCards()");shot('v8.png')
    pg.evaluate("document.querySelectorAll('.modal').forEach(m=>m.style.display='none')");pg.click('#menuBtn');shot('v9.png');pg.click('#home');pg.wait_for_timeout(300);print(D("onTitle"),pg.locator('#titleBtns button').all_inner_texts())
    pg.click('#tSet');pg.locator('#setList button',has_text='Battery').click();print('gfx',D("[ratio,sun.castShadow]"));pg.click('#wipe');pg.click('#wipe');pg.wait_for_timeout(300);print('wiped',D("META"),pg.locator('#titleBtns button').all_inner_texts())
    pg.set_viewport_size({'width':1280,'height':720});shot('v10.png',1500);pg.set_viewport_size({'width':375,'height':600});shot('v11.png',1200);print('errs',e)
