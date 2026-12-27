"""測試共用路徑。測的是 dist/index.html，跑之前要先 npm run build。"""
import json
import os, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
GAME_PATH = str(ROOT / 'dist' / 'index.html')
GAME = (ROOT / 'dist' / 'index.html').as_uri()
THREE = str(ROOT / 'node_modules' / 'three' / 'build' / 'three.min.js')
SHOTS = str(ROOT / 'tests' / 'shots') + os.sep
os.makedirs(SHOTS, exist_ok=True)
for p in (GAME_PATH, THREE):
    if not os.path.exists(p):
        raise SystemExit(f'找不到 {p}，請先執行 npm install 和 npm run build')
SIM = str(ROOT / 'tools' / 'sim' / 'sim.js')


def check(label, got, want):
    """印出數值並比對；got 可以是 dev() 傳回的 JSON 字串"""
    if isinstance(got, str) and got[:1] in '[{"tfn-0123456789':
        try:
            got = json.loads(got)
        except ValueError:
            pass
    print(label, got)
    assert got == want, f'{label}：得到 {got!r}，應為 {want!r}'
