/** How the bot crosses a map: on to the next gate, past whatever is in the way. */
import type { Leap, Position } from '../../src/types/index.ts';
import { cordEnd } from '../../src/enemies/cord.ts';
import { startDodge } from '../../src/game/dodge.ts';
import { state } from '../../src/game/state.ts';
import { closestPointInCapsule, closestPointOnLine } from '../../src/world/geometry.ts';
import { streamState } from '../../src/world/streams.ts';
import type { BotOptions } from './options.ts';
import { distanceToHero, steer } from './steering.ts';

/** Seconds before an attack lands at which the bot dodges it. */
const DODGE_LEAD_SECONDS = 0.17;
/** Drops within this distance are worth a detour. */
const DROP_DISTANCE = 320;

export interface Goal extends Position {
  /** How far away from it the bot wants to stay. */
  keepDistance?: number;
}

/** Stations of the camp that the bot has already been to. */
const visitedStations = new WeakSet<object>();

/** Goes to the pool if that would help, then to the store, and then to the exit. */
export function walkThroughCamp() {
  const { map, hero, totals } = state;
  const station = map.stations!.find((candidate) => {
    if (candidate.kind === 'pool') {
      return !candidate.isUsed && hero.health < totals.maxHealth - 1;
    }
    return !visitedStations.has(candidate);
  });
  if (station && distanceToHero(station) < station.radius * 0.8) {
    visitedStations.add(station);
  }
  const [exitX, exitY] = map.exit;
  const goal = station ?? { x: exitX, y: exitY };
  steer(goal.x - hero.x, goal.y - hero.y);
}

function nearest<T extends Position>(candidates: T[], maxDistance = Infinity): T | undefined {
  let best: T | undefined;
  let bestDistance = maxDistance;
  for (const candidate of candidates) {
    const distance = distanceToHero(candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** The closest drop that is worth a detour. */
export function nearestDrop() {
  return nearest(
    state.drops.filter(({ age }) => age < 20),
    DROP_DISTANCE,
  );
}

function chooseGoal({ staysClose }: BotOptions): Goal {
  const drop = nearestDrop();
  if (drop) {
    return drop;
  }
  const { map } = state;
  const heroDistance = state.progress * map.length;
  const gate = map.gates.find(({ isOpen }) => !isOpen);
  if (gate && heroDistance > gate.distanceAlongPath - 420) {
    const guard = nearest(state.enemies.filter(({ pack }) => pack && pack === gate.guards));
    return guard ? { x: guard.x, y: guard.y, keepDistance: staysClose ? 100 : 190 } : gate;
  }
  const nextCorner = map.cornerDistances.findIndex((distance) => distance > heroDistance + 60);
  const comesBeforeGate = !gate || map.cornerDistances[nextCorner] < gate.distanceAlongPath;
  if (nextCorner > 0 && comesBeforeGate) {
    const [x, y] = map.corners[nextCorner];
    return { x, y };
  }
  return gate ? { x: gate.guardX, y: gate.guardY } : { x: map.exit[0], y: map.exit[1] };
}

function secondsToLanding({ phase, type, secondsLeft }: Leap) {
  return secondsLeft + (phase === 'windUp' ? type.airSeconds : 0);
}

/** Adds up everything that pushes the bot away, and notes whether it has to dodge right now. */
class Threats {
  x = 0;
  y = 0;
  mustDodge = false;

  /** Pushes away from something within `reach`, harder with a larger `weight`. */
  avoid(threat: Position, reach: number, weight: number) {
    const distance = distanceToHero(threat) || 1;
    if (distance < reach) {
      this.x -= ((threat.x - state.hero.x) / distance) * weight;
      this.y -= ((threat.y - state.hero.y) / distance) * weight;
    }
  }

  avoidEnemies(reach: number) {
    for (const enemy of state.enemies) {
      if (!enemy.isAsleep) {
        const closeness = 1 - distanceToHero(enemy) / reach;
        this.avoid(enemy, reach, closeness * (enemy.elite ? 2.2 : 1));
      }
      if (enemy.leap) {
        const { landingRadius } = enemy.leap.type;
        this.avoid(enemy.leap, landingRadius + 22, 4);
        this.checkImpact(enemy.leap, landingRadius + 6, secondsToLanding(enemy.leap));
      }
    }
  }

  avoidMarkedGround() {
    for (const patch of state.firePatches) {
      if (!patch.isFriendly) {
        this.avoid(patch, patch.radius + 35, 2);
      }
    }
    for (const stream of state.map.streams) {
      if (streamState(stream).phase !== 'dry') {
        const { x, y } = closestPointInCapsule(stream, state.hero.x, state.hero.y);
        this.avoid({ x, y }, stream.radius + 45, 3);
      }
    }
    for (const shell of state.ride?.rival?.shells ?? []) {
      this.avoid(shell, shell.radius + 25, 3);
      this.checkImpact(shell, shell.radius, shell.secondsLeft);
    }
    for (const jumper of state.ride?.jumpers ?? []) {
      this.avoid(jumper, jumper.radius + 30, 4);
      this.checkImpact(jumper, jumper.radius, jumper.secondsLeft);
    }
    for (const telegraph of state.telegraphs) {
      this.avoid(telegraph, telegraph.radius + 30, 4);
      this.checkImpact(telegraph, telegraph.radius, telegraph.secondsLeft);
    }
  }

  /** Steps out of the lane of a hook, and dodges it in flight or once it has caught them. */
  avoidHooks() {
    const { hero } = state;
    for (const { hook, x, y } of state.enemies) {
      if (!hook) {
        continue;
      }
      const { phase, directionX, directionY, secondsLeft } = hook;
      if (phase === 'aim' || phase === 'fly') {
        const along = (hero.x - x) * directionX + (hero.y - y) * directionY;
        const across = (hero.x - x) * -directionY + (hero.y - y) * directionX;
        if (along > 0 && Math.abs(across) < 60) {
          const side = across > 0 ? 3 : -3;
          this.x += -directionY * side;
          this.y += directionX * side;
        }
      }
      const isClose = phase === 'fly' && distanceToHero(hook) < 130;
      const isAboutToSwing = phase === 'swing' && secondsLeft < DODGE_LEAD_SECONDS;
      if (isClose || isAboutToSwing || phase === 'reel') {
        this.mustDodge = true;
      }
      if (phase === 'swing') {
        this.avoid({ x, y }, 130, 5);
      }
    }
  }

  /** Steps off the line between the Twins, and dodges their cord when it sweeps past. */
  avoidCords() {
    const { hero } = state;
    for (const enemy of state.enemies) {
      const cord = enemy.elite && enemy.cord;
      if (!cord || cord.owner !== enemy || cord.phase === 'slack') {
        continue;
      }
      const { twin } = enemy;
      if (!twin || twin.isDead) {
        this.avoid(enemy, 160, 4);
        this.mustDodge ||= cord.phase === 'windUp' && cord.secondsLeft < DODGE_LEAD_SECONDS;
        continue;
      }
      const [startX, startY] = cord.phase === 'pull' ? cordEnd(cord, 1) : [enemy.x, enemy.y];
      const [endX, endY] = cord.phase === 'pull' ? cordEnd(cord, -1) : [twin.x, twin.y];
      const { x, y } = closestPointOnLine(startX, startY, endX, endY, hero.x, hero.y);
      this.avoid({ x, y }, 60, 4);
      this.mustDodge ||= cord.phase === 'spin' && distanceToHero({ x, y }) < 45;
    }
  }

  /** Steps sideways out of the way of orbs that are coming closer. */
  avoidOrbs() {
    const { hero } = state;
    for (const orb of state.orbs) {
      const distance = distanceToHero(orb);
      const speed = Math.hypot(orb.velocityX, orb.velocityY) || 1;
      const toHeroX = hero.x - orb.x;
      const toHeroY = hero.y - orb.y;
      const approach = toHeroX * orb.velocityX + toHeroY * orb.velocityY;
      const aim = approach / (distance * speed || 1); // 1 when it flies straight at the player
      if (aim > 0.8 && distance < 150) {
        const isOnLeft = toHeroY * orb.velocityX - toHeroX * orb.velocityY > 0;
        const side = isOnLeft ? 2.5 : -2.5;
        this.x += (-orb.velocityY / speed) * side;
        this.y += (orb.velocityX / speed) * side;
      }
      if (aim > 0.5 && distance < 38) {
        this.mustDodge = true;
      }
    }
  }

  private checkImpact(place: Position, radius: number, seconds: number) {
    if (seconds < DODGE_LEAD_SECONDS && distanceToHero(place) < radius) {
      this.mustDodge = true;
    }
  }
}

/** Moves toward the next goal on a map. */
export function crossMap(options: BotOptions) {
  moveTowards(chooseGoal(options), options);
}

/** Moves toward a goal and away from danger, and dodges if it has to. */
export function moveTowards(goal: Goal, options: BotOptions, eagerness = 1) {
  const { hero, time } = state;
  const distance = distanceToHero(goal) || 1;
  const direction = distance < (goal.keepDistance ?? 0) ? -1 : eagerness;

  const threats = new Threats();
  threats.avoidEnemies(options.staysClose ? 88 : 130);
  threats.avoidMarkedGround();
  threats.avoidOrbs();
  threats.avoidHooks();
  threats.avoidCords();

  // a slow wobble keeps it from getting stuck between two pushes
  const wobbleX = 0.5 * Math.sin(time * 0.7);
  const wobbleY = 0.5 * Math.cos(time * 0.9);
  steer(
    ((goal.x - hero.x) / distance) * direction + threats.x * 1.5 + wobbleX,
    ((goal.y - hero.y) / distance) * direction + threats.y * 1.5 + wobbleY,
  );
  if (threats.mustDodge && Math.random() < (options.dodgeChance ?? 0)) {
    startDodge();
  }
}
