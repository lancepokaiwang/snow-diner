"""存檔接近最大時的位元組數。伺服器上限是 60,000，這裡保留 25% 餘裕。"""
from _env import GAME, THREE, check
from playwright.sync_api import sync_playwright
FULL='''(()=>{
  CFG.gfx=1;
  const x=0.1+0.2,own={},paid={};
  for(const p of pads){own[p.id]=true;paid[p.id]=99999.123456789;}
  const fill=s=>{s.own=own;s.paid=paid;for(const k in s)if(typeof s[k]==='number')s[k]=123456789+x;s.dv=Object.fromEntries(pads.map(p=>[p.id,3]));return s;};
  const run=fill(freshRun(9,KITS[0].id)),R=run.run,ids=CARDS.map(c=>c.id);
  for(const k in R)if(typeof R[k]==='number')R[k]=123456789+x;
  R.cards=ids;R.rar=Object.fromEntries(ids.map(i=>[i,3]));R.clv=Object.fromEntries(ids.map(i=>[i,3]));
  R.ev=Object.keys(EV);R.next=Object.keys(EV);R.bag=[...Object.keys(EV),...Object.keys(EV)];R.road=[0,1].map(()=>({ev:Object.keys(EV).slice(0,2),rw:'card'}));R.rw=R.nextRw='card';R.offer=ids.slice(0,6).map(id=>({id,r:3}));
  META={lv:99,best:123456789,era:Date.now(),skin:'chef',col:Object.fromEntries(ids.map(i=>[i,3])),st:Object.fromEntries(Object.keys(byStat).map(k=>[k,999999999])),ach:Object.fromEntries(ACH.map(a=>[a.id,1]))};
  localStorage.setItem(KEY,JSON.stringify(fill(fresh())));localStorage.setItem(RKEY,JSON.stringify(run));
  const b=bundle();
  return {bytes:new TextEncoder().encode(JSON.stringify(b)).length,free:!!b.free,cards:b.run?b.run.run.cards.length:0,all:ids.length,ach:Object.keys(b.meta.ach).length};
})()'''
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader']);pg=b.new_page(viewport={'width':390,'height':844});e=[]
    pg.on('pageerror',lambda x:e.append(str(x)))
    pg.route('**/three.min.js',lambda r:r.fulfill(path=THREE,content_type='text/javascript'))
    pg.goto(GAME);pg.wait_for_timeout(1000)
    r=pg.evaluate('c=>__game.dev(c)',FULL);print('存檔',r)
    assert r['free'] and r['cards']==r['all'] and r['ach']>0, '存檔沒有填滿'
    assert r['bytes']<45000, r['bytes']
    VET='''(()=>{const f=(q)=>{const run=freshRun();q(run.run);const r=vet({v:1,t:1,run,meta:{}}).run.run;return [r.road,r.rw,r.nextRw,r.calm]};
      return JSON.stringify([f(R=>Object.assign(R,{road:[{ev:['fox','bad'],rw:'x'},7],rw:'zz',nextRw:'rare',calm:'2'})),f(R=>{for(const k of ['road','rw','nextRw','calm'])delete R[k]})])})()'''
    check('二選一欄位過濾',pg.evaluate('c=>__game.dev(c)',VET),[[[{'ev':['fox'],'rw':''}],'','rare',0],[[],'','',0]])
    print(e)
    assert not e,e
