from _env import GAME, GAME_PATH, THREE, SHOTS
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':800});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    op=lambda:pg.evaluate("[...document.querySelectorAll('.modal')].filter(m=>m.style.display==='flex').map(m=>m.id).join()")
    def esc(n): a=op();pg.keyboard.press('Escape');pg.wait_for_timeout(100);print(n,repr(a),'->',repr(op()))
    esc('標題無視窗')
    for i in ('tSet','tHow','tBook'): pg.click('#'+i);esc(i)
    pg.locator('#titleBtns button',has_text='7 天').click();esc('開局設定')
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(200)
    esc('遊戲中');t=D('S.run.t');pg.wait_for_timeout(500);print('暫停中',t==D('S.run.t'));esc('選單')
    pg.click('#shopBtn');esc('商店')
    pg.click('#menuBtn');pg.click('#mSet');esc('選單內設定')
    D("S.run.earned=S.run.target;1");pg.wait_for_selector('text=今天達標了');esc('加碼選擇')
    D("endDay();1");pg.wait_for_timeout(300);esc('抽卡');print(D('S.run.phase'),e)
