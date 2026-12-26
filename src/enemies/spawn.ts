/** Creating monsters and elite packs, and finding a place for them out of sight. */
import type {
  EliteEnemy,
  EliteKind,
  Enemy,
  EnemyBase,
  HordeEnemy,
  HordeKind,
  Pack,
  PackOptions,
  Point,
  YellowKind,
} from '../types/index.ts';
import { pickRandom, random, randomBetween, TAU } from '../core/utils.ts';
import { pickModifiers, pickYellowModifiers } from '../data/modifiers.ts';
import { MONSTERS, PACK_NAMES } from '../data/monsters.ts';
import { toScreen, viewHeight, viewWidth } from '../draw/view.ts';
import {
  currentMapIndex,
  currentMonsters,
  enemyDamageScale,
  enemyHealthScale,
  hasRouteEffect,
  state,
} from '../game/state.ts';
import { cellCenter } from '../world/grid.ts';
import { keepOnGround, progressAt } from '../world/paths.ts';
import { HORDE_MIXES } from './horde-mixes.ts';
import { createShield } from './shield.ts';
import { pairTwins } from './twins.ts';

const MAX_MODIFIERS = 4;
const BLUE_PACK_SIZE = 4;
/** Health of a blue elite, compared to an ordinary monster of its kind. */
const BLUE_HEALTH: Record<HordeKind, number> = {
  runner: 9,
  grunt: 7,
  brute: 5,
  acolyte: 5,
  digger: 5,
  shieldbearer: 3.5,
  lampkeeper: 5,
  powderCarrier: 7,
  // never blue
  hauler: 5,
  twin: 5,
};
/** Health of a yellow elite, compared to what the table of monsters says. */
const YELLOW_HEALTH: Record<YellowKind, number> = { brute: 6, hauler: 6, twin: 6.5 };
/** Map units per second. */
const YELLOW_SPEED: Record<YellowKind, number> = { brute: 92, hauler: 80, twin: 116 };
/** Size on screen. */
const YELLOW_SCALE: Record<YellowKind, number> = { brute: 1.5, hauler: 1.45, twin: 1.4 };
const YELLOW_XP: Record<YellowKind, number> = { brute: 28, hauler: 28, twin: 15 };
const SPAWN_ATTEMPTS = 60;
/** After this many attempts, any place out of sight will do. */
const PICKY_ATTEMPTS = 45;

/** Creates a monster whose health and damage fit the current point in the run. */
export function spawnEnemy<T extends Enemy = HordeEnemy>(
  kind: T['kind'],
  x: number,
  y: number,
  overrides: Partial<T> = {},
): T {
  const stats = MONSTERS[kind];
  const health = stats.health * enemyHealthScale();
  const base: EnemyBase = {
    x,
    y,
    health,
    maxHealth: health,
    speed: stats.speed * randomBetween(0.9, 1.1),
    damage: stats.damage * enemyDamageScale(),
    radius: stats.radius,
    xp: stats.xp,
    scale: 1,
    walkCycle: random() * TAU,
    knockbackX: 0,
    knockbackY: 0,

    contactCooldown: 0,
    slowSeconds: 0,
    burnSeconds: 0,
    flashSeconds: 0,
    stunSeconds: 0,
    castSeconds: 0,
    burnTickCooldown: 0,
    burnDamage: 0,

    nextScytheHitAt: 0,
    nextFireHitAt: 0,
    weakenedUntil: 0,
    frozenUntil: 0,
  };
  const enemy = { ...base, kind, ...overrides } as Enemy as T;
  if (kind === 'shieldbearer') {
    enemy.shield = createShield(x, y);
  }
  state.enemies.push(enemy);
  return enemy;
}

/** Creates an ordinary monster somewhere near a point, but always on the path. */
export function spawnNear(
  kind: HordeKind,
  x: number,
  y: number,
  spread: number,
  overrides: Partial<HordeEnemy> = {},
) {
  const enemy = spawnEnemy(
    kind,
    x + randomBetween(-spread, spread),
    y + randomBetween(-spread, spread),
    overrides,
  );
  keepOnGround(enemy, enemy.radius);
  return enemy;
}

/** Sets the maximum health, and heals to it. */
export function setMaxHealth(enemy: Enemy, health: number) {
  enemy.maxHealth = health;
  enemy.health = health;
}

function packSource(options: PackOptions): Pack['source'] {
  if (options.gate) {
    return 'gate';
  }
  return options.goldMultiplier ? 'shrine' : 'roam';
}

function packHealthScale(options: PackOptions) {
  if (options.healthLevel === undefined) {
    return enemyHealthScale();
  }
  return options.healthLevel * 1.35 * (hasRouteEffect('tough') ? 1.3 : 1);
}

/** What to tell the player about a pack, such as "A Hauler hunts you". */
export function describePack({ yellowKind = undefined, kind }: Pack, verb: string, rest: string) {
  const { name, isPlural } = PACK_NAMES[yellowKind ?? (kind as 'blue')];
  return `${name} ${verb}${isPlural ? '' : 's'} ${rest}`;
}

/** Creates a pack of blue elites, or a yellow elite with a few grunts. */
export function spawnPack(kind: EliteKind, x: number, y: number, options: PackOptions = {}): Pack {
  const extraModifiers = hasRouteEffect('zeal') ? 1 : 0;
  const modifierCount = Math.min(MAX_MODIFIERS, (options.modifierCount ?? 1) + extraModifiers);
  const { yellowElites } = HORDE_MIXES[currentMonsters()];
  const yellowKind =
    kind === 'yellow' ? (options.yellowKind ?? pickRandom(yellowElites)) : undefined;
  const pack: Pack = {
    kind,
    yellowKind,
    modifiers:
      kind === 'yellow'
        ? pickYellowModifiers(modifierCount, yellowKind)
        : pickModifiers(modifierCount),
    aliveCount: 0,
    gate: options.gate,
    goldMultiplier: options.goldMultiplier,
    source: packSource(options),
    dropsRareItems: kind === 'yellow' || Boolean(options.dropsRareItems),
    alwaysDropsItem: options.alwaysDropsItem,
  };
  if (!yellowKind) {
    spawnBlueElites(pack, x, y, options);
  } else if (yellowKind === 'twin') {
    pairTwins(
      spawnYellowElite(pack, yellowKind, x - 35, y, options),
      spawnYellowElite(pack, yellowKind, x + 35, y, options),
    );
    spawnCompanions(x, y, options);
  } else {
    const elite = spawnYellowElite(pack, yellowKind, x, y, options);
    elite.reinforcementCalls = 2;
    spawnCompanions(x, y, options);
  }
  return pack;
}

function spawnBlueElites(pack: Pack, x: number, y: number, options: PackOptions) {
  const isPastTheStart = state.zone + currentMapIndex() > 0 || (options.gate?.index ?? 0) > 1;
  const { blueElites } = HORDE_MIXES[currentMonsters()];
  const monster = pickRandom(blueElites(isPastTheStart));
  const lateBonus = 1 + Math.min(1, currentMapIndex()) * 0.35;
  for (let index = 0; index < BLUE_PACK_SIZE; index++) {
    const elite = spawnElite(pack, monster, x, y, 60, 1.45, options);
    setMaxHealth(
      elite,
      MONSTERS[monster].health * packHealthScale(options) * (BLUE_HEALTH[monster] * lateBonus),
    );
    elite.xp = 6;
  }
}

function spawnYellowElite(
  pack: Pack,
  kind: YellowKind,
  x: number,
  y: number,
  options: PackOptions,
) {
  const elite = spawnElite(pack, kind, x, y, 5, YELLOW_SCALE[kind], options);
  setMaxHealth(elite, MONSTERS[kind].health * packHealthScale(options) * YELLOW_HEALTH[kind]);
  elite.xp = YELLOW_XP[kind];
  elite.speed = YELLOW_SPEED[kind] * randomBetween(0.95, 1.05);
  return elite;
}

/** A few grunts come along with every yellow elite. */
function spawnCompanions(x: number, y: number, options: PackOptions) {
  for (let index = 0; index < 5; index++) {
    spawnEnemy('grunt', x + randomBetween(-90, 90), y + randomBetween(-90, 90), {
      isAsleep: options.isAsleep,
    });
  }
}

function spawnElite(
  pack: Pack,
  kind: HordeKind,
  x: number,
  y: number,
  spread: number,
  scale: number,
  options: PackOptions,
) {
  const elite = spawnEnemy<EliteEnemy>(
    kind,
    x + randomBetween(-spread, spread),
    y + randomBetween(-spread, spread),
    {
      elite: pack.kind,
      pack,
      modifiers: pack.modifiers,
      scale,
      isAsleep: options.isAsleep,
      freezeCooldown: randomBetween(2, 4),
      blinkCooldown: randomBetween(1.5, 4),
      fireTrailCooldown: 0,
    },
  );
  elite.radius = MONSTERS[kind].radius * scale * 0.9;
  elite.damage *= 1.25;
  pack.aliveCount++;
  return elite;
}

function isOutOfSight(x: number, y: number) {
  const [screenX, screenY] = toScreen(x, y);
  return screenX < -50 || screenX > viewWidth + 50 || screenY < -40 || screenY > viewHeight + 90;
}

/**
 * Finds a place that is out of sight but at most `maxSteps` grid cells of walking away.
 * With direction 1 it is preferably ahead of the player, and with -1 behind them.
 */
export function findSpawnPoint(maxSteps = 30, preferredDirection = 1): Point | null {
  const { map } = state;
  for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt++) {
    const cell = map.reachableCells[Math.floor(random() * map.reachableCount)];
    if (map.stepsToHero[cell] > maxSteps) {
      continue;
    }
    const [x, y] = cellCenter(map, cell);
    if (!isOutOfSight(x, y)) {
      continue;
    }
    const isPreferred = (progressAt(x, y) - state.progress) * preferredDirection > 0;
    if (isPreferred || attempt > PICKY_ATTEMPTS) {
      return [x, y];
    }
  }
  return null;
}
