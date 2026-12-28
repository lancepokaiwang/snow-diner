"""四種新事件的效果：停電、雪狐、大豐收、換口味。"""
from _env import GAME, THREE, SHOTS, check
from playwright.sync_api import sync_playwright

NEW = '''(ev, own = {}, cards = []) => {
  S = freshRun(1, 'std'); leaveTitle(); Object.assign(S.own, own); S.run.cards = cards; S.run.next = [ev]; startDay();
  S.run.target = 1e9; S.run.t = dayLen() - 7; hero.position.set(-0.5, 0, 2.8);
}'''
RUN = '(s) => { for (let i = 0; i < s * 30; i++) update(1 / 30); }'

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1280, 'height': 640})
    e = []
    pg.on('pageerror', lambda x: e.append(str(x)))
    pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='text/javascript'))
    pg.goto(GAME)
    pg.wait_for_timeout(1000)
    raw = lambda c: pg.evaluate('c=>JSON.stringify(__game.dev(c))', c)
    D = lambda c: raw(f'(()=>{{const NEW={NEW},RUN={RUN};{c}}})()')
    raw('__game.pause(true);1')

    TEAM = '{grill:true,helper:true,waiter:true}'
    check('停電時助手不動', D(f"NEW('dark',{TEAM});S.pile=50;S.out=50;const w=workers.filter(w=>S.own[w.id]),f=()=>w.map(w=>[w.g.position.x,w.g.position.z,w.n]);const a=f();RUN(5);return JSON.stringify(a)===JSON.stringify(f())"), True)
    check('平日助手會動', D(f"NEW('rush',{TEAM});S.pile=50;S.out=50;const w=workers.filter(w=>S.own[w.id]),f=()=>w.map(w=>[w.g.position.x,w.g.position.z,w.n]);const a=f();RUN(5);return JSON.stringify(a)===JSON.stringify(f())"), False)
    WAGE = f"S=freshRun(1,'std');leaveTitle();Object.assign(S.own,{TEAM});S.run.cards=['wage'];S.run.rar={{wage:0}};S.run.next=[EVID];S.money=5000;startDay();const a=[S.money,S.run.strike];S.money=0;S.run.next=[EVID];startDay();return [a[0]===5000,a[1],S.run.strike]"
    check('停電不付薪水也不罷工', D(WAGE.replace('EVID', "'dark'")), [True, False, False])
    check('平日照付薪水', D(WAGE.replace('EVID', "'rush'")), [False, False, True])
    check('停電時跑得更快', D(f"const go=(k)=>{{NEW(k,{TEAM});hero.position.set(-1,0,3.5);vel.x=vel.z=0;keys.d=true;RUN(.4);keys.d=false;return hero.position.x+1}};return Math.round(go('dark')/go('rush')*10)/10"), 1.3)

    STEAL = "NEW('fox');S.raw=0;S.out=%d;fox.t=0;for(let i=0;i<30*15&&!fox.flee;i++)update(1/30);return S.out"
    check('雪狐偷走四分之一', D(STEAL % 40), 30)
    check('雪狐最多偷 40 碗', D(STEAL % 400), 360)
    check('湯太少時雪狐不來', D("NEW('fox');S.raw=0;S.out=9;fox.t=0;RUN(8);return [fox.on,S.out]"), [False, 9])
    check('靠近就趕走，不會被偷', D("NEW('fox');S.raw=0;S.out=40;fox.t=0;for(let i=0;i<900&&!(fox.on&&fox.eat>0);i++)update(1/30);S.carry={type:'steak',n:1};const m=S.money;hero.position.set(5.6,0,-1.6);update(1/30);return [fox.flee,S.out,S.money-m]"), [True, 40, 40])
    check('緊急處理會趕走雪狐', D("NEW('fox');S.raw=0;S.out=40;S.money=9999;fox.t=0;RUN(.5);const a=inTrouble();emergency();return [a,fox.flee]"), [True, True])
    # 員工會端走一些湯，所以連手上、櫃台和賣掉的一起算
    check('滿級員工會趕走雪狐', D("NEW('fox',{helper:true});S.lv.train=3;S.raw=0;S.pile=0;S.out=40;fox.t=0;for(let i=0;i<30*15&&!fox.flee;i++)update(1/30);return [fox.flee,S.out+S.sell+S.served+workers[0].n]"), [True, 40])
    check('換天後雪狐離場', D("NEW('fox');S.out=40;fox.t=0;RUN(1);S.run.next=[];startDay();return [fox.on,fox.g.visible]"), [False, False])

    check('大豐收背包 1.5 倍', D("NEW('rush');const a=cap();NEW('haul');return [a,cap()]"), [12, 18])
    check('大豐收助手搬運 1.5 倍', D("NEW('rush');recalc();const a=loadOf('helper');NEW('haul');return [a,loadOf('helper')]"), [8, 12])
    check('大豐收魚肉 3 倍', D("const f=(k)=>{NEW(k);S.pile=0;spawnFish(false);fishes[0].n=1;fishes[0].hit=7;fishes[0].g.position.z=END;update(1/30);return S.pile};return f('haul')/f('rush')"), 3)
    check('大豐收魚肉可堆到 200', D("NEW('haul');S.pile=198;spawnFish(false);fishes[0].n=3;fishes[0].hit=7;fishes[0].g.position.z=END;update(1/30);return S.pile"), 200)
    check('隔天背包變小，手上的餐點留著也放得下', D("NEW('haul');S.carry={type:'dish',n:18};S.run.next=[];startDay();RUN(.2);const a=S.carry.n;hero.position.set(sellZone.x,0,sellZone.z);RUN(3);return [a,S.carry.n]"), [18, 0])

    check('停電時助手不會睡著', D(f"NEW('dark',{TEAM});S.run.lv=4;workers.forEach(w=>w.e=.01);RUN(3);return [workers.some(w=>w.g.visible&&w.nap),/叫醒/.test(hint())]"), [False, False])
    # 營業 110 秒時，最後一段想吃魚排；打烊清倉要照最後的口味算
    check('打烊清倉照最後的口味計價', D("NEW('taste',{grill:true},['late']);S.run.rar={late:1};const n=dayLen();S.run.t=0;S.run.earned=0;S.sell=0;S.sellSteak=10;recalc();closeOut();return [n,S.run.earned]"), [110, 384])
    check('90 秒的打烊清倉不變', D("NEW('taste',{grill:true});S.run.t=0;S.run.earned=0;S.sell=0;S.sellSteak=10;closeOut();return S.run.earned"), 384)

    for k in ('fox', 'haul', 'taste', 'dark'):
        raw(f"(()=>{{const NEW={NEW};CFG.lang='zh';NEW('{k}',{TEAM});S.out=40;fox.t=0;for(let i=0;i<60;i++)update(1/30);fxT=0;hud();hint();openFx();return 1}})()")
        pg.wait_for_timeout(200)
        t = pg.inner_text('#fxP')
        check(f'{k} 顯示在效果面板', raw(f"EV['{k}'][1]")[1:-1] in t, True)
        check(f'{k} 標示為有影響', '目前沒有影響' in t, False)
        raw("closeAll();draw();1")
        pg.screenshot(path=SHOTS + f'event-{k}.png')
    print(e)
    assert not e, e
