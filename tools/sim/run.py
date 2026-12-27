import os
HERE=os.path.dirname(os.path.abspath(__file__));sys_path=os.path.join(HERE,'..','..','tests')
import sys
sys.path.insert(0,sys_path)
from _env import GAME, THREE
SIM=os.path.join(HERE,'sim.js')
import sys,json
from playwright.sync_api import sync_playwright
def go(cases,n):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
        pg.on('pageerror',lambda x:e.append(str(x)))
        pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
        pg.goto(GAME);pg.wait_for_timeout(1500);pg.set_default_timeout(560000)
        pg.evaluate(f"__game.dev({json.dumps('('+open(SIM,encoding='utf-8').read()+')()')})")
        for nm,o in cases:
            q=pg.evaluate('([o,n])=>many(o,n)',[o,n]);print(f"{nm:22}",q['win'],'死',q['die'],'| r',q['r'],'| e',q['e'],'| hit',q['hit'],'| 卡',q['picks'],'| $',q['m'],flush=True)
        print('errs',e[:3])
if __name__=='__main__': go([l.split('=',1) for l in sys.argv[2:]],int(sys.argv[1]))
