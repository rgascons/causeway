// One tick of the game, 60 times a second. The order matters.
import { castAll, moveShots } from './casting.js';
import { flyOrbs } from './enemies/attacks.js';
import { bossStep } from './enemies/boss.js';
import { moveEnemies, spawnHorde } from './enemies/horde.js';
import { director } from './enemies/spawn.js';
import { moveHero } from './hero.js';
import { sample } from './log.js';
import { moveDrops } from './loot.js';
import { S } from './state.js';
import { campStep } from './ui/camp.js';
import { openItem, openLevel } from './ui/levelup.js';
import { checkGoals } from './world/goals.js';
import { burnGround, moveTelegraphs } from './world/hazards.js';

// actions set to happen a moment from now, such as a bell landing
function runLater(dt) {
  for (const q of S.later) {
    q.t -= dt;
  }
  const due = S.later.filter(q => q.t <= 0);
  S.later = S.later.filter(q => q.t > 0);
  due.forEach(q => q.f());
}

export function step(dt) {
  if (S.over || S.modal) return;
  if (S.first > 0) {
    S.first--;
    openLevel(true);
    return;
  }
  if (S.lvlq > 0) {
    openLevel();
    return;
  }
  if (S.itemq.length) {
    openItem();
    return;
  }
  S.t += dt;
  sample(dt);
  moveHero(dt);
  if (S.map.camp) {
    campStep(dt);
    return;
  }
  spawnHorde(dt);
  S.leapT -= dt;
  if (!S.boss) {
    director(dt);
  }
  castAll(dt);
  bossStep(dt);
  if (S.over) return;
  runLater(dt);
  moveEnemies(dt);
  if (S.over) return;
  moveTelegraphs(dt);
  if (S.over) return;
  moveShots(dt);
  flyOrbs(dt);
  if (S.over) return;
  burnGround(dt);
  if (S.over) return;
  moveDrops(dt);
  checkGoals(dt);
}
