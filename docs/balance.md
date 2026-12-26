# Balance

How we find out whether the game is too hard, too easy or dull, what we aim for, and what we measured last. The reasons behind the design are in [Decisions](decisions.md).

## Where the numbers are

| What                                                             | Where                                                                                                                       |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| The player, levels, the horde, how strength grows, elites, store | [`src/tuning.ts`](../src/tuning.ts)                                                                                         |
| Monsters and their attacks                                       | [`src/data/monsters.ts`](../src/data/monsters.ts)                                                                           |
| The two bosses                                                   | [`src/data/boss.ts`](../src/data/boss.ts)                                                                                   |
| Length of an act, and how strong its monsters are at the start   | [`src/data/acts.ts`](../src/data/acts.ts)                                                                                   |
| Waves of the train                                               | [`src/data/waves.ts`](../src/data/waves.ts)                                                                                 |
| Prices of upgrades and classes                                   | [`src/data/upgrades.ts`](../src/data/upgrades.ts), [`src/data/classes.ts`](../src/data/classes.ts)                          |
| Powers and item effects                                          | [`src/data/powers.ts`](../src/data/powers.ts), [`src/data/items.ts`](../src/data/items.ts), and [`src/game/`](../src/game/) |

## How to measure

`npm run measure` lists the measurements. Each lets bots play for about a minute, on all processor threads but two:

| After changing                      | Run                             | Look at                                                    |
| ----------------------------------- | ------------------------------- | ---------------------------------------------------------- |
| Monsters, elites, maps or levels    | `npm run measure -- maps 90`    | Where bots lose, what hurts them, and the pace             |
| A class                             | `npm run measure -- classes`    | A class that is far below the others                       |
| A boss, or anything the player does | `npm run measure -- bosses`     | Wins without upgrades, and how long the lamp is out        |
| A power or an evolution             | `npm run measure -- powers`     | Damage per second. An evolution should beat its two powers |
| An item effect                      | `npm run measure -- effects`    | Damage, health lost and gold, compared with "none"         |
| What level-ups or the store offer   | `npm run measure -- evolutions` | How many runs evolve something                             |

Measure **before and after** a change, and compare the two. For a question of your own, give `npm run simulate` a setup. All options are in [`tools/bot/options.ts`](../tools/bot/options.ts):

```sh
npm run simulate -- 40 '{"before": {"act": 2}, "sturdier": {"act": 2, "upgrades": {"health": 5}}}'
npm run simulate -- 40 '{"train": {"ridesTrain": true, "damageForgiven": 0.5, "dodgeChance": 0.7}}'
```

`npm run measure -- played` shows the runs a person played with `npm start`. Those logs are the best evidence there is. The app and websites do not keep any.

### How sure a result is

A win rate from a few runs is mostly luck. This is how far it can be off, 19 times out of 20:

| Runs | Off by up to |
| ---- | ------------ |
| 10   | 31 points    |
| 25   | 20 points    |
| 50   | 14 points    |
| 100  | 10 points    |

Whole runs are slow, so `classes`, `maps` and `evolutions` need more time for small differences: `npm run measure -- classes 420`. It has fooled us before: after ten runs each, the Sapper won every time and the Canary 7 in 10. With 25 runs, both were ordinary.

## How to read the bots

Bots are good for finding what changed, and bad at saying how hard the game feels.

- **They cannot dodge orbs,** and people rarely get hit once they know the fight. The `bosses` measurement therefore turns off nearly all damage from the first boss's orbs (`avoidsOrbs`).
- **Other things hurt them.** Most of what a person loses goes to freezing bursts (about a quarter), burning ground, blink strikes, and in act 2 to diggers (28%). Bots mostly lose it to grunts and burning ground, and diggers cost them only 5%. So bots say little about how dangerous those attacks are.
- **They react at once, but plan nothing.** They do not save a dodge, bait a boss on purpose, or go for an evolution unless `favorites` tells them to.
- **They need help to finish a run.** In whole runs they get half of all damage back and dodge 7 attacks in 10. That is `PLAYS_LIKE_A_PERSON` in [`tools/bot/players.ts`](../tools/bot/players.ts), chosen so that they get about as far as a person who knows the game. In boss fights they get no help.
- **They are faster at bosses.** A person took about two minutes for a Foreman whom bots beat in one.
- **They cannot tell you what is fun.** Only playing can.

The same file has the upgrades of made-up players: none, some, many and all. Use those, so that results stay comparable.

## What we aim for

| What                              | Aim                                                           |
| --------------------------------- | ------------------------------------------------------------- |
| Kills per second on the first map | 3 or more                                                     |
| Quiet time: hardly any kills      | Under 15% of a map                                            |
| Time with a yellow elite awake    | Under 35%                                                     |
| Longest wait for a reward         | Under 30 seconds                                              |
| Length of a map, and of a run     | About 4 minutes, and 15 to 20                                 |
| Levels in a run of act 1          | About 35, which is one every 30 seconds                       |
| A boss, without upgrades          | A coin flip, in 60 to 90 seconds                              |
| A boss, with many upgrades        | Often won. Upgrades may make him easy                         |
| A boss, with the busted build     | Won, but the Foreman's lamp still has to go out               |
| A class                           | Fun, and not hopeless. Pricier ones may be stronger           |
| A price                           | No upgrade rank costs more gold than one good run brings back |

## Last results

Measured on 2026-12-25 with version 19, right after the last train was added. Replace them when they change.

### Maps

`npm run measure -- maps 90`, with some upgrades. Act 1 was won in 85% of 27 runs, act 2 in 48% of 29.

| Map          | Lost there | Seconds | Kills per second | Quiet | Yellow awake | Longest wait |
| ------------ | ---------- | ------- | ---------------- | ----- | ------------ | ------------ |
| Act 1, map 1 | 0%         | 187     | 3.8              | 9%    | 25%          | 28 s         |
| Act 1, map 2 | 4%         | 178     | 4.9              | 10%   | 35%          | 28 s         |
| Act 1, map 3 | 8%         | 172     | 5.5              | 10%   | 31%          | 27 s         |
| Act 1, map 4 | 4%         | 211     | 5.0              | 8%    | 20%          | 35 s         |
| Act 2, map 1 | 0%         | 254     | 2.9              | 15%   | 28%          | 35 s         |
| Act 2, map 2 | 28%        | 225     | 3.3              | 16%   | 32%          | 41 s         |
| Act 2, map 3 | 10%        | 226     | 4.2              | 15%   | 31%          | 35 s         |
| Act 2, map 4 | 26%        | 246     | 3.9              | 13%   | 18%          | 54 s         |

With a faster hook for the Hauler, act 2 was won in 60% of 20 runs on 2026-12-26. That is no clear difference.

Act 1 meets its aims. **Act 2 is slower than we want:** fewer kills, more quiet time and longer waits. The smelter is the quietest place (19%). In the mines, bots lose most often in the smelter (24%) and the crystal cavern (18%), and least in the flooded shaft (5%), but with about 25 maps each that is not certain.

### Classes

`npm run measure -- classes 420`: act 2 with many upgrades, 24 to 27 runs each.

| Class       | Won  | Evolved something |
| ----------- | ---- | ----------------- |
| Lamplighter | 100% | 68%               |
| Winterling  | 85%  | 44%               |
| Delver      | 84%  | 56%               |
| Canary      | 83%  | 38%               |
| Reaper      | 81%  | 54%               |
| Ringer      | 81%  | 67%               |
| Sapper      | 73%  | 58%               |

Only the Lamplighter may really stand out. The others are too close to tell apart.

### Bosses

`npm run measure -- bosses 100`, about 65 fights each with the Bellringer and 100 with the Foreman.

| Player        | Bellringer    | Foreman       | The Foreman's lamp was out |
| ------------- | ------------- | ------------- | -------------------------- |
| No upgrades   | 49%, in 100 s | 35%, in 90 s  | 39% of the fight           |
| Some upgrades | 100%, in 84 s | 86%, in 73 s  | 39%                        |
| Many upgrades | 98%, in 71 s  | 98%, in 64 s  | 38%                        |
| All upgrades  | 100%, in 48 s | 100%, in 52 s | 38%                        |
| Busted build  | 100%, in 12 s | 95%, in 16 s  | 9%                         |

Both are close to a coin flip without upgrades, as intended.

### Powers

`npm run measure -- powers 60`: damage per second in 45 seconds on a map of act 2, about 35 tests each. On its own at rank 5, a power does this:

| Bells | Kegs | Pickaxes | Scythes | Smoke | Lantern | Bolt | Burning wake | Frost | Chain |
| ----- | ---- | -------- | ------- | ----- | ------- | ---- | ------------ | ----- | ----- |
| 146   | 142  | 142      | 125     | 125   | 121     | 111  | 109          | 91    | 90    |

And this is what evolving adds, with the partner at rank 1:

| Evolution      | Before | After | Adds |
| -------------- | ------ | ----- | ---- |
| Lightning rods | 115    | 156   | 36%  |
| Glass winter   | 100    | 132   | 32%  |
| Will-o'-wisps  | 138    | 178   | 29%  |
| Chain blast    | 115    | 141   | 23%  |
| Reaper's wheel | 137    | 167   | 22%  |
| Comets         | 138    | 149   | 8%   |
| Storm bells    | 149    | 159   | 7%   |

Frost and chain are weak alone, and gain the most by evolving.

### Evolutions

`npm run measure -- evolutions 80`, 13 to 16 runs each. Those who try to evolve something succeed in 88% of runs in act 1 and 92% in act 2. By luck it happens in 40% and 60%.

### The train

All twelve waves on 2026-12-26: 54 or 55 rides each with many upgrades and without help. The Ringer won 35%, the Delver 37%. With the usual help (half of all damage back) bots won 97% of 33. A whole ride takes about 11 minutes. About half of the rides without help reach the bosses.

| Wave | Health lost without help | Items worn after it |
| ---- | ------------------------ | ------------------- |
| 4    | 178 to 202               | 2.2                 |
| 5    | 93 to 128                | 2.6                 |
| 6    | 87 to 95                 | 3.0                 |
| 7    | 139 to 186               | 3.3                 |
| 8    | 130 to 166               | 3.5                 |
| 9    | 59                       | 3.5                 |
| 10   | 74 to 82                 | 3.6                 |
| 11   | 124 to 139               | 3.8                 |
| 12   | 265 to 334               | none to find        |

Waves 9 to 11 are gentle for bots: only 2 of the 58 rides that got there ended in one of them. By then builds are strong, and bots never stay on the burning wagon.

**Both bosses,** started from practice with a sample build and many upgrades: bots win 69% of 93 fights without help in about 85 seconds, and 82% of 84 if they also dodge orbs, as people do. They lure one boss into the other or into a hole five or six times a fight. The Foreman nearly always falls first. Measured with somewhat tougher bosses, 3% won without any upgrades.

Bots cross over at once and blow up the cannon in 97% to 99% of its visits, so its shells hardly touch them. The run log has an event `secondTrain` for each visit, which tells whether a person did the same.

Wave 5 is meant to be a breather after the fourth. **Bots see in the dark,** so waves with tunnels (5, 6, 8 and 11) are harder for people than this says.

A person with many upgrades won the first two rides on record, when there were four waves, and lost about as much health in each wave as bots without help. Before every other wave gave an item, they wore 1 to 3 after the fourth.

### Yellow elites

One at a time on the train, about 300 fights or more each, with 7 in 10 attacks dodged. All of them last about 17 seconds.

| Yellow elite | Damage it does | Without any dodge |
| ------------ | -------------- | ----------------- |
| Brute        | 66             | not measured      |
| The Hauler   | 24             | 25                |
| The Twins    | 66             | 105               |

**The Hauler looks harmless here, but do not trust that:** bots step out of his lane perfectly. People did as well at first, seven times out of seven, so his hook now flies faster. How that feels is still to be found out by playing.

## What we learned

- **More health makes a fight longer, not harder.** Raise what a monster does before what it can take.
- **Change a boss in his first phase first.** Players feel it there, and many never see the third.
- **Strong builds skip whatever they can.** A mechanic that matters needs to hold against the busted build, so try that one too.
- **Monsters that explode need care.** If they go off when they are killed, they clear the map for the player.
- **A limit on powers makes evolutions rarer,** unless the choices help. In act 2 one choice always completes a pair until the player has one.

## Gold for testing

To try upgrades or classes, put a file `saves/save/owed.json` with `{ "id": "anything-new", "gold": 1000 }`, and reload the page. Every payment needs a new `id`, because the last one is remembered. Do not edit `bank.json` while the game is open: the page overwrites it.
