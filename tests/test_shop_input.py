from _env import GAME, GAME_PATH, THREE, SHOTS
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(300)
    D("['saw2','bag','stove','helper'].forEach(k=>S.own[k]=true);S.run.day=2;S.money=6000;hero.position.set(1,0,2.4);1");pg.wait_for_timeout(700);pg.screenshot(path=SHOTS+'w1.png')
    pg.click('#shopBtn');pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'w2.png')
    pg.locator('.buy').click();pg.locator('.dev',has_text='快速爐').locator('button').first.click();print(D("[S.money,slots(),used(),S.dv]"));pg.locator('.dev',has_text='大背包').locator('.rm').click();print(D("[S.money,used(),S.own.bag]"));pg.locator('#shop [data-close]').click();pg.wait_for_timeout(400);print('open',D("pads.filter(p=>p.open).map(p=>p.id)"))
    print('solo',D("(()=>{S.own.waiter=true;const m=S.money;S.run.phase='cards';S.run.picks=1;pick('solo');return [S.money-m,used(),S.own.helper]})()"))
    D("setLang('en');['saw2','saw3','grill','stove'].forEach(k=>S.own[k]=true);1");pg.reload();pg.wait_for_timeout(1500);pg.locator('#titleBtns button').first.click();pg.wait_for_timeout(300)
    pg.click('#shopBtn');pg.wait_for_timeout(200);t=pg.inner_text('#shop');import re;print('漏翻',re.findall('.*[\u4e00-\u9fff].*',t));pg.screenshot(path=SHOTS+'w3.png');pg.locator('#shop [data-close]').click()
    pg.click('#menuBtn');pg.click('#home');pg.locator('#titleBtns button',has_text='Free').click();D("pads.forEach(p=>S.own[p.id]=true);S.money=50000;1");pg.click('#shopBtn');pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'w4.png');print(e)
