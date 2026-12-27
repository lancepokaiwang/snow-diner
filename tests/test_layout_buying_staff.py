from _env import GAME, GAME_PATH, THREE, SHOTS
import re
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(4000);pg.screenshot(path=SHOTS+'x0.png')
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    D("META.col={combo:3,solo:1,stew:2};1");pg.click('#tBook');pg.wait_for_timeout(300);pg.screenshot(path=SHOTS+'x1.png');pg.locator('#book [data-close]').click()
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(1200);pg.screenshot(path=SHOTS+'x2.png')
    D("__game.pause(true);S.run.done=true;S.run.target=1e9;1")
    print("可見黃框",D("(()=>{update(.01);return pads.filter(p=>p.ring.visible).map(p=>p.id)})()"))
    # 路過不扣錢：主要路線來回跑；停住才買
    print('路過',D("(()=>{S.run.day=3;S.own.grill=true;S.money=5000;const Z=[pilePos,inZone,cashPos,sellZone,pickZone,sellZone,steakZone,grillZone,dockZone,steakZone,sellZone,cashPos,pilePos];const hit=new Set();for(const z of Z){for(let i=0;i<120;i++){const dx=z.x-hero.position.x,dz=z.z-hero.position.z,l=Math.hypot(dx,dz);if(l<.3)break;input.x=dx/l;input.z=dz/l;update(1/30);pads.forEach(p=>p.near&&hit.add(p.id))}}input.x=input.z=0;return {買了:Object.keys(S.paid),碰到黃框:[...hit]}})()"))
    print('錢不夠停住',D("(()=>{S.money=100;const p=pads.find(p=>p.id==='bag');hero.position.copy(p.pos);for(let i=0;i<60;i++)update(1/30);return [S.money,S.own.bag]})()"))
    print('錢夠停住',D("(()=>{S.money=300;for(let i=0;i<60;i++)update(1/30);return [S.money,S.own.bag]})()"))
    print('員工',D("(()=>{S.sx=4;S.own.angler=S.own.server=S.own.helper=S.own.waiter=S.own.clerk=S.own.saw2=true;S.run.t=80;S.run.done=true;hero.position.set(.5,0,3);const a=S.served;for(let i=0;i<900;i++)update(1/30);return {售出:S.served-a,魚排庫存:S.steak,碼頭:S.dock|0}})()"))
    D("__game.pause(false);S.out=60;S.steak=40;S.sell=50;S.served=250;S.money=900;S.carry={type:'dish',n:20};delete S.own.saw2;1");pg.wait_for_timeout(900);pg.screenshot(path=SHOTS+'x3.png')
    D("hero.position.set(2.5,0,-4.6);1");pg.wait_for_timeout(1500);pg.screenshot(path=SHOTS+'x4.png')
    D("hero.position.set(4.6,0,2);S.money=250;delete S.own.bag;delete S.own.waiter;delete S.paid.bag;1");pg.wait_for_timeout(1500);pg.screenshot(path=SHOTS+'x5.png')
    D("S.run.ev=['storm'];S.run.t=60;S.run.heat=.5;hero.position.set(3.5,0,4.6);1");pg.wait_for_timeout(1200);pg.screenshot(path=SHOTS+'x6.png')
    D("S.run.ev=['boss'];S.run.day=7;S.run.t=70;S.run.bossHp=S.run.bossMax=500;hero.position.set(-1.6,0,-4.6);1");pg.wait_for_timeout(5000);pg.screenshot(path=SHOTS+'x7.png');print(e)
