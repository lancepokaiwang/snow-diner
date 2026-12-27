from _env import GAME, GAME_PATH, THREE, SHOTS
import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1440,'height':810});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    vis=lambda i:pg.evaluate("i=>getComputedStyle(document.getElementById(i)).display",i)
    pg.keyboard.press('b');print('標題按 B 不開店:',vis('shop'))
    pg.locator('#titleBtns button',has_text='7 天').click();pg.wait_for_timeout(200);pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(3000)
    for k,i in (('b','shop'),('Tab','fxP')):
        pg.keyboard.press(k);a=vis(i);pg.keyboard.press(k);print(k,a,vis(i))
    x0=D('hero.position.x');pg.keyboard.down('d');pg.wait_for_timeout(600);pg.keyboard.up('d');print('移動',x0,D('hero.position.x'))
    D("S.money=99999;S.run.phase='cards';S.run.picks=2;S.run.next=['seal'];S.run.seen=false;S.run.offer=[{id:'x62',r:0},{id:'x17',r:2},{id:'last',r:3}];showCards();1");pg.wait_for_function("__game.dev('S.run.seen')");pg.wait_for_timeout(2600)
    m=D('S.money');pg.keyboard.press('r');pg.wait_for_timeout(200);print('重抽',m,D('S.money'),D('S.run.offer.map(o=>o.id)'))
    pg.wait_for_function("__game.dev('S.run.seen')");pg.wait_for_timeout(2600);n=D('S.run.cards.length');pg.keyboard.press('2');pg.wait_for_timeout(1200);print('選卡',n,D('S.run.cards'))
    D("closeAll();S.run.phase='play';S.run.t=50;['saw2','grill','helper','waiter','bag','stove','cashier','cook'].forEach(k=>S.own[k]=true);1");pg.set_viewport_size({'width':1280,'height':640});pg.keyboard.press('b');pg.evaluate('shopList.scrollTop=120');pg.wait_for_timeout(100);b0=pg.evaluate('shopList.scrollTop');D('renderShop();1');print('商店捲動保留',b0,pg.evaluate('shopList.scrollTop'));pg.keyboard.press('Escape')
    # 清單可捲、關閉鈕不蓋住內容
    D("closeAll();title();1");pg.click('#tBook');pg.wait_for_timeout(300)
    print('清單',pg.evaluate("(()=>{const l=bookList,c=document.querySelector('#book [data-close]');l.scrollTop=9999;return [l.scrollTop>500,l.getBoundingClientRect().bottom<=c.getBoundingClientRect().top]})()"));pg.keyboard.press('Escape')
    # 各種視窗大小：主要按鈕不出界
    for w,h in ((900,560),(1280,640),(1366,768),(1920,1080),(2560,1080),(844,390),(820,1180)):
        pg.set_viewport_size({'width':w,'height':h});pg.wait_for_timeout(300)
        o=pg.evaluate("[...document.querySelectorAll('#title button,#title .logo')].filter(x=>x.offsetParent).filter(x=>{const r=x.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight}).length")
        pg.screenshot(path=SHOTS+f't{w}.png');pg.evaluate("tBook.click()");pg.wait_for_timeout(100);q=pg.evaluate("(()=>{const r=document.querySelector('#book [data-close]').getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth})()");pg.keyboard.press('Escape');print(w,h,'出界',o,'關閉鈕可見',q)
    D("setLang('en');1");pg.evaluate("tHow.click()");pg.wait_for_timeout(200);print('英文漏翻',re.findall('.*[\u4e00-\u9fff].*',pg.inner_text('#how')));print(e)
