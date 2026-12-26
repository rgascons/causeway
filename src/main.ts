/** Starts the game and runs its loop. */
import { draw } from './draw/draw.ts';
import { camera, resizeCanvas } from './draw/view.ts';
import { toGameSeconds, updateEffects } from './game/effects.ts';
import { startRun } from './game/run.ts';
import { rideOnTrain, state } from './game/state.ts';
import { TICK_SECONDS, updateGame } from './game/update.ts';
import { bindInput, readInput } from './input.ts';
import { loadBank } from './save/bank.ts';
import { saveRun } from './save/log.ts';
import { connectStore } from './save/store.ts';
import { showPageWithFonts } from './ui/fonts.ts';
import { updateHud } from './ui/hud.ts';
import { openPauseScreen } from './ui/pause.ts';
import { openStartScreen } from './ui/start.ts';

/** After a longer pause than this, the game slows down instead of catching up. */
const MAX_FRAME_SECONDS = 0.1;
const SECONDS_BETWEEN_HUD_UPDATES = 0.1;
/** How quickly the camera follows the player. */
const CAMERA_SPEED = 9;
/** On the train it shows more of what is ahead, because that is where beams come from. */
const LOOK_AHEAD_ON_TRAIN = 90;

let previousFrameTime = 0;
let secondsToSimulate = 0;
let hudCooldown = 0;

function followHero(deltaSeconds: number) {
  const lookAhead = rideOnTrain() ? LOOK_AHEAD_ON_TRAIN : 0;
  const share = 1 - Math.exp(-deltaSeconds * CAMERA_SPEED);
  camera.x += (state.hero.x - camera.x) * share;
  camera.y += (state.hero.y - lookAhead - camera.y) * share;
}

/** The game moves in ticks of a fixed length, so it plays the same on slow and fast screens. */
function runFrame(now: number) {
  const realSeconds = Math.min(MAX_FRAME_SECONDS, (now - previousFrameTime) / 1000);
  const deltaSeconds = toGameSeconds(realSeconds);
  previousFrameTime = now;

  readInput();
  secondsToSimulate += deltaSeconds;
  while (secondsToSimulate >= TICK_SECONDS) {
    updateGame(TICK_SECONDS);
    secondsToSimulate -= TICK_SECONDS;
  }
  updateEffects(deltaSeconds);
  followHero(deltaSeconds);
  draw(now);

  hudCooldown -= realSeconds;
  if (hudCooldown < 0) {
    hudCooldown = SECONDS_BETWEEN_HUD_UPDATES;
    updateHud();
  }
  requestAnimationFrame(runFrame);
}

/** Saves and pauses when the player looks at another tab. */
function handleVisibilityChange() {
  const hasStarted = state.time > 0;
  if (!document.hidden || state.isOver || !hasStarted) {
    return;
  }
  void saveRun();
  if (!state.dialogActions) {
    openPauseScreen();
  }
}

document.addEventListener('visibilitychange', handleVisibilityChange);
addEventListener('resize', resizeCanvas);
bindInput();
resizeCanvas();
startRun();
openStartScreen();
updateHud();
void showPageWithFonts();
void connectStore(loadBank);

requestAnimationFrame((now) => {
  previousFrameTime = now;
  runFrame(now);
});
