from _env import GAME, GAME_PATH, THREE, SHOTS
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    for f in (GAME_PATH,):
        pg=b.new_page();e=[];pg.on('pageerror',lambda x:e.append(str(x)));pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
        pg.goto('file://'+f);pg.wait_for_timeout(1200);D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
        D("__game.pause(true);1")
        T=lambda setup:D("(()=>{S=freshRun(1,'std');leaveTitle();startDay();S.run.cards=['second'];S.run.rar={second:1};"+setup+";S.run.t=.01;for(let i=0;i<3&&S.run.phase==='play';i++)update(1/30);const a=[S.run.phase,Math.round(S.run.t),!!S.run.used,S.run.picks];return a})()")
        print(f.split('/')[-1]);print(' 一般沒達標',T("S.run.earned=100"));print(' 加碼沒達標',T("S.run.earned=600;S.run.picks=1;S.run.push=0;S.run.target=550;pushOn()"));print(' 收下後時間到',T("S.run.earned=600;S.run.picks=1;S.run.done=true"));print(' 魚王沒倒',T("S.run.day=7;S.run.ev=['boss'];S.run.bossHp=99;S.run.earned=99999"));print(' 已用過',T("S.run.used=true;S.run.earned=600;S.run.target=900;S.run.push=1"))
        if 'before' not in f: print(' 觸發後補到加碼目標',D("(()=>{S=freshRun(1,'std');leaveTitle();startDay();S.run.cards=['second'];S.run.earned=600;S.run.push=1;S.run.target=900;S.run.t=.01;update(1/30);update(1/30);earn(400);for(let i=0;i<3;i++)update(1/30);return [S.run.phase,S.run.picks]})()"))
        print(e);pg.close()
