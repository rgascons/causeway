/** Watches the Foreman's lamp during a fight, because beating him is all about putting it out. */
import type { BossFight } from '../../src/types/index.ts';

export class LampWatcher {
  secondsOut = 0;
  /** By an ironclad that blew up in its light, and by a charge into a hole. */
  blastCount = 0;
  fallCount = 0;
  /** Seconds into the fight. Null if it never went out. */
  firstOutAt: number | null = null;
  #isOut = false;

  /** Looks at the lamp once in every tick of the fight. */
  look(fight: BossFight, time: number, tickSeconds: number) {
    const isOut = Boolean(fight.lampOffSeconds);
    if (isOut) {
      this.secondsOut += tickSeconds;
    }
    if (isOut && !this.#isOut) {
      this.firstOutAt ??= time - fight.startedAt;
      if (fight.trap) {
        this.fallCount++;
      } else {
        this.blastCount++;
      }
    }
    this.#isOut = isOut;
  }
}
