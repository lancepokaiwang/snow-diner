from _env import GAME, GAME_PATH, THREE, SHOTS
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('async c=>JSON.stringify(await __game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(1500)
    print('音訊',D("[ac.state,mus.song,mus.step,bus.mu.gain.value]"))
    # 離線算出每首曲子與每個音效的音量
    print(D("""(async()=>{const keep=[ac,bus],res={};const meas=async(sec,fn)=>{ac=new OfflineAudioContext(1,44100*sec,44100);buildBus();bus.fx.gain.value=1;bus.mu.gain.value=1;ac.suspend(.5).then(()=>{fn();ac.resume()});const d=(await ac.startRendering()).getChannelData(0);let pk=0,s=0;for(const x of d){pk=Math.max(pk,Math.abs(x));s+=x*x}return [+pk.toFixed(2),+Math.sqrt(s/d.length).toFixed(3)]};
      for(const k in SONG)res['♪'+k]=await meas(12,()=>{for(let i=0,t=.55;t<11.5;i++,t+=30/SONG[k].bpm)playStep(k,i,t)});
      for(const k in FX)res[k]=await meas(2,()=>FX[k](k==='reveal'||k==='get'||k==='charge'?3:k==='pay'?.5:1));[ac,bus]=keep;return res})()"""))
    print('樂譜長度',D("Object.entries(SONG).map(([k,g])=>[k,g.mel.length,g.ch.length])"))
    # 抽卡：指定稀有度
    D("S.run.earned=1200;S.run.phase='cards';S.run.picks=2;S.run.od=2;S.run.next=['jam'];S.run.seen=false;S.run.cards=['big'];S.run.rar={big:0};S.run.offer=[{id:'full',r:0},{id:'big',r:2},{id:'solo',r:3}];S.money=900;showCards();1")
    for n,t in [('c0',250),('c1',900),('c2',450),('c3',1050),('c4',950),('c5',900)]: pg.wait_for_timeout(t);pg.screenshot(path=SHOTS+n+'.png')
    pg.wait_for_function("__game.dev('S.run.seen')");pg.wait_for_timeout(300);pg.locator('.draw').nth(2).click();pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'c6.png');pg.wait_for_timeout(1500);pg.evaluate("__game.dev('S.run.picks=3;1')");print('選後',D("[S.run.cards,S.run.rar,S.run.picks,unit(false)]"))
    pg.locator('.draw').first.click();pg.wait_for_timeout(600);print('點擊跳過',D("[document.querySelectorAll('.draw.open').length,S.run.offer.length,S.run.seen]"))
    pg.wait_for_function("__game.dev('S.run.seen')");pg.reload();pg.wait_for_timeout(1500);pg.locator('#titleBtns button').first.click();pg.wait_for_timeout(400);pg.wait_for_function("__game.dev('S.run.seen')");print('續玩不重播',D("document.querySelectorAll('.draw.open').length"));pg.wait_for_timeout(300);D('S.run.picks=1;1');pg.locator('.draw').first.click();pg.wait_for_timeout(1800);print('下一天',D("[S.run.day,S.run.phase]"))
    pg.click('#menuBtn');pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'c7.png')
    print('機率',D("(()=>{const o={};for(const od of [0,1,2]){S.run.od=od;const c=[0,0,0,0];for(let i=0;i<20000;i++)c[rollRar()]++;o[od]=c.map(x=>+(x/200).toFixed(1))}return o})()"))
    print(e)
