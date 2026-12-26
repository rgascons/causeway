/**
 * How the monsters of a wave get onto the train: up at its edges, down from the ceiling of a
 * tunnel, or across from the second train.
 */
import type {
  HordeKind,
  PackOptions,
  Point,
  Ride,
  RivalCrew,
  Wave,
  WavePack,
} from '../types/index.ts';
import { sounds } from '../core/sound.ts';
import { clamp, hypot, random, randomBetween } from '../core/utils.ts';
import { HORDE_MIXES } from '../enemies/horde-mixes.ts';
import { describePack, spawnNear, spawnPack } from '../enemies/spawn.ts';
import { showMessage } from '../ui/hud.ts';
import { BETWEEN_TRAINS, startRival } from '../world/rival-train.ts';
import { TRAIN_HALF_LENGTH, TRAIN_HALF_WIDTH } from '../world/train.ts';
import { isInTunnel } from '../world/tunnel.ts';
import { emitParticles, emitRing } from './effects.ts';
import { currentMonsters, state } from './state.ts';

const BOARDING_INTERVAL = 0.8;
const GROUP_SIZE: [min: number, max: number] = [3, 7];
/** Monsters are announced by dust where they will appear for this long. */
const CLIMB_SECONDS = 0.6;
/** Nobody appears closer to the player than this, at an edge or below the ceiling. */
const MIN_CLIMB_DISTANCE = 190;
const MIN_DROP_DISTANCE = 130;
const DUST_COLOR = '#b9a184';
/** The most of these in one group, because they are the hardest to deal with. */
const MAX_IN_GROUP: Partial<Record<HordeKind, number>> = {
  brute: 1,
  acolyte: 1,
  shieldbearer: 2,
  lampkeeper: 1,
  powderCarrier: 2,
};
/** What the second train brings at once. */
const RIVAL_PACKS = 2;
const RIVAL_GROUPS = 6;
/** The share of its monsters that stay aboard to guard its cannon. */
const GUARD_SHARE = 0.6;

/** Sends the next group once there is room for it, and packs when they are due. */
export function sendMonsters(ride: Ride, wave: Wave, deltaSeconds: number) {
  ride.boardingCooldown -= deltaSeconds;
  if (ride.boardingCooldown > 0) {
    return;
  }
  ride.boardingCooldown = BOARDING_INTERVAL;
  // some elites wait for the second train, if there is one
  const reservedCount = wave.hasRival && !ride.hasRivalCome ? RIVAL_PACKS : 0;
  if (ride.packsLeft.length > reservedCount) {
    sendDuePack(ride, wave);
  }
  const present = state.enemies.filter((enemy) => !enemy.elite).length + ride.climbingCount;
  const wantedCount = Math.min(ride.monstersLeft, wave.crowdSize - present);
  if (wantedCount > 0) {
    const { count, appear } = takeGroup(ride, wantedCount);
    climbAboard(ride, count, appear);
  }
}

/** Packs come evenly spread over the wave, and the first never right at its start. */
function sendDuePack(ride: Ride, wave: Wave) {
  const sentCount = wave.packs.length - ride.packsLeft.length;
  const share = 1 - ride.monstersLeft / wave.monsterCount;
  const isDue = share >= (sentCount + 1) / (wave.packs.length + 1);
  if (isDue) {
    const appear = takePack(ride, wave);
    climbAboard(ride, 1, (x, y) => appear(x * 0.6, y));
  }
}

/** Fills the second train with the next packs of the wave and some of its monsters. */
export function sendRival(ride: Ride, wave: Wave) {
  const crews: RivalCrew[] = [];
  for (let count = 0; count < RIVAL_GROUPS && ride.monstersLeft > 0; count++) {
    const { kind, count: size, appear } = takeGroup(ride, ride.monstersLeft);
    crews.push(createCrew(ride, size, kind, appear));
  }
  for (let count = 0; count < RIVAL_PACKS && ride.packsLeft.length > 0; count++) {
    const kind = ride.packsLeft[0] === 'blue' ? 'grunt' : ride.packsLeft[0];
    const crew = createCrew(ride, 1, kind, takePack(ride, wave));
    crews.splice(count * 3, 0, { ...crew, isPack: true });
  }
  // those in front, around the cannon, stay there
  crews.forEach((crew, index) => {
    crew.isGuard = index < crews.length * GUARD_SHARE;
  });
  startRival(ride, crews);
}

function createCrew(
  ride: Ride,
  count: number,
  kind: HordeKind,
  appear: RivalCrew['appear'],
): RivalCrew {
  ride.climbingCount += count;
  return {
    kind,
    count,
    y: 0,
    appear: (x, y) => {
      ride.climbingCount -= count;
      appear(x, y);
    },
  };
}

/** Takes a group out of the wave, and says what to do once it has arrived. */
function takeGroup(ride: Ride, maxCount: number) {
  const { pickAmbush } = HORDE_MIXES[currentMonsters()];
  const kind = pickAmbush(random(), state.stage > 0);
  const count = Math.min(maxCount, Math.floor(randomBetween(...GROUP_SIZE)));
  const specialCount = Math.min(count, MAX_IN_GROUP[kind] ?? count);
  ride.monstersLeft -= count;
  const appear = (x: number, y: number) => {
    for (let index = 0; index < count; index++) {
      spawnNear(index < specialCount ? kind : 'grunt', x, y, 45);
    }
  };
  return { kind, count, appear };
}

/** The same for the next pack. The last of some waves always drops an item. */
function takePack(ride: Ride, wave: Wave) {
  const wavePack: WavePack = ride.packsLeft.shift()!;
  const kind = wavePack === 'blue' ? 'blue' : 'yellow';
  const isLast = ride.packsLeft.length === 0;
  const options: PackOptions = {
    modifierCount: kind === 'blue' ? 1 : 2,
    yellowKind: wavePack === 'blue' ? undefined : wavePack,
    alwaysDropsItem: isLast && wave.givesItem,
  };
  return (x: number, y: number) => {
    const pack = spawnPack(kind, x, y, options);
    sounds[kind]();
    const isGuard = x < BETWEEN_TRAINS;
    showMessage(
      isGuard ? describePack(pack, 'guard', 'the cannon') : describePack(pack, 'jump', 'aboard'),
    );
  };
}

/** A place at one of the long edges, or anywhere in a tunnel, but not right beside the player. */
function pickBoardingPlace(ride: Ride): Point {
  const { hero } = state;
  const dropsDown = isInTunnel(ride);
  const minDistance = dropsDown ? MIN_DROP_DISTANCE : MIN_CLIMB_DISTANCE;
  const edge = TRAIN_HALF_WIDTH - 30;
  const reach = TRAIN_HALF_LENGTH - 80;
  let place: Point = [0, 0];
  for (let attempt = 0; attempt < 20; attempt++) {
    const side = random() < 0.5 ? 1 : -1;
    // near enough to the player to be seen, however long the train is
    const y = clamp(hero.y + randomBetween(-520, 520), -reach, reach);
    place = [dropsDown ? randomBetween(-edge, edge) : side * edge, y];
    if (hypot(place[0] - hero.x, place[1] - hero.y) > minDistance) {
      break;
    }
  }
  return place;
}

/** Shows where someone is about to appear, and lets them do so a moment later. */
function climbAboard(ride: Ride, count: number, appear: (x: number, y: number) => void) {
  const [x, y] = pickBoardingPlace(ride);
  ride.climbingCount += count;
  emitRing(x, y, 70, CLIMB_SECONDS, DUST_COLOR);
  emitParticles(x, y, DUST_COLOR, 5);
  state.delayedActions.push({
    secondsLeft: CLIMB_SECONDS,
    run: () => {
      ride.climbingCount -= count;
      emitParticles(x, y, DUST_COLOR, 6);
      appear(x, y);
    },
  });
}
