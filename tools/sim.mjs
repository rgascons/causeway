// Balance check: bots play for a while and this prints how they did.
//   npm run sim                                  a few standard setups, 20 seconds each side by side
//   npm run sim -- 40 '{"mine":{"up":{"dmg":3}}}'   seconds, then named setups (options are listed in bot.mjs)
import { fork } from 'node:child_process';
import os from 'node:os';

const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, pct = v => Math.round(v * 100) + '%';

if (process.send) {
  const { play } = await import('./bot.mjs');
  process.on('message', ({ secs, opt }) => {
    const runs = [], end = Date.now() + secs * 1000;
    while (Date.now() < end) runs.push(play(opt));
    process.send(runs, () => process.exit());
  });
} else {
  const secs = +process.argv[2] || 20, few = { dmg: 3, hp: 3, cd: 2, area: 1, regen: 1 };
  const setups = process.argv[3] ? JSON.parse(process.argv[3]) : {
    'full run, a few upgrades': { skill: .5, dodge: .7, up: few }, 'boss, no upgrades': { boss: true }, 'boss, a few upgrades': { boss: true, up: few }
  };
  const names = Object.keys(setups), each = Math.max(1, Math.floor((os.cpus().length - 2) / names.length));
  const work = (name) => new Promise((done, fail) => {
    const w = fork(import.meta.filename);
    w.on('message', done).on('exit', c => c && fail(new Error(name + ' crashed')));
    w.send({ secs, opt: setups[name] });
  });
  const results = await Promise.all(names.map(async n => [n, (await Promise.all(Array.from({ length: each }, () => work(n)))).flat()]));
  for (const [name, runs] of results) {
    const met = runs.filter(r => r.boss), beat = met.filter(r => r.boss.won), dealt = {}, evo = {};
    for (const r of runs) {
      for (const m of r.maps) for (const k in m.dealt) dealt[k] = (dealt[k] || 0) + m.dealt[k];
      for (const e of r.evolved) (evo[e.k] = evo[e.k] || []).push(e);
    }
    const all = Object.values(dealt).reduce((a, b) => a + b, 0);
    console.log(`\n${name}: ${runs.length} runs, won ${pct(avg(runs.map(r => +r.win)))}, stuck ${runs.filter(r => !r.over).length}, level ${Math.round(avg(runs.map(r => r.lvl)))}, ${(avg(runs.map(r => r.t)) / 60).toFixed(1)} min, kept ${Math.round(avg(runs.map(r => r.kept || 0)))} gold, ${Math.round(all / runs.flatMap(r => r.maps).reduce((t, m) => t + m.secs, 0))} damage per second`);
    console.log(`  still alive after each map: ${[0, 1, 2, 4].map(s => pct(avg(runs.map(r => +(r.stage > s))))).join(' ')}`);
    if (met.length) console.log(`  boss: beaten ${beat.length} of ${met.length}, in ${Math.round(avg(beat.map(r => r.boss.secs)))} s on average`);
    console.log(`  damage: ${Object.entries(dealt).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => k + ' ' + pct(v / all)).join(', ')}`);
    for (const k in evo) console.log(`  evolved ${k}: ${evo[k].length} times, around level ${Math.round(avg(evo[k].map(e => e.lvl)))}`);
  }
}
