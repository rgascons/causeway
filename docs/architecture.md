# Architecture

Causeway is a single page. Modules import each other directly, there is no framework, and the current run is one plain object that everything reads and changes.

## The main loop

[`src/main.ts`](../src/main.ts) runs once per screen refresh:

```mermaid
flowchart LR
  input[Read input] --> tick[Update the game<br>in fixed ticks] --> effects[Update effects<br>and camera] --> draw[Draw] --> hud[Update the page<br>10 times a second]
```

The game moves in ticks of exactly 1/60 second, however fast the screen is. A slow frame runs several ticks, and a fast one may run none. This way the game plays the same everywhere, and tests and bots can play it without a screen.

[`src/game/update.ts`](../src/game/update.ts) is one tick, and the best place to start reading. It calls every system in a fixed order. **The order matters:** moving a step can change how hard the game is.

## State

The run lives in one object, `state`, exported by [`src/game/state.ts`](../src/game/state.ts). Its fields are explained in [`src/types/run.ts`](../src/types/run.ts).

- Any system may read and change it. Only `startRun` replaces it.
- `enterStage` in [`src/game/run.ts`](../src/game/run.ts) resets the part that belongs to one map.
- `state.totals` holds the player's stats after all bonuses. It is worked out from what they own, so call `recalculateTotals` after changing any of that.
- Times that end in `Seconds` or `Cooldown` count down. Those that end in `At` or `Until` are moments on the run's clock, `state.time`.

What outlasts a run, gold and permanent upgrades, is in [`src/save/bank.ts`](../src/save/bank.ts).

## Layers

| Layer                             | May change the run?                              |
| --------------------------------- | ------------------------------------------------ |
| `types`, `core`, `data`, `tuning` | No. Descriptions, helpers and numbers            |
| `game`, `enemies`, `world`        | Yes. This is the game                            |
| `draw`                            | No. It only shows what is there                  |
| `ui`                              | Only through what the player chooses in a dialog |
| `save`                            | Only the run's log                               |

Systems import each other in circles in a few places: hurting the player can end the run, which opens a dialog, which can start a run. That is fine as long as a module only _uses_ the others inside functions, and not while it is loading.

## Coordinates

There are three systems of coordinates:

- **Ground:** `x` and `y` on the flat map. All rules use these. One unit is about one pixel at normal zoom.
- **Screen:** pixels on the canvas. `toScreen` in [`src/draw/view.ts`](../src/draw/view.ts) turns the ground into the tilted view.
- **Input:** the direction the player presses, as seen on screen. `screenToGround` in [`src/game/dodge.ts`](../src/game/dodge.ts) turns it back.

## Maps

[`src/world/map.ts`](../src/world/map.ts) builds a map from _capsules_: thick lines with rounded ends. Together they are the ground. Gates, shrines, obstacles and scenery are placed on and around them.

Then a grid is laid over it. Several times a second, [`src/world/paths.ts`](../src/world/paths.ts) spreads out from the player's cell and notes how many steps away every other cell is. Monsters simply walk to a neighbor with fewer steps, so finding the way costs the same for ten monsters as for a hundred.

## The last train

A ride is a run with `state.ride` set, and `state.stage` counts its waves. [`src/game/update.ts`](../src/game/update.ts) then uses a shorter list of updates, where [`src/game/ride.ts`](../src/game/ride.ts) replaces zones, gates and the exit.

The train never moves. [`src/world/train.ts`](../src/world/train.ts) builds the wagons from capsules, like any other ground, and moves the scenery past them. How monsters get aboard is in [`src/game/boarding.ts`](../src/game/boarding.ts), and stations are in [`src/game/station.ts`](../src/game/station.ts). Bends and beams are in [`src/world/twists.ts`](../src/world/twists.ts), tunnels in `tunnel.ts`, the second train in `rival-train.ts` and the fire in `burning-wagon.ts` beside it. The second train adds its deck and planks to the ground of the map while it is docked, and lays the grid anew, so walking and finding the way work on it like anywhere else. The fire takes the last wagon out of the ground in the same way, so ask `trainRear` where the train ends. The loot that flies to the player after a wave is in [`src/game/magnet.ts`](../src/game/magnet.ts).

The last wave is a boss fight in a map of its own: [`src/game/finale.ts`](../src/game/finale.ts) and [`src/world/summit.ts`](../src/world/summit.ts). `state.ride` is still set there, so code about the train itself has to ask `rideOnTrain()`.

## Monsters

- [`horde.ts`](../src/enemies/horde.ts) fills each zone with sleeping groups, and sends ambushes and the drowned. Which monsters an act has is in [`horde-mixes.ts`](../src/enemies/horde-mixes.ts).
- [`director.ts`](../src/enemies/director.ts) saves up credits over time and spends them on roaming elite packs.
- [`enemies.ts`](../src/enemies/enemies.ts) moves everyone. What only some of them do is in `leaps.ts`, `acolyte.ts` and `modifiers.ts`, and for the mines in `digger.ts`, `shield.ts`, `lamplight.ts` and `powder.ts`. Yellow elites with an attack of their own are in `hauler.ts` and `twins.ts`, with their cord in `cord.ts`.
- [`boss.ts`](../src/enemies/boss.ts) runs the boss fight. What each boss does is in [`bellringer.ts`](../src/enemies/bellringer.ts) and [`foreman.ts`](../src/enemies/foreman.ts): state machines with one function per state, which share [`boss-moves.ts`](../src/enemies/boss-moves.ts). Two can fight at once: each `BossFight` then has the other as its `partner`, and `bossFights()` lists both.

## Drawing

[`src/draw/draw.ts`](../src/draw/draw.ts) paints from the ground up: water, path, warnings and shadows, then everything that stands up from back to front, then things in the air, and labels last.

Characters are built from simple blocks in [`sprite-painters.ts`](../src/draw/sprite-painters.ts). Each look is painted once and kept as a picture.

## Dialogs

Every menu is some HTML plus a list of actions by key; see [`src/ui/dialog.ts`](../src/ui/dialog.ts). Buttons name their key in `data-action`. While a dialog is open, the game stands still.

## Running the TypeScript

There is no build step while developing. The browser asks the local server for `/js/main.js`, and [`tools/server.ts`](../tools/server.ts) removes the types from `src/main.ts` as it sends it. Node runs the tests and tools the same way.

This only works for TypeScript that disappears when its types are removed, so features like `enum` are not allowed. The compiler checks this (`erasableSyntaxOnly`).

## Tests and bots

[`tools/fake-browser.ts`](../tools/fake-browser.ts) pretends to be a page, so the real game runs in Node. Two things build on that:

- **Tests** in `test/` check the rules, maps, saves and the local server.
- **The bot** in `tools/bot/` plays whole runs. The tests use it to make sure that nothing gets stuck.

`npm run measure` and `npm run simulate` let many bots play, to check the balance. [`tools/bot/pool.ts`](../tools/bot/pool.ts) spreads them over several processes. Each file in `tools/measure/` asks one question and prints a table. [Balance](balance.md) explains how to use them.
