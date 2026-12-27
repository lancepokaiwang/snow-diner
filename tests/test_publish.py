"""公開網站的檢查：用假的正式網域開啟 dist/，不攔截 Three.js，確認自給自足且沒有測試入口。"""
from _env import ROOT
import mimetypes, re
from playwright.sync_api import sync_playwright
DIST = ROOT / 'dist'
html = (DIST / 'index.html').read_text(encoding='utf-8')
assert 'claude:search' not in html and 'cdn.jsdelivr' not in html
for k in ('og:title', 'og:description', 'twitter:card'): assert k in html, k
site = re.search(r'property="og:url" content="([^"]*)"', html)
img = re.search(r'property="og:image" content="([^"]*)"', html)
assert bool(site) == bool(img), '有正式網址時才放分享圖，兩者要一起出現'
if img: assert img[1].startswith('https://') and (DIST / img[1].rsplit('/', 1)[1]).exists()
assert (DIST / 'share.jpg').stat().st_size < 400_000 and (DIST / 'three.LICENSE.txt').exists()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader']); errs = []
    def visit(base):
        pg = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); out, miss = [], []
        pg.on('pageerror', lambda x: errs.append(str(x)))
        def serve(r):
            u = r.request.url.split('?')[0]
            if not u.startswith(base): out.append(u); return r.abort()
            f = DIST / (u[len(base):] or 'index.html')
            if not f.is_file(): miss.append(u); return r.fulfill(status=404)
            r.fulfill(path=str(f), content_type=mimetypes.guess_type(f.name)[0] or 'text/plain')
        pg.route('**/*', serve); pg.goto(base); pg.wait_for_selector('#titleBtns button')
        for h in pg.eval_on_selector_all('link[rel~=icon],link[rel=apple-touch-icon]', 'e=>e.map(x=>x.href)'):
            assert (DIST / h[len(base):]).is_file(), h
        assert pg.locator('link[rel~=icon]').count() and pg.locator('link[rel=apple-touch-icon]').count()
        # 沒按「開始雲端同步」之前，連同步伺服器都不可以連
        assert out == [] and miss == [], (out, miss)
        return pg.evaluate('typeof window.__game')
    assert visit('https://someone.github.io/snow-diner/') == 'undefined'; print('正式網域沒有測試入口')
    assert visit('http://localhost:3000/') == 'object'; print('本機仍有測試入口')
    assert visit('http://localhost.evil.example/') == 'undefined'; print('相似網域沒有測試入口')
    print(errs)
