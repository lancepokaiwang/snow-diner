from _env import GAME, GAME_PATH, THREE, SHOTS
import json
from playwright.sync_api import sync_playwright
store={}
MOCK='''window.claude={use:async n=>n==='user'?{id:async()=>'u1'}:n==='db'?{doc:p=>{window.__path=p;return {set:async d=>{await window.__set(p,JSON.stringify(d))},onSnapshot:(f)=>{let last=undefined;const go=async()=>{const r=await window.__get(p);if(r!==last){last=r;f({exists:!!r,data:()=>JSON.parse(r),metadata:{fromCache:false}})}};go();setInterval(go,150)}}}}:null};'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);errs=[]
    def dev(cloud=True):
        c=b.new_context(viewport={'width':390,'height':844});g=c.new_page();g.on('pageerror',lambda x:errs.append(str(x)))
        g.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
        if cloud:
            g.expose_function('__set',lambda k,v:store.__setitem__(k,v));g.expose_function('__get',lambda k:store.get(k));g.add_init_script(MOCK)
        g.goto(GAME);g.wait_for_timeout(2500);return g
    D=lambda g,c:g.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    btns=lambda g:g.locator('#titleBtns button').all_inner_texts()
    A=dev();print('A 空',D(A,'cState'),list(store))
    A.locator('#titleBtns button',has_text='7 天').click();A.locator('#dlg button',has_text='開始營業').click()
    D(A,"S.money=1234;S.run.day=4;S.run.cards=['combo'];META.lv=3;META.col={combo:2};saveMeta();save();lastPush=0;1");A.wait_for_timeout(300);D(A,"clearTimeout(pushT),pushT=0,push(),1");A.wait_for_timeout(600)
    print('A 上傳',D(A,'[cState,CL.dirty]'),store.keys())
    B=dev();print('B 自動載入',btns(B),D(B,'[META.lv,META.col,cState]'));B.screenshot(path=SHOTS+'y1.png')
    B.locator('#titleBtns button').first.click();print('B 續玩',D(B,'[S.money,S.run.day,S.run.cards]'))
    D(B,"S.money=5000;S.run.day=6;save();clearTimeout(pushT);pushT=0;lastPush=0;push();1");B.wait_for_timeout(700)
    print('A 還在玩、也有新進度',D(A,'[cState,S.run.day]'));A.click('#menuBtn');A.click('#home');A.wait_for_timeout(300);A.screenshot(path=SHOTS+'y2.png');print(A.inner_text('#dlg'))
    A.locator('#dlg button',has_text='雲端').click();A.wait_for_timeout(300);print('A 選雲端',btns(A),D(A,'[cState,CL.dirty]'))
    A.locator('#titleBtns button').first.click();D(A,"S.run.day=7;save();clearTimeout(pushT);pushT=0;lastPush=0;push();1");A.wait_for_timeout(500);A.click('#menuBtn');A.click('#home');A.wait_for_timeout(200)
    B.click("#menuBtn");B.click("#home");B.wait_for_timeout(300);print("B 回標題",B.locator("#dlg button").all_inner_texts()[:1]);B.locator("#dlg button",has_text="雲端").click();B.wait_for_timeout(400);A.locator("#titleBtns button").first.click();D(A,"S.run.day=9;save();clearTimeout(pushT);pushT=0;lastPush=0;1");B.wait_for_timeout(100);C2=B.context;B.close();D(A,'push(),1');A.wait_for_timeout(500);A.click('#menuBtn');A.click('#home');B=C2.new_page();B.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'));B.expose_function('__set',lambda k,v:store.__setitem__(k,v));B.expose_function('__get',lambda k:store.get(k));B.add_init_script(MOCK);B.goto(GAME);B.wait_for_timeout(2500)
    A.wait_for_timeout(500);print('A 此時',D(A,'[cState,CL.dirty,CL.play]'));A.evaluate("__game.dev('closeAll()')")
    print('B 重開（只看過第7天）',btns(B)[0],D(B,'[cState,CL.dirty,anyModal()]'))
    # 存檔碼 → 沒有雲端的裝置
    A.click('#tSet');A.click('#syncBtn');A.wait_for_timeout(400);code=A.input_value('#codeOut');A.screenshot(path=SHOTS+'y3.png');print('碼長',len(code))
    G=dev(False);print('G 狀態',D(G,'cState'));G.click('#tSet');G.click('#syncBtn');G.fill('#codeIn','亂寫');G.click('#codeLoad');G.wait_for_timeout(200);print(G.inner_text('#codeLoad'));G.fill('#codeIn',code);G.click('#codeLoad');G.wait_for_timeout(500);print('G 載入',btns(G))
    print('壞資料',D(G,"[vet({v:1,free:{own:{},paid:{},carry:{},money:'<img>'},run:{own:{},paid:{},carry:{},money:1,run:{day:'<b>',t:1,kit:'std',phase:'play'}},meta:{lv:'<i>'}})]"))
    # 清除進度也要同步
    A.locator('#sync [data-close]').click();A.click('#tSet');A.click('#wipe');A.click('#wipe');D(A,"clearTimeout(pushT),pushT=0,lastPush=0,push(),1");A.wait_for_timeout(600);print('清除後雲端',json.loads(list(store.values())[0])['run'],btns(A))
    G.click('#tLang');G.click('#tSet');G.click('#syncBtn');import re;print('英文漏翻',re.findall('.*[\u4e00-\u9fff].*',G.inner_text('#sync')));print('errs',errs)
