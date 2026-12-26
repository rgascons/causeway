/** How the bot rides the train: away from the monsters, off the edge, and under the beams. */
import { startDodge } from '../../src/game/dodge.ts';
import { state } from '../../src/game/state.ts';
import type { Beam, Bend, RivalTrain } from '../../src/types/index.ts';
import { CANNON_OFFSET, isDocked } from '../../src/world/rival-train.ts';
import { TRAIN_HALF_LENGTH, TRAIN_SPEED, trainRear, WAGON_LENGTH } from '../../src/world/train.ts';
import type { BotOptions } from './options.ts';
import { distanceToHero } from './steering.ts';
import { type Goal, moveTowards, nearestDrop } from './travel.ts';

/** Seconds before a beam reaches the bot at which it dodges. */
const DUCK_LEAD_SECONDS = 0.12;
/** It begins to look for the free side of a beam this long before. */
const LOOK_AHEAD_SECONDS = 1.6;
/** How far from the middle it stands while everything slides, on the side it slides from. */
const SAFE_SIDE = 60;

function secondsUntil(beam: Beam) {
  return (state.hero.y - beam.y) / TRAIN_SPEED;
}

function reachesHero({ startX, endX }: Beam) {
  return state.hero.x > startX && state.hero.x < endX;
}

function isWholeBeam({ startX, endX }: Beam) {
  return startX < 0 && endX > 0 && endX === -startX;
}

/** How far back it still wants to go. */
function lastSafePlace() {
  const ride = state.ride!;
  const burningLength = ride.wagonFire ? WAGON_LENGTH + 40 : 0;
  return trainRear(ride) - burningLength - 200;
}

/** Where to stand: beside a beam that leaves room, and otherwise wherever there is most space. */
function pickPlace(nextBeam: Beam | undefined, bend: Bend | null): Goal {
  const { hero } = state;
  if (nextBeam && !isWholeBeam(nextBeam) && secondsUntil(nextBeam) < LOOK_AHEAD_SECONDS) {
    return { x: nextBeam.startX < -50 ? 90 : -90, y: hero.y };
  }
  if (bend) {
    return { x: -bend.side * SAFE_SIDE, y: hero.y };
  }
  // walks up and down the train, so that the crowd stays behind it, but not into a fire
  const front = -TRAIN_HALF_LENGTH * 0.6;
  const rear = lastSafePlace();
  const share = 0.5 + 0.5 * Math.sin(state.time / 4);
  const drop = nearestDrop();
  return drop && drop.y < rear + 60 ? drop : { x: 0, y: front + (rear - front) * share };
}

const ACROSS = -230;
/** Closer to a plank than this, it can walk straight across. */
const PLANK_MARGIN = 22;

/** The way to the cannon of the second train, or back again, always over the nearest plank. */
function pickPlaceForBoarding(rival: RivalTrain | null): Goal | null {
  const { hero } = state;
  if (!rival || !isDocked(rival)) {
    return null;
  }
  const isAcross = hero.x < ACROSS;
  const wantsAcross = rival.hasCannon && rival.phase === 'docked';
  if (isAcross && wantsAcross) {
    return { x: CANNON_OFFSET.x + 20, y: CANNON_OFFSET.y + 62 };
  }
  if (!isAcross && !wantsAcross && hero.x > -140) {
    return null;
  }
  const nearest = rival.planks.reduce((best, y) =>
    Math.abs(y - hero.y) < Math.abs(best - hero.y) ? y : best,
  );
  const isAtPlank = Math.abs(hero.y - nearest) < PLANK_MARGIN;
  if (!isAtPlank) {
    return { x: isAcross ? -300 : -110, y: nearest };
  }
  return { x: wantsAcross ? -320 : -60, y: nearest };
}

/** Plays one tick of a ride. */
export function rideTrain(options: BotOptions) {
  const { bend, beams, rival, wagonFire } = state.ride!;
  const nextBeam = beams.find((beam) => !beam.hasPassedHero);
  const boarding = pickPlaceForBoarding(rival);
  const isOnFire = wagonFire !== null && state.hero.y > lastSafePlace() + 160;
  const escape = isOnFire ? { x: 0, y: lastSafePlace() } : null;
  const goal = escape ?? boarding ?? pickPlace(nextBeam, bend);
  const usualEagerness = distanceToHero(goal) < 25 ? 0.2 : 1;
  moveTowards(goal, options, escape || boarding ? 2.6 : usualEagerness);
  if (nextBeam && reachesHero(nextBeam) && secondsUntil(nextBeam) < DUCK_LEAD_SECONDS) {
    if (Math.random() < (options.duckChance ?? 0.3)) {
      startDodge();
    }
  }
}
