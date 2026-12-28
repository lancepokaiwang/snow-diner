()=>{const g=__game;g.pause(true);renderer.setAnimationLoop(null);burst=()=>{};fly=()=>{};puff=()=>{};sfx=()=>{};
const Z=g.pos,T2=dockZone,G=grillZone,K=steakZone;
window.sim=(o)=>{META={lv:o.meta||4,best:0};S=freshRun(o.lv||1,o.kit||'std');resetWorld();startDay();closeAll();
 hero.position.set(-.5,0,2.8);let target=null,lz=0;const out=[];const plan=o.plan||o.smart?['saw2','bag','stove','grill','waiter','helper','server','clerk','angler','saw3']:['saw2','bag','stove','grill','waiter','helper'];
 const R=()=>S.run;
 const choose=()=>{const h=hero.position,c=S.carry,L=Math.max(5,Math.min(cap(),(o.load||30)*(haulDay()?1.5:1)));
  if(o.stand&&o.stand())return h;
  if(bossOn()&&kingZ>-5.5)return slam<1.3?{x:.8,z:-3.5}:bossZone;
  if(!o.noEv){if(brk)return brk.p;const q=seals.find(q=>q.on&&!q.flee&&q.g.position.z<6);if(q)return q.g.position;if(foxNear()&&fox.g.position.x<6)return fox.g.position;}
  if(c.type==='wood')return c.n>=6||target===Z.inZone?Z.inZone:woodZone;
  if(!o.noEv&&needWood()&&S.run.heat<.4&&c.type===null)return woodZone;
  if(!o.noEv){const w=workers.find(w=>w.g.visible&&w.nap);if(w&&c.type===null)return w.g.position}
  const nx=plan.find(k=>!S.own[k]),aff=nx&&pads.find(p=>p.id===nx&&p.open&&S.money>=cost(p)-(S.paid[p.id]||0));if(aff)return aff.pos;
  const hold=has('last')&&S.run.t>22&&S.run.t<32;
  if(c.type==='tuna')return (c.n>=L||target===G)?G:T2;
  if(c.type==='steak')return (c.n>=L||S.steak==0||target===Z.sellZone)?Z.sellZone:K;
  if(c.type==='meat'){if(has('sushi')&&S.raw>25)return Z.sellZone;return (c.n>=L||S.pile==0||target===Z.inZone)?Z.inZone:Z.pilePos}
  if(c.type==='dish')return (c.n>=L||S.out==0||target===Z.sellZone)?Z.sellZone:Z.pickZone;
  if(!has('magnet')&&!S.own.clerk&&((S.cash>=150&&(nx||S.cash>600))||(target===Z.cashPos&&S.cash>0)))return Z.cashPos;
  if(S.own.grill&&!(has('bowl')&&!has('chef')&&S.out>12))return S.steak>=Math.min(L,15)?K:S.dock>=10?T2:S.out>=8?Z.pickZone:S.pile>0&&S.raw<30?Z.pilePos:T2;
  if(S.out>=8)return Z.pickZone;if(S.pile>0&&S.raw<30)return Z.pilePos;if(S.out>0)return Z.pickZone;if(S.cash>0)return Z.cashPos;return Z.pickZone};
 const step=()=>{target=choose();const h=hero.position;let dx=target.x-h.x,dz=target.z-h.z,l=Math.hypot(dx,dz);
  if(o.lazy&&Math.random()<o.lazy)lz=12;if(lz>0){lz--;l=0}input.x=l>.3?dx/l:0;input.z=l>.3?dz/l:0;update(1/30);
  if(o.em&&inTrouble()&&S.money>emCost()*4)emergency();if(o.up&&Math.random()<.03){recalc();for(const id of S.run.cards)if(canUp(CARD[id])&&cl(id)<CLMAX&&S.money>cardCost(id)*2){S.money-=cardCost(id);S.run.clv=Object.assign({},S.run.clv,{[id]:cl(id)+1})}}if(o.smart&&Math.random()<.03){if(slots()<need()&&S.money>=slotCost()){S.money-=slotCost();S.sx++}for(const p of pads)if(DVTXT[p.id]&&S.own[p.id]&&(S.dv[p.id]||1)<DVMAX&&S.money>=dvCost(p)*1.3){S.money-=dvCost(p);S.dv[p.id]=(S.dv[p.id]||1)+1}}
  if(!o.noShop&&Math.random()<.03&&(used()>=Math.min(slots(),plan.length)||S.money>1500))if(o.train&&S.lv.train<Math.min(3,o.train)&&STAFF.some(k=>S.own[k])&&S.money>=price('train')*1.2){S.money-=price('train');S.lv.train++}for(const k of ['price','speed','bag'])if(S.lv[k]<SHOP[k][2]&&S.money>=price(k)){S.money-=price(k);S.lv[k]++}};
 for(let d=1;d<=(o.days||7);d++){let hitT=null,guard=0;if(o.full){S.run.target=1e9;S.run.bossHp=Math.min(S.run.bossHp,1e9)}
  while(['play','choice'].includes(S.run.phase)&&guard++<20000){if(S.run.phase==='choice'){if(hitT===null)hitT=Math.round(dayLen()-S.run.t);if(o.push==='all'||(o.push==='one'&&!S.run.push))pushOn();else if(o.close)endDay();else keepOpen()}else step()}
  const q=S.run,e=q.earned,gg=goal();out.push({d,e,g:gg,r:e/gg,hit:hitT,push:q.push,picks:q.picks,ok:q.phase==='cards'||(d%7===0&&q.bossHp<=0&&e>=gg),m:S.money,ev:q.ev.join('+'),own:used(),hp:q.bossHp|0});
  if(o.full){if(d===o.days)break;q.phase='cards';q.picks=o.cards.length&&d===1?o.cards.length:0;q.offer=['x'];planDay(d+1)}if(q.phase==='over'&&d===7&&o.days>7&&out.at(-1).ok){q.phase='cards';q.picks=2;planDay(8);roll()}if(q.phase==='over')break;
  if(o.em&&S.run.phase==='cards'&&S.run.next.length&&S.money>preCost()*3){S.money-=preCost();if(S.run.next.includes('boss'))S.run.trap=true;else S.run.next=[]}
  const road=()=>{fixRoad();const r=S.run.road,calm=r.findIndex(q=>!q.ev.length),pay=o.em&&o.road!=='event'&&calm<0&&S.money>preCost()*3;
   if(pay){payWard(preCost());cancelRoad()}else takeRoad(o.road==='calm'?Math.max(0,calm):o.road==='event'?(calm===0?1:Math.floor(Math.random()*2)):Math.floor(Math.random()*2))};
  while(S.run.phase==='cards'){if(S.run.picks>0&&S.run.offer.length){const f=o.cards&&o.cards.find(c=>!has(c.id||c));if(o.cards==='none'||(o.cards&&!f)){S.run.picks=0;continue}pick(f||S.run.offer[Math.floor(Math.random()*S.run.offer.length)])}else{if(S.run.road.length)road();S.run.day++;startDay()}}}
 closeAll();return out};
window.many=(o,n)=>{const F=eval('('+o+')'),a=[];for(let i=0;i<n;i++)a.push(sim(F));const med=x=>x.sort((a,b)=>a-b)[x.length>>1];const days=[...Array(F.days||7)].map((_,i)=>a.map(x=>x[i]).filter(Boolean));
 return {win:a.filter(x=>x.length===(F.days||7)&&x.at(-1).ok).length+'/'+n,die:days.map((d,i)=>a.filter(x=>x.length===i+1&&!x[i].ok).length).join(' '),r:days.map(d=>d.length?med(d.map(q=>q.r)).toFixed(2):'-').join(' '),e:days.map(d=>d.length?med(d.map(q=>q.e)):0).join(' '),hit:days.map(d=>d.length?med(d.map(q=>q.hit??99)):0).join(' '),picks:days.map(d=>d.length?(d.reduce((s,q)=>s+q.picks,0)/d.length).toFixed(1):0).join(' '),m:days.map(d=>d.length?med(d.map(q=>q.m)):0).join(' '),tot:Math.round(a.reduce((s,x)=>s+x.reduce((t,q)=>t+q.e,0),0)/n)}}}
