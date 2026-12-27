from _env import GAME, GAME_PATH, THREE, SHOTS
import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(300)
    D("S.sx=6;['saw2','grill','helper','waiter','angler','server','bag'].forEach(k=>S.own[k]=true);S.lv.train=2;S.run.cards=['x24'];S.run.rar={x24:2};S.run.day=4;S.run.ev=[];S.run.t=70;S.run.target=1e9;S.sell=20;S.out=60;S.money=9000;hero.position.set(1,0,2.5);1");pg.wait_for_timeout(900);pg.screenshot(path=SHOTS+'q1.png');print('囤貨',D('[holdWhy(),S.sell+S.sellSteak]'))
    pg.click('#shopBtn');pg.locator('#shopTabs button').nth(1).click();pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'q2.png');pg.locator('.dev button').nth(1).click();print('關閉囤貨',D('[S.noHold,holdWhy()]'));pg.locator('.dev button').first.click();print('Lv3',D('S.lv.train'));pg.locator('#shop [data-close]').click()
    print('支援別條線',D("(()=>{__game.pause(true);S.noHold=true;S.lv.train=1;S.raw=90;S.pile=80;S.out=90;S.steak=0;S.tuna=80;workers.forEach(w=>{w.n=0;w.go=0;w.job=null});for(let i=0;i<60;i++)update(1/30);return workers.filter(w=>w.g.visible).map(w=>w.id+':'+w.job)})()"))
    print('打烊清倉',D("(()=>{S.sell=40;S.sellSteak=10;S.cash=500;S.money=0;S.run.earned=0;S.run.target=300;S.run.t=0;S.run.picks=0;S.run.done=false;closeOut();return [S.money,S.sell,S.run.earned,S.run.picks]})()"))
    D("S.run.t=50;S.run.done=true;S.run.target=1e9;closeAll();__game.pause(false);1");pg.click('#menuBtn');pg.click('#home');pg.click('#tLang');print('漏翻',D("['員工訓練（Lv 2）',...TRAINT,'囤貨中：等滿 30 份','囤貨中：等尖峰','囤貨中：等打烊加成','囤貨中：等開賣套餐','囤貨中：等魚王倒下','打烊清倉 +$90','剩下的 9 份以 8 折賣出','囤貨：開','全部學會了'].map(tr).filter(t=>han.test(t))"));print(e)
