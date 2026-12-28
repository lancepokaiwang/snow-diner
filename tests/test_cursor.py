"""滑鼠游標：用滑鼠時是自製的大游標，觸控裝置不套用；並輸出放在遊戲畫面上的預覽圖。"""
from _env import GAME, THREE, SHOTS, check
import re
from playwright.sync_api import sync_playwright
KIND = '''s=>{const c=getComputedStyle(document.querySelector(s)).cursor,v=getComputedStyle(document.documentElement);
return ['arrow','mitt','grip'].find(k=>v.getPropertyValue('--cur-'+k).trim().slice(0,400)===c.slice(0,400))||c}'''
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']); errs = []
    def visit(**kw):
        pg = b.new_context(**kw).new_page(); pg.on('pageerror', lambda x: errs.append(str(x)))
        pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='text/javascript'))
        pg.goto(GAME); pg.wait_for_selector('#titleBtns button'); return pg
    pg = visit(viewport={'width': 1280, 'height': 640})
    check('畫面', pg.evaluate(KIND, 'canvas'), 'arrow')
    check('按鈕', pg.evaluate(KIND, '#titleBtns button'), 'mitt')
    pg.evaluate("document.querySelector('#titleBtns button').disabled=true")
    check('停用的按鈕', pg.evaluate(KIND, '#titleBtns button'), 'arrow')
    # 圖要真的解得開，熱點要在圖內
    for k in ('arrow', 'mitt', 'grip'):
        v = pg.evaluate("k=>getComputedStyle(document.documentElement).getPropertyValue('--cur-'+k)", k)
        url, x, y = re.search(r'url\([\'"](.*)[\'"]\) (\d+) (\d+)', v, re.S).groups()
        w = pg.evaluate("async u=>{const i=new Image();i.src=u;await i.decode();return i.naturalWidth}", url)
        check(k + ' 大小', w, 52); assert int(x) < w and int(y) < w
        pg.evaluate("""([u,n])=>{const i=new Image();i.src=u;i.style.cssText=`position:fixed;z-index:9999;top:40px;left:${40+n*80}px`;document.body.append(i);
          const j=i.cloneNode();j.style.top='110px';j.style.width='208px';j.style.left=40+n*220+'px';document.body.append(j)}""", [url, ('arrow', 'mitt', 'grip').index(k)])
    pg.screenshot(path=SHOTS + 'cursor.png')
    # 標題畫面蓋著 canvas，先藏起來再按住拖曳
    pg.evaluate("document.querySelectorAll('body>*').forEach(e=>{if(e.tagName!=='CANVAS'&&e.id!=='stick')e.style.display='none'})")
    pg.mouse.move(700, 400); pg.mouse.down(); pg.mouse.move(740, 400)
    check('拖曳', pg.evaluate(KIND, 'canvas'), 'grip')
    pg.mouse.up(); check('放開', pg.evaluate(KIND, 'canvas'), 'arrow')
    m = visit(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    check('手機', m.evaluate(KIND, 'canvas'), 'auto')
    check('錯誤', errs, [])
