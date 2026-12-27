from _env import GAME, GAME_PATH, THREE, SHOTS
import sys
from playwright.sync_api import sync_playwright
W,H=int(sys.argv[1]),int(sys.argv[2]);P=SHOTS+sys.argv[3]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':W,'height':H});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(5000);pg.screenshot(path=P+'0.png')
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    D("CFG.gfx=1;applyGfx();META.lv=5;1")
    pg.locator('#titleBtns button',has_text='7 天').click();pg.wait_for_timeout(200);pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(3000)
    D("['saw2','grill','helper','waiter','bag','stove'].forEach(k=>S.own[k]=true);S.sx=3;S.run.done=true;S.run.day=4;S.run.ev=['storm','jam'];S.run.t=50;S.run.heat=.4;S.run.cards=['early','combo','x04','x15','x18','x01'];S.run.rar={x04:3,combo:2};S.run.cb=4;S.run.ct=12;S.out=60;S.steak=30;S.sell=40;S.served=500;S.money=5200;S.carry={type:'dish',n:24};order={need:10,n:3,t:30,pay:600};hero.position.set(1,0,2);1");pg.wait_for_timeout(1500);pg.screenshot(path=P+'1.png')
    pg.click('#shopBtn');pg.wait_for_timeout(300);pg.screenshot(path=P+'2.png');pg.keyboard.press('Escape')
    pg.click('#fxBar');pg.wait_for_timeout(300);pg.screenshot(path=P+'3.png');pg.keyboard.press('Escape')
    D("S.run.phase='cards';S.run.picks=1;S.run.next=['seal'];S.run.seen=false;S.run.offer=[{id:'x62',r:0},{id:'x17',r:2},{id:'last',r:3}];showCards();1");pg.wait_for_function("__game.dev('S.run.seen')");pg.wait_for_timeout(2600);pg.screenshot(path=P+'4.png')
    D("closeAll();title();1");pg.click('#tBook');pg.wait_for_timeout(300);pg.screenshot(path=P+'5.png');pg.keyboard.press('Escape');pg.click('#tSet');pg.wait_for_timeout(300);pg.screenshot(path=P+'6.png');pg.keyboard.press('Escape');pg.click('#tAch');pg.wait_for_timeout(300);pg.screenshot(path=P+'7.png');print(e)
