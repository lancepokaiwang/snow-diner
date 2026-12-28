/* ---------- 雪狐 ----------
   湯夠多才會來，走到鍋邊停 3 秒就叼走四分之一；靠近就會逃走 */
const FOXAT = V(4.6, 0, -1.6),
  FOXHOME = V(9.5, 0, -1.6);
const foxNear = () => fox.on && !fox.flee;
function foxReset(t) {
  fox.on = fox.flee = fox.g.visible = false;
  fox.eat = 0;
  fox.t = t;
}
function foxFlee() {
  fox.flee = true;
  sfx('shoo');
}
function foxStep(dt) {
  if (!evOn('fox')) {
    if (fox.on) foxReset(0);
    return;
  }
  const g = fox.g;
  if (!fox.on) {
    fox.t -= dt;
    if (fox.t > 0 || S.out < 10) return;
    fox.on = g.visible = true;
    fox.flee = false;
    fox.eat = 0;
    g.position.copy(FOXHOME);
  }
  const d = (fox.flee ? FOXHOME : FOXAT).clone().sub(g.position).setY(0),
    len = d.length();
  if (len > 0.2) {
    g.position.addScaledVector(d, Math.min(1, ((fox.flee ? 9 : 3.2) * dt) / len));
    g.position.y = Math.abs(Math.sin(clock * 11)) * 0.15;
    g.rotation.y = Math.atan2(d.x, d.z);
  } else if (fox.flee) {
    foxReset(rnd(6, 10));
    return;
  } else {
    g.position.y = 0;
    g.rotation.y = -Math.PI / 2;
    fox.eat += dt;
    if (fox.eat >= 3) {
      const k = Math.min(40, Math.ceil(S.out * 0.25));
      S.out -= k;
      fly(COL.dish, V(3.2, 1.2, -1.6), g.position.clone().setY(1));
      if (k) toast(`雪狐叼走 ${k} 碗湯`);
      foxFlee();
      return;
    }
  }
  if (!fox.flee && near(hero.position, g.position, 1.5)) {
    S.money += 40;
    earn(40);
    burst(g.position.clone().setY(1), '#ffffff', 12);
    toast('趕跑雪狐 +$40');
    foxFlee();
  }
}
