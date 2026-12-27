from _env import GAME, GAME_PATH, THREE, SHOTS
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('async c=>JSON.stringify(await __game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(1200)
    print('旋律長度',D("Object.entries(SONG).filter(([k,g])=>g.mel.length%32||g.mel.some(n=>Number.isNaN(n))).map(q=>q[0])"),D("Object.keys(SONG).length"),D("Object.keys(FX).length"))
    print(D("""(async()=>{const keep=[ac,bus],res={},bad=[];const meas=async(sec,fn)=>{ac=new OfflineAudioContext(1,44100*sec,44100);buildBus();bus.fx.gain.value=1;bus.mu.gain.value=1;ac.suspend(.5).then(()=>{fn();ac.resume()});const d=(await ac.startRendering()).getChannelData(0);let pk=0,s=0;for(const x of d){pk=Math.max(pk,Math.abs(x));s+=x*x}return [+pk.toFixed(2),+Math.sqrt(s/d.length).toFixed(3)]};
      for(const k in SONG)res['♪'+k]=await meas(12,()=>{for(let i=0,t=.55;t<11.5;i++,t+=30/SONG[k].bpm)playStep(k,i,t)});
      for(const k in FX){const v=await meas(2,()=>FX[k](['reveal','get','charge'].includes(k)?3:k==='pay'?.5:1));if(v[0]<.012||v[0]>.98)bad.push([k,...v])}[ac,bus]=keep;return [res,'過小或破音:',bad]})()"""))
    D("__game.pause(true);1");q=lambda c:D(f"(()=>{{closeAll();S.run.phase='play';S.run.ev=[];S.run.day=1;S.run.t=60;S.run.target=1e9;S.run.bossHp=S.run.bossMax=500;{c};return wantSong()}})()")
    print({k:q(c) for k,c in {'平日':'','雙數天':'S.run.day=2','暴風雪':"S.run.ev=['storm']",'故障日':"S.run.ev=['jam']",'海豹日':"S.run.ev=['seal']",'尖峰':"S.run.ev=['rush'];S.run.t=50",'最後15秒':'S.run.t=10','魚王':"S.run.ev=['boss']",'魚王半血':"S.run.ev=['boss'];S.run.bossHp=100",'抽卡':"S.run.phase='cards'",'商店':"$('shop').style.display='flex'",'無盡':'S.run.day=9'}.items()})
    D("closeAll();S.run.phase='play';S.run.ev=['storm'];S.run.day=3;S.run.t=50;__game.pause(false);1");pg.wait_for_timeout(2500);print('實際切換',D("[mus.song,+bus.amb.wind.g.gain.value.toFixed(3)]"),e)
