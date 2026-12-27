from _env import GAME, GAME_PATH, THREE, SHOTS, SIM, check
import re,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500);pg.set_default_timeout(400000)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='7 天').click();pg.locator('#dlg button',has_text='開始營業').click();pg.wait_for_timeout(300)
    check('示範畫面不計數',D('META.st||{}'),{})
    D("bump('sold',1);1");pg.wait_for_timeout(700);pg.screenshot(path=SHOTS+'z1.png')
    D("const kk=()=>['cut','earn','seal','fix','king','leg'].forEach(k=>bump(k,120));kk();1");pg.click('#menuBtn');pg.click('#mAch');pg.wait_for_timeout(300);pg.screenshot(path=SHOTS+'z2.png')
    pg.locator('#achTabs button').nth(1).click();pg.wait_for_timeout(200);pg.screenshot(path=SHOTS+'z3.png');pg.locator('#ach [data-close]').click();pg.click('#menuBtn');pg.click('#home')
    D("ACH.forEach(a=>hi(a.k,a.g));popQ=[];1")
    for i,k in enumerate(['winter','king','angler','seal','night','mystic','gold']):
        D(f"META.skin='{k}';dress();1");pg.wait_for_timeout(2900 if i==0 else 700);pg.screenshot(path=SHOTS+f'k{i}.png')
    check('全部',D('[achN(),ACH.length]'),[47,47]);D("saveMeta();1");pg.reload();pg.wait_for_timeout(1500);check('重開保留',D('[META.skin,worn,achN()]'),['gold','gold',47])
    pg.locator('#titleBtns button').first.click();D("S.carry={type:'dish',n:12};hero.position.set(1,0,2);1");pg.wait_for_timeout(600);pg.screenshot(path=SHOTS+'k7.png');pg.click('#menuBtn');pg.click('#home')
    pg.click('#tLang');pg.click('#tAch');t=pg.inner_text('#ach');pg.locator('#achTabs button').nth(1).click();t+=pg.inner_text('#ach');check('漏翻',re.findall('.*[\u4e00-\u9fff].*',t),[]);pg.locator('#ach [data-close]').click()
    pg.click('#tSet');pg.click('#wipe');pg.click('#wipe');check('清除',D('[achN(),worn,META.era>0]'),[0,'chef',True])
    # 自動玩家實際能拿到哪些
    D('('+open(SIM,encoding='utf-8').read()+')()')
    print(D("(()=>{const go=(o,n)=>{for(let i=0;i<n;i++)sim(o)};META={lv:1,best:0};const names=()=>Object.keys(META.ach||{});const keep=META;const o2=[];let acc={st:{},ach:{},col:{},lv:1,best:0};for(const [o,n] of [[{push:'one',smart:1},2],[{push:'all',smart:1,days:24},4],[{smart:1,push:'one',cards:['solo']},2]])for(let i=0;i<n;i++){sim(o);acc=mergeMeta(acc,Object.assign({},META));o2.push(Object.keys(acc.ach).length)}return {逐輪:o2,沒拿到:ACH.filter(a=>!acc.ach[a.id]).map(a=>a.id)}})()"))
    print(e)
