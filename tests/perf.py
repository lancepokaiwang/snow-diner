from _env import GAME, GAME_PATH, THREE, SHOTS
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':1600,'height':900});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1500)
    D=lambda c:pg.evaluate('c=>JSON.stringify(__game.dev(c))',c)
    pg.locator('#titleBtns button',has_text='自由經營').click()
    D("__game.pause(true);['saw1','saw2','saw3','bag','stove','helper','waiter','clerk','angler','server','grill','pond','tower'].forEach(k=>S.own[k]=true);S.served=400;S.sell=60;S.out=100;S.steak=60;S.pile=60;S.cash=600;for(let i=0;i<200;i++)update(1/60);1")
    print(D("""(()=>{const R=renderer,o={};R.info.autoReset=false;R.info.reset();draw();o.calls=R.info.render.calls;o.tris=R.info.render.triangles;R.info.reset();sun.castShadow=false;draw();o.callsNoShadow=R.info.render.calls;sun.castShadow=true;
      const real=R.render;R.render=()=>{};let t=performance.now();for(let i=0;i<200;i++){input.x=Math.sin(i/9);update(1/60)}o.updateMs=(performance.now()-t)/200;t=performance.now();for(let i=0;i<200;i++)draw();o.drawJsMs=(performance.now()-t)/200;
      const f=drawCrowd;t=performance.now();for(let i=0;i<200;i++)drawCrowd(280,i);o.crowdMs=(performance.now()-t)/200;t=performance.now();for(let i=0;i<200;i++)ambience();o.ambMs=(performance.now()-t)/200;t=performance.now();for(let i=0;i<200;i++)scene.updateMatrixWorld();o.matMs=(performance.now()-t)/200;R.render=real;let n=0;scene.traverse(()=>n++);o.nodes=n;return o})()"""))
    # 位移平滑度：以 60Hz 含抖動模擬，量角色在螢幕上的每格位移
    print(D("""(()=>{S.run=null;hero.position.set(-2,0,3);input.x=1;input.z=0;const xs=[];let prev=null;const real=renderer.render;renderer.render=()=>{};for(let i=0;i<50;i++){const dt=(i%5===4?2:1)/60;lastDt=dt;update(dt);draw();camera.updateMatrixWorld();const v=hero.position.clone().project(camera);if(prev!==null&&i>12)xs.push(+(((v.x-prev)*800)/dt/60).toFixed(1));prev=v.x}renderer.render=real;input.x=0;return xs})()"""))
    print(e)
