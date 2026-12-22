// A bot that plays the game, for checking balance. It reacts faster than people do, but reads orbs badly.
// Options: boss (only the boss), practice (from the camp), up (permanent upgrades), pow (starting powers),
// evo:false (never evolve), skill (share of damage forgiven), dodge (chance to dodge in time),
// see (chance to notice a warning at the boss), melee (stand close), rest (always heal when offered), pref (powers to favour)
import './fake-browser.mjs';
await import('../js/main.js');

const P = globalThis.proto, h = Math.hypot;
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const steerTo = (x, y) => {
  P.inp.x = (x - y) * .7071;
  P.inp.y = (x + y) * .35355;
};

function answer(S, opt) {
  const m = S.modal;
  if (S.shop) {
    const k = ['1', '2', '3', '4', '5', '6', '7'].sort(() => Math.random() - .5).find(k => m[k]);
    return P.act(k || 'x');
  }
  if (S.routes && m[3] && !S.choices) {
    P.act(String(1 + Math.random() * 3 | 0));
    S.routes = null;
    return;
  }
  if (m.e) return P.act(Math.random() < .5 ? 'e' : 'q');
  if (m.g) return P.act('g');
  if (m[4] && opt.rest) return P.act('4');
  const c = S.choices, evo = c.findIndex(k => k.startsWith('evo:'));
  if (evo >= 0 && opt.evo !== false) return P.act(String(evo + 1));
  const open = c.map((k, i) => i).filter(i => !c[i].startsWith('evo:'));
  let i = -1;
  for (const w of [].concat(opt.pref || [])) {
    if (i < 0) i = c.indexOf(w);
  }
  if (i < 0) {
    i = open[Math.random() * open.length | 0] ?? 0;
    if (Math.random() < .5) {
      open.forEach(j => { if ((S.pow[c[j]] || 0) > (S.pow[c[i]] || 0)) i = j; });
    }
  }
  P.act(String(i + 1));
}

function walkCamp(S) {
  const p = S.p, M = S.map;
  const stop = M.stations.find(t => t.k == 'pool' ? !t.used && p.hp < S.m.maxhp - 1 : !t.done);
  if (stop && h(stop.x - p.x, stop.y - p.y) < stop.r * .8) stop.done = 1;
  const [x, y] = stop ? [stop.x, stop.y] : M.exit;
  steerTo(x - p.x, y - p.y);
}

function crossMap(S, opt) {
  const p = S.p, M = S.map, gate = M.gates.find(g => !g.open), at = S.prog * M.len, next = M.cum.findIndex(c => c > at + 60);
  let tx, ty, ideal = 0;
  if (gate && at > gate.at - 420) {
    let e = null, near = 1e9;
    for (const q of S.E) {
      const d = h(q.x - p.x, q.y - p.y);
      if (q.pack === gate.pack && d < near) {
        near = d;
        e = q;
      }
    }
    [tx, ty] = e ? [e.x, e.y] : [gate.x, gate.y];
    ideal = e ? (opt.melee ? 100 : 190) : 0;
  } else {
    [tx, ty] = next > 0 && (!gate || M.cum[next] < gate.at) ? M.P[next] : gate ? [gate.gx, gate.gy] : M.exit;
  }
  let near = 320;
  for (const d of S.drops) {
    const q = h(d.x - p.x, d.y - p.y);
    if (d.t < 20 && q < near) {
      near = q;
      [tx, ty] = [d.x, d.y];
      ideal = 0;
    }
  }
  const d = h(tx - p.x, ty - p.y) || 1, s = d < ideal ? -1 : 1, reach = opt.melee ? 88 : 130;
  let ax = 0, ay = 0, danger = false;
  const push = (x, y, r, w) => {
    const q = h(x - p.x, y - p.y) || 1;
    if (q < r) {
      ax -= (x - p.x) / q * w(q);
      ay -= (y - p.y) / q * w(q);
    }
  };
  for (const e of S.E) if (!e.sleep) push(e.x, e.y, reach, q => (1 - q / reach) * (e.elite ? 2.2 : 1));
  for (const q of S.patch) if (!q.mine) push(q.x, q.y, q.r + 35, () => 2);
  for (const q of S.tele) {
    push(q.x, q.y, q.r + 30, () => 4);
    if (q.t < .17 && h(q.x - p.x, q.y - p.y) < q.r) danger = true;
  }
  for (const { act: A } of S.E) {
    if (!A) continue;
    push(A.x, A.y, A.A.r + 22, () => 4);
    if ((A.ph == 'wind' ? A.A.air : 0) + A.t < .17 && h(A.x - p.x, A.y - p.y) < A.A.r + 6) danger = true;
  }
  for (const o of S.orbs) {
    const far = h(o.x - p.x, o.y - p.y), v = h(o.vx, o.vy) || 1, toward = ((p.x - o.x) * o.vx + (p.y - o.y) * o.vy) / (far * v || 1);
    if (toward > .8 && far < 150) {
      const side = (p.x - o.x) * -o.vy + (p.y - o.y) * o.vx > 0 ? 1 : -1;
      ax += -o.vy / v * side * 2.5;
      ay += o.vx / v * side * 2.5;
    }
    if (toward > .5 && far < 38) danger = true;
  }
  steerTo((tx - p.x) / d * s + ax * 1.5 + .5 * Math.sin(S.t * .7), (ty - p.y) / d * s + ay * 1.5 + .5 * Math.cos(S.t * .9));
  if (danger && Math.random() < (opt.dodge || 0)) P.dash();
}

function fightBoss(S, opt) {
  const p = S.p, M = S.map, B = S.boss, A = M.arena, e = B.e, v = 190 * S.m.spd, ideal = opt.melee ? 95 : 185;
  const react = o => (o._r ??= Math.random()) < (opt.dodge ?? .8), see = o => (o._s ??= Math.random()) < (opt.see ?? .9);
  const heart = p.hp < S.m.maxhp * .7 && S.drops.find(d => d.k == 'heal');
  const cost = (x, y) => {
    let c = h(x - A.x, y - A.y) > A.r - 35 ? 3 : 0;
    const inside = (X, Y, R) => {
      const d = h(X - x, Y - y);
      if (d < R + 16) c += 5 + (R + 16 - d) / 40;
    };
    for (const o of M.obs) if (h(o.x - x, o.y - y) < o.r + 20) c += 2;
    if (e) {
      const d = h(e.x - x, e.y - y);
      if (e.act && see(e.act)) inside(e.act.x, e.act.y, e.act.A.r);
      c += Math.abs(d - ideal) / 170;
      if (d < e.r + 35 && B.st != 'stuck' && B.st != 'crash') c += 3;
      if (B.line && B.st != 'crash') {
        const cos = Math.cos(B.line.a), sin = Math.sin(B.line.a), ahead = (x - e.x) * cos + (y - e.y) * sin, off = Math.abs(-(x - e.x) * sin + (y - e.y) * cos);
        if (ahead > -40 && off < e.r + 34) c += 5 - off / 40;
      }
    }
    for (const q of S.tele) if (see(q)) inside(q.x, q.y, q.r);
    for (const q of B.haz) if (q.t < .95 && see(q)) inside(q.x, q.y, q.r);
    for (const o of S.E) {
      if (o.boss || o.dead) continue;
      const d = h(o.x - x, o.y - y);
      if (d < 85) c += (1 - d / 85) * 1.3;
      if (o.act) inside(o.act.x, o.act.y, o.act.A.r);
    }
    for (const o of S.orbs) if (h(o.x + o.vx * .3 - x, o.y + o.vy * .3 - y) < 34) c += 3;
    for (const w of B.waves) {
      const eta = (h(x - w.x, y - w.y) - w.r) / w.v + Math.max(0, w.wait);
      if (eta > -.05 && eta < 1.2 && see(w)) c += Math.max(0, turn(Math.atan2(y - w.y, x - w.x), w.gap) - w.gw * .8) * 1.6;
    }
    for (const q of S.patch) if (!q.mine && h(q.x - x, q.y - y) < q.r + 15) c += 2;
    return heart ? c + h(heart.x - x, heart.y - y) / 200 : c;
  };
  let bx = 0, by = 0, best = cost(p.x, p.y) + .15;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, c = cost(p.x + Math.cos(a) * v * .32, p.y + Math.sin(a) * v * .32);
    if (c < best) {
      best = c;
      bx = Math.cos(a);
      by = Math.sin(a);
    }
  }
  let go = null;
  const about = (q, R, t) => t < .16 && h(q.x - p.x, q.y - p.y) < R + 8 && react(q);
  for (const w of B.waves) {
    const d = h(p.x - w.x, p.y - w.y) - w.r;
    if (w.wait <= 0 && d > 0 && d < 48 && turn(Math.atan2(p.y - w.y, p.x - w.x), w.gap) > w.gw && react(w)) go = [w.x - p.x, w.y - p.y];
  }
  if (e?.act?.ph == 'air' && about(e.act, e.act.A.r, e.act.t)) go ??= [bx, by];
  for (const q of [...S.tele, ...B.haz]) if (about(q, q.r, q.t)) go ??= [bx, by];
  if (e && B.st == 'charge' && h(e.x - p.x, e.y - p.y) < 150 && react(B.line)) go ??= [-Math.sin(B.line.a), Math.cos(B.line.a)];
  const len = go && h(...go);
  if (len > .01 && p.dn >= 1) {
    steerTo(go[0] / len, go[1] / len);
    P.dash();
  }
  steerTo(bx, by);
}

export function play(opt = {}) {
  P.setBank({ gold: 0, up: { ...opt.up } });
  P.newRun();
  if (opt.boss) P.practice(P.sampleBuild(true), true);
  else if (opt.practice) P.practice(P.sampleBuild());
  const S = P.S, dt = 1 / 60;
  if (opt.pow) S.pow = { ...opt.pow };
  if (opt.evo === false) S.evo = {};
  else if (opt.pow) P.evoReady().forEach(k => S.evo[k] = true);
  while (!S.over && S.t < 2700) {
    if (S.modal) {
      answer(S, opt);
      continue;
    }
    if (S.map.camp) walkCamp(S);
    else if (S.boss && !S.boss.dead) fightBoss(S, opt);
    else crossMap(S, opt);
    const before = S.p.hp;
    P.step(dt);
    if (opt.skill && S.p.hp < before && !S.over) S.p.hp += (before - S.p.hp) * opt.skill;
    P.visuals(dt);
    P.cam.x = S.p.x;
    P.cam.y = S.p.y;
  }
  const B = S.boss;
  return {
    win: S.rec.result == 'won', over: S.over, stage: S.stage, lvl: S.lvl, t: S.t, kept: S.rec.kept, killer: S.rec.killer, maps: S.rec.maps, pow: S.pow,
    evolved: S.rec.ev.filter(e => e.k == 'evolve').map(e => ({ k: e.pick, lvl: e.lvl, m: e.m })),
    boss: B && { won: !!B.dead, phase: B.ph + 1, secs: (B.end || S.t) - B.t0, left: B.e ? B.e.hp / B.e.max : 1 }
  };
}
