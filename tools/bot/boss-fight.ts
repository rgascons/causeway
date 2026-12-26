/**
 * How the bot fights the boss. Every tick it compares a few steps it could take, and goes where
 * the least is about to happen.
 */
import type { BossEnemy, BossFight, Circle, Point, Position } from '../../src/types/index.ts';
import { isBossProtected } from '../../src/enemies/boss.ts';
import { startDodge } from '../../src/game/dodge.ts';
import { bossFights, state } from '../../src/game/state.ts';
import type { BotOptions } from './options.ts';
import { angleBetween, distanceToHero, steer } from './steering.ts';

const DIRECTIONS = 16;
/** How far ahead it looks when it compares steps, in seconds of walking. */
const LOOKAHEAD_SECONDS = 0.32;
const WALK_SPEED = 190;
/** Seconds before an attack lands at which it dodges. */
const DODGE_LEAD_SECONDS = 0.16;
/** Going somewhere has to be this much better than standing still. */
const MIN_IMPROVEMENT = 0.15;
/** How far from a boss with a burning lamp it waits for powder carriers. */
const LURING_DISTANCE = 140;

/**
 * People miss some warnings and are late for others, so each attack is rolled for once: whether
 * the bot notices it, and whether it dodges in time.
 */
class Reactions {
  private readonly rolls = new WeakMap<object, number>();
  private readonly chance: number;

  constructor(chance: number) {
    this.chance = chance;
  }

  succeedsFor(attack: object) {
    const roll = this.rolls.get(attack) ?? Math.random();
    this.rolls.set(attack, roll);
    return roll < this.chance;
  }
}

/** Plays the boss fight. One fighter lasts for a whole run. */
export class BossFighter {
  private readonly noticing: Reactions;
  private readonly dodging: Reactions;
  private readonly preferredDistance: number;

  constructor({ noticeChance = 0.9, dodgeChance = 0.8, staysClose = false }: BotOptions) {
    this.noticing = new Reactions(noticeChance);
    this.dodging = new Reactions(dodgeChance);
    this.preferredDistance = staysClose ? 95 : 185;
  }

  /** Plays one tick against every boss who still stands. */
  act() {
    const fights = bossFights().filter(({ isWon }) => !isWon);
    const step = this.chooseStep(fights);
    const escape = fights.map((fight) => this.chooseEscape(fight, step)).find(Boolean);
    const length = escape ? Math.hypot(...escape) : 0;
    if (escape && length > 0.01 && state.hero.dodgesReady >= 1) {
      steer(escape[0] / length, escape[1] / length);
      startDodge();
    }
    steer(...step);
  }

  /** The best direction to walk in, or no direction to stand still. */
  private chooseStep(fights: BossFight[]): Point {
    const { hero, totals } = state;
    const reach = WALK_SPEED * totals.speed * LOOKAHEAD_SECONDS;
    let bestStep: Point = [0, 0];
    let bestDanger = this.dangerAt(hero.x, hero.y, fights) + MIN_IMPROVEMENT;
    for (let index = 0; index < DIRECTIONS; index++) {
      const angle = (index * 2 * Math.PI) / DIRECTIONS;
      const step: Point = [Math.cos(angle), Math.sin(angle)];
      const danger = this.dangerAt(hero.x + step[0] * reach, hero.y + step[1] * reach, fights);
      if (danger < bestDanger) {
        bestDanger = danger;
        bestStep = step;
      }
    }
    return bestStep;
  }

  // ---------- judging a place ----------

  private dangerAt(x: number, y: number, fights: BossFight[]) {
    // it stays near one of them, and only keeps away from the other
    const target = fights.find((fight) => !isBossProtected(fight)) ?? fights[0];
    let danger = dangerOfGround(x, y) + dangerOfHorde(x, y) + distanceToHeart(x, y) / 200;
    for (const fight of fights) {
      danger += this.dangerOfMarks(x, y, fight) + this.dangerOfShockwaves(x, y, fight);
      if (fight.boss) {
        danger += this.dangerOfBoss(x, y, fight.boss, fight, fight === target);
      }
    }
    return danger;
  }

  private dangerOfMarks(x: number, y: number, fight: BossFight) {
    const marks: Circle[] = [
      ...state.telegraphs,
      ...fight.hazards.filter(({ secondsLeft }) => secondsLeft < 0.95),
    ];
    return marks
      .filter((mark) => this.noticing.succeedsFor(mark))
      .reduce((total, mark) => total + dangerOfCircle(x, y, mark, mark.radius), 0);
  }

  private dangerOfShockwaves(x: number, y: number, fight: BossFight) {
    let danger = 0;
    for (const wave of fight.shockwaves) {
      const distance = Math.hypot(x - wave.x, y - wave.y) - wave.radius;
      const secondsAway = distance / wave.speed + Math.max(0, wave.delaySeconds);
      if (secondsAway > -0.05 && secondsAway < 1.2 && this.noticing.succeedsFor(wave)) {
        const angle = Math.atan2(y - wave.y, x - wave.x);
        const outsideGap = angleBetween(angle, wave.gapAngle) - wave.gapHalfWidth * 0.8;
        danger += Math.max(0, outsideGap) * 1.6;
      }
    }
    return danger;
  }

  private dangerOfBoss(x: number, y: number, boss: BossEnemy, fight: BossFight, isTarget: boolean) {
    const distance = Math.hypot(boss.x - x, boss.y - y);
    const isHelpless = fight.state === 'stuck' || fight.state === 'crash';
    // powder only puts out his lamp if it goes off in its light
    const wantedDistance = isBossProtected(fight) ? LURING_DISTANCE : this.preferredDistance;
    let danger = isTarget ? Math.abs(distance - wantedDistance) / 170 : 0;
    if (boss.leap && this.noticing.succeedsFor(boss.leap)) {
      danger += dangerOfCircle(x, y, boss.leap, boss.leap.type.landingRadius);
    }
    if (distance < boss.radius + 35 && !isHelpless) {
      danger += 3;
    }
    if (fight.chargeAngle !== null && fight.state !== 'crash') {
      danger += dangerOfCharge(x, y, boss, fight.chargeAngle);
    }
    return danger;
  }

  // ---------- dodging ----------

  /** The direction to dodge in if an attack is about to land. */
  private chooseEscape(fight: BossFight, step: Point): Point | null {
    const { hero } = state;
    const { boss, chargeAngle } = fight;
    const wave = fight.shockwaves.find((candidate) => {
      const distance = distanceToHero(candidate) - candidate.radius;
      const angle = Math.atan2(hero.y - candidate.y, hero.x - candidate.x);
      const isInGap = angleBetween(angle, candidate.gapAngle) <= candidate.gapHalfWidth;
      const isClose = candidate.delaySeconds <= 0 && distance > 0 && distance < 48;
      return isClose && !isInGap && this.dodging.succeedsFor(candidate);
    });
    if (wave) {
      return [wave.x - hero.x, wave.y - hero.y]; // through it
    }
    if (this.isAboutToBeHit(fight)) {
      return step;
    }
    if (boss && chargeAngle !== null && fight.state === 'charge') {
      if (distanceToHero(boss) < 150 && this.dodging.succeedsFor(boss)) {
        return [-Math.sin(chargeAngle), Math.cos(chargeAngle)]; // to the side
      }
    }
    return null;
  }

  private isAboutToBeHit({ boss, hazards }: BossFight) {
    const isHitBy = (attack: Position, radius: number, secondsLeft: number) =>
      secondsLeft < DODGE_LEAD_SECONDS &&
      distanceToHero(attack) < radius + 8 &&
      this.dodging.succeedsFor(attack);
    const leap = boss?.leap;
    if (leap) {
      const secondsInAir = leap.phase === 'windUp' ? leap.type.airSeconds : 0;
      if (isHitBy(leap, leap.type.landingRadius, leap.secondsLeft + secondsInAir)) {
        return true;
      }
    }
    return [...state.telegraphs, ...hazards].some((mark) =>
      isHitBy(mark, mark.radius, mark.secondsLeft),
    );
  }
}

/** Being inside a marked circle is bad, and worse in its middle. */
function dangerOfCircle(x: number, y: number, center: Position, radius: number) {
  const depth = radius + 16 - Math.hypot(center.x - x, center.y - y);
  return depth > 0 ? 5 + depth / 40 : 0;
}

function dangerOfCharge(x: number, y: number, boss: BossEnemy, angle: number) {
  const dx = x - boss.x;
  const dy = y - boss.y;
  const ahead = dx * Math.cos(angle) + dy * Math.sin(angle);
  const aside = Math.abs(dy * Math.cos(angle) - dx * Math.sin(angle));
  return ahead > -40 && aside < boss.radius + 34 ? 5 - aside / 40 : 0;
}

/** The edge of the arena, its columns, and burning ground. */
function dangerOfGround(x: number, y: number) {
  const arena = state.map.arena!;
  const isNear = (place: Circle, margin: number) =>
    Math.hypot(place.x - x, place.y - y) < place.radius + margin;
  let danger = isNear(arena, -35) ? 0 : 3;
  danger += 2 * state.map.obstacles.filter((obstacle) => isNear(obstacle, 20)).length;
  danger += 2 * state.firePatches.filter((fire) => !fire.isFriendly && isNear(fire, 15)).length;
  return danger;
}

/** The drowned he calls, and orbs. */
function dangerOfHorde(x: number, y: number) {
  let danger = 0;
  for (const enemy of state.enemies) {
    if (enemy.isBoss || enemy.isDead) {
      continue;
    }
    const distance = Math.hypot(enemy.x - x, enemy.y - y);
    danger += Math.max(0, 1 - distance / 85) * 1.3;
    if (enemy.leap) {
      danger += dangerOfCircle(x, y, enemy.leap, enemy.leap.type.landingRadius);
    }
  }
  for (const orb of state.orbs) {
    const soonX = orb.x + orb.velocityX * 0.3;
    const soonY = orb.y + orb.velocityY * 0.3;
    if (Math.hypot(soonX - x, soonY - y) < 34) {
      danger += 3;
    }
  }
  return danger;
}

/** When it is hurt, the bot goes for hearts. Zero if there are none, or no need. */
function distanceToHeart(x: number, y: number) {
  const { hero, totals, drops } = state;
  const heart = drops.find(({ kind }) => kind === 'heal');
  if (!heart || hero.health >= totals.maxHealth * 0.7) {
    return 0;
  }
  return Math.hypot(heart.x - x, heart.y - y);
}
