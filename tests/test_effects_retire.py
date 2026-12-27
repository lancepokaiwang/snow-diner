from _env import GAME, GAME_PATH, THREE, SHOTS
import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(3200)
    D("S.own.grill=S.own.helper=true;S.run.done=true;S.run.day=4;S.run.ev=['storm','rush'];S.run.t=50;S.run.heat=.3;S.run.cards=['early','last','combo','x04','x15','x18','x01'];S.run.rar={};S.run.cb=4;S.run.ct=12;S.carry={type:'dish',n:24};S.own.bag=true;1");pg.wait_for_timeout(700);pg.screenshot(path=SHOTS+'r1.png')
    pg.click('#fxBar');pg.wait_for_timeout(300);pg.screenshot(path=SHOTS+'r2.png');pg.evaluate("document.querySelector('#fxP>div').scrollTop=430");pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'r3.png');t0=D('S.run.t');pg.wait_for_timeout(400);print('看清單時暫停',t0==D('S.run.t'));pg.keyboard.press('Escape');print('Esc',D('anyModal()'))
    D("setLang('en');S.run.day=15;S.run.bestDay=600000;S.run.target=goal();S.run.ev=['jam'];1");pg.wait_for_timeout(500);print(pg.inner_text('#dayT').replace('\n',' | '));pg.click('#fxBar');print('漏翻',re.findall('.*[\u4e00-\u9fff].*',pg.inner_text('#fxP')));pg.keyboard.press('Escape')
    D("S.run.phase='cards';S.run.picks=0;S.run.next=[];showCards();1");pg.locator('#dlg button',has_text='Cash out').click();pg.wait_for_timeout(200);t=pg.inner_text('#dlg');print(t.split('\n')[:3],re.findall('[\u4e00-\u9fff]+',t));print(e)
