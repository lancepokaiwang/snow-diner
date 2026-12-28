from _env import GAME, GAME_PATH, THREE, SHOTS, check
import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    print('卡片總數',D('CARDS.length'),'重複名稱/編號',D('CARDS.length-new Set(CARDS.map(c=>c.n)).size+CARDS.length-new Set(CARDS.map(c=>c.id)).size'))
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(200);D("__game.pause(true);META.lv=7;1")
    D("S.run.cards=['early','last'];S.run.rar={early:1,last:1};1");print('時段：早/中/晚 基礎10 ->',D("[85,50,10].map(t=>{S.run.t=t;recalc();return unit(false)})"),'只有早鳥的中段',D("(()=>{S.run.cards=['early'];S.run.t=50;return unit(false)})()"))
    print('單雙日同持',D("(()=>{S.run.cards=['x26','x27'];S.run.rar={x26:0,x27:0};return [1,2].map(d=>{S.run.day=d;recalc();return +MX.price.toFixed(2)})})()"))
    print('一人廚房後不會出現助手類',D("(()=>{S.run.cards=['solo'];S.own.helper=true;S.own.grill=true;const n=new Set();for(let i=0;i<400;i++){roll();S.run.offer.forEach(o=>n.add(o.id))}return {出現種類:n.size,助手類:['x11','x12','x20','x45','x46','x66','x69','wage','seal'].filter(i=>n.has(i))}})()"))
    print('相剋/相配',D("(()=>{S.run.cards=['early','x17'];return [relation(CARD.last),relation(CARD.x18),relation(CARD.combo)]})()"))
    print('卡片升級',D("(()=>{S.run.cards=['x01','solo','loan','wage'];S.run.rar={x01:3,solo:3,loan:1,wage:1};return [1,2,3,4,5].map(L=>{S.run.clv={x01:L,solo:L,wage:L};return [cardV('x01'),cardV('solo'),cardV('wage')]})})()"),D("canUp(CARD.loan)"))
    # 緊急處理
    D("S.run.clv={};S.run.day=3;S.run.ev=['jam','seal','storm'];S.run.t=60;S.run.target=1e9;S.run.heat=.1;S.money=900;brk={k:'pot',p:inZone,v:0};seals[0].on=true;seals[0].flee=false;seals[0].g.visible=true;seals[0].g.position.set(1,0,4.7);__game.pause(false);1");pg.wait_for_timeout(500);pg.screenshot(path=SHOTS+'w1.png');m=D('S.money');pg.keyboard.press('e');pg.wait_for_timeout(200);check('緊急處理前金額',m,900);check('緊急處理',D('[S.money,brk,seals[0].flee,S.run.heat>.9]'),[810,None,True,True])
    # 商店卡片頁
    D("S.run.cards=['early','last','x01','loan'];S.run.rar={early:2,last:3,x01:0,loan:1};S.money=9000;1");pg.click('#shopBtn');pg.locator('#shopTabs button').nth(2).click();pg.locator('.dev button').first.click();pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'w2.png');check('升級後',D('[S.money,S.run.clv]'),[8490,{'early':2}]);pg.locator('#shop [data-close]').click()
    # 抽卡 + 消災
    D("S.run.phase='cards';S.run.day=4;S.run.picks=1;S.run.next=['storm'];S.run.seen=false;S.run.offer=[{id:'x62',r:0},{id:'x17',r:1},{id:'last',r:3}];S.run.cards=['early','x18'];S.run.rar={early:1,x18:1};S.money=5000;showCards();1");pg.wait_for_function("__game.dev('S.run.seen')");pg.wait_for_timeout(300);pg.screenshot(path=SHOTS+'w3.png');pg.locator('#dlg button',has_text='花錢消災').click();pg.wait_for_timeout(300);check('消災',D('[S.money,S.run.next]'),[4050,[]]);print(pg.inner_text('.fore').replace('\n',' | '));
    D("S.run.next=['boss'];S.run.day=6;showCards();1");pg.locator('#dlg button',has_text='獵魚隊').click();pg.wait_for_timeout(200);pg.locator('.draw').first.click();pg.wait_for_timeout(1500);check('魚王體力',D('[S.run.bossHp,S.run.bossMax,S.run.day]'),[300,500,7])
    check('存檔含卡片等級',D("(()=>{S.run.clv={x18:3};save();return bundle().run.run.clv})()"),{'x18':3})
    # 已有的卡以更高稀有度出現：有「升級」標籤，選了只提高稀有度，不會多一張
    D("closeAll();S.run.phase='cards';S.run.day=4;S.run.picks=1;S.run.next=[];S.run.seen=true;S.run.cards=['early','x18'];S.run.rar={early:1,x18:1};S.run.clv={x18:3};S.run.offer=[{id:'x62',r:0},{id:'x18',r:3}];showCards();1");pg.wait_for_timeout(400);pg.screenshot(path=SHOTS+'w5.png')
    check('升級標籤',D("[...document.querySelectorAll('.draw')].map(e=>!!e.querySelector('em.up'))"),[False,True])
    D("pick(S.run.offer[1]);1");check('選了升級版',D('[S.run.cards,S.run.rar,S.run.clv]'),[['early','x18'],{'early':1,'x18':3},{'x18':3}])
    pg.click('#menuBtn');pg.click('#home');pg.click('#tLang')
    print('漏翻',D("(()=>{const m=[];for(const c of CARDS){for(const t of [c.n,cardDesc(c,2)])if(han.test(tr(t)))m.push(t+'=>'+tr(t))}return m})()"))
    print(D("[CARD.x62,CARD.x04,CARD.x75].map(c=>tr(cardDesc(c,0)))"));pg.click('#tBook');pg.wait_for_timeout(300);pg.screenshot(path=SHOTS+'w4.png');print(e)
