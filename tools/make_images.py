"""重新產生 public/ 的圖：icon-180.png（由 icon.svg 轉出）與 share.jpg（遊戲標題畫面，1200×630）。
用法：npm run build 之後執行 python tools/make_images.py。標題畫面或圖示改了才需要重跑。"""
import pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'tests'))
from _env import GAME, THREE
from playwright.sync_api import sync_playwright
OUT = ROOT / 'public'
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 600, 'height': 600})
    # iOS 會自己加圓角，底色鋪滿才不會出現黑角
    svg = (OUT / 'icon.svg').read_text(encoding='utf-8').replace('rx="14"', 'rx="0"', 1).replace('v3a14 14 0 0 1-14 14H14A14 14 0 0 1 0 50z', 'v17H0z')
    pg.set_content(f'<style>body{{margin:0}}svg{{display:block;width:180px;height:180px}}</style>{svg}')
    pg.screenshot(path=str(OUT / 'icon-180.png'), clip={'x': 0, 'y': 0, 'width': 180, 'height': 180}); b.close()
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    pg.route('**/three.min.js', lambda r: r.fulfill(path=THREE, content_type='text/javascript'))
    pg.goto(GAME); pg.evaluate("__game.dev('CFG.gfx=1;applyGfx();1')")
    pg.add_style_tag(content='#title nav,#toast{display:none!important}')
    pg.wait_for_timeout(3000); pg.screenshot(path=str(OUT / 'share.jpg'), type='jpeg', quality=85)
