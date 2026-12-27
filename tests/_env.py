"""測試共用路徑。測的是 dist/index.html，跑之前要先 npm run build。"""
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
