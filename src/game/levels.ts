/** Gaining XP and levels. The choices that follow are in ui/levelup.ts. */
import { TUNING } from '../tuning.ts';
import { state } from './state.ts';

/** Grants a whole level, whatever the XP. */
export function gainLevel() {
  state.level++;
  state.xpNeeded = TUNING.xpNeeded(state.level);
  state.pendingLevelUps++;
}

/** Adds XP, and as many levels as that is enough for. */
export function gainXp(amount: number) {
  state.xp += amount * state.totals.xp;
  while (state.xp >= state.xpNeeded) {
    state.xp -= state.xpNeeded;
    gainLevel();
  }
}
