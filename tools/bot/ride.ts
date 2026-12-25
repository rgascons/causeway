/** How the bot rides the train: away from the monsters, off the edge, and under the beams. */
import { startDodge } from '../../src/game/dodge.ts';
import { state } from '../../src/game/state.ts';
import type { Beam, Bend } from '../../src/types/index.ts';
import { TRAIN_HALF_LENGTH, TRAIN_SPEED } from '../../src/world/train.ts';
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

/** Where to stand: beside a beam that leaves room, and otherwise wherever there is most space. */
function pickPlace(nextBeam: Beam | undefined, bend: Bend | null): Goal {
  const { hero } = state;
  if (nextBeam && !isWholeBeam(nextBeam) && secondsUntil(nextBeam) < LOOK_AHEAD_SECONDS) {
    return { x: nextBeam.startX < -50 ? 90 : -90, y: hero.y };
  }
  if (bend) {
    return { x: -bend.side * SAFE_SIDE, y: hero.y };
  }
  // walks up and down the train, so that the crowd stays behind it
  const reach = TRAIN_HALF_LENGTH * 0.6;
  return nearestDrop() ?? { x: 0, y: Math.sin(state.time / 4) * reach };
}

/** Plays one tick of a ride. */
export function rideTrain(options: BotOptions) {
  const { bend, beams } = state.ride!;
  const nextBeam = beams.find((beam) => !beam.hasPassedHero);
  const goal = pickPlace(nextBeam, bend);
  moveTowards(goal, options, distanceToHero(goal) < 25 ? 0.2 : 1);
  if (nextBeam && reachesHero(nextBeam) && secondsUntil(nextBeam) < DUCK_LEAD_SECONDS) {
    if (Math.random() < (options.duckChance ?? 0.3)) {
      startDodge();
    }
  }
}
