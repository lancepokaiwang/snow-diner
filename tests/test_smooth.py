"""流暢度：客人往前遞補不可瞬移；幀距忽長忽短時要自動降解析度"""
from _env import GAME, THREE, check
import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1280,'height':640});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(800)
    D=lambda c:json.loads(pg.evaluate('c=>JSON.stringify(__game.dev(c))',c))
    D("__game.pause(true);1")
    # 60fps 下賣 3 秒。追蹤前 150 個畫面位置的身體，每格每個位置找最近的前一格身體
    r=D("""(()=>{const m=new THREE.Matrix4(),n=150,im=parts[0].im,at=()=>[...Array(n)].map((_,i)=>{im.getMatrixAt(i,m);return[m.elements[12],m.elements[14],m.elements[0]]});
      lastDt=1/60;drawCrowd(n,0);let a=at(),most=0,moved=0;
      for(let f=0;f<180;f++){if(f%10===0)for(let k=0;k<3;k++)advance++;drawCrowd(n,f/60);const c=at();
        let jump=0;for(const q of c){if(q[2]<.3)continue;let d=9;for(const o of a)d=Math.min(d,Math.hypot(q[0]-o[0],q[1]-o[1]));if(d>.12)jump++}
        most=Math.max(most,jump);if(c.some((q,i)=>Math.hypot(q[0]-a[i][0],q[1]-a[i][1])>.001))moved++;a=c}
      return{most,moved:moved>20}})()""")
    check('單格內瞬移的客人數，且隊伍有前進',r,{'most':0,'moved':True})
    # 每次餵 4 秒的幀距；gain 決定降畫質後是否改善
    feed="""(seq,after)=>{CFG.gfx=0;tier=0;fPrev=null;noGain=0;applyGfx();let t=0,i=0;while(t<12000){const s=tier&&after?after:seq,q=s[i++%s.length];t+=q;watchFps(q)}return tier}"""
    check('165Hz 忽快忽慢 → 降一級後穩定',D(f"({feed})([6,12,6,18,6,12],[6])"),1)
    check('165Hz 穩定 → 不降',D(f"({feed})([6])"),0)
    check('60Hz 穩定 → 不降',D(f"({feed})([16,17,17])"),0)
    check('60Hz 偶爾一格掉幀 → 不降',D(f"({feed})([...Array(40).fill(16.7),33.4])"),0)
    check('降了也沒改善 → 還原',D(f"({feed})([6,12,6,18,6,12])"),0)
    check('30fps，降一級後 60fps',D(f"({feed})([33.3],[16.7])"),1)
    check('錯誤',e,[])
    b.close()
