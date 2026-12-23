# How the game works

This describes the rules. The exact numbers are in [`src/tuning.ts`](../src/tuning.ts) and [`src/data/`](../src/data).

## A run

A run is one act: four maps, with a camp after the third and a boss at the end of the fourth.

```mermaid
flowchart LR
  map1[Map 1] --> map2[Map 2] --> map3[Map 3] --> camp[Camp] --> map4[Map 4] --> boss[Boss]
```

Every act can have its own length. This one is the first, and the only one so far.

Before maps 2 to 4 the player chooses one of three routes. Each leads to a different place and has a **curse** and a **boon** that last for that map only.

Winning banks all of the gold. Dying or giving up banks half.

## Classes

Before a run, the player chooses who they are. Classes look different, but play by the same rules: the only difference is the power they begin with. It is always one that can evolve.

| Class       | Begins with      | Can become     | Price |
| ----------- | ---------------- | -------------- | ----- |
| Lamplighter | Ember bolt       | Comets         | Free  |
| Reaper      | Circling scythes | Reaper's wheel | 650   |
| Winterling  | Frost pulse      | Glass winter   | 650   |
| Ringer      | Falling bells    | Storm bells    | 950   |

A class is bought with banked gold, once, and cannot be refunded.

## On a map

- **The path** winds from the start to the exit. The arrow points to the next goal.
- **Gates** close it off in four places. Each is guarded by a pack of elites. Killing them opens the gate and grants a level. On the last map, the fourth gate leads into the boss arena.
- **Shrines** stand in nooks beside the path. Standing on one calls an elite pack that carries double gold and a better chance of rare items.
- **Lingering** has a price: after a while without progress, the drowned rise from the water.

## Getting stronger

**Levels** come from XP and from opened gates. Even levels offer powers and odd ones offer stats. A badly hurt player may heal instead of taking a power.

**Powers** fire by themselves and go up to rank 8. At rank 5, some can **evolve** if the player also owns their partner. This has to be [unlocked](#what-bosses-unlock) first, and the pause screen shows the recipes:

| Power            | Partner      | Evolution      | What changes                                               |
| ---------------- | ------------ | -------------- | ---------------------------------------------------------- |
| Ember bolt       | Burning wake | Comets         | Bolts leave burning ground wherever they fly               |
| Circling scythes | Censer smoke | Reaper's wheel | The scythes grow huge, and smoke drags monsters in         |
| Frost pulse      | Ember bolt   | Glass winter   | The pulse freezes, and slowed monsters shatter into shards |
| Falling bells    | Arc chain    | Storm bells    | Every bell that lands sends out lightning                  |

**Items** come from elites and from gambling at the camp. There are four slots. Blue items have one bonus and yellow ones have two, and each item has one effect that changes how the player fights.

**The pause screen** shows what all of this adds up to, next to the player's items and recipes.

**The camp** has a healing pool that works once, and a store that sells one power per visit, plus unknown items for as long as the gold lasts.

**Permanent upgrades** are bought between runs with banked gold, and can be refunded in full at any time.

## Monsters

| Monster | What it does                                                             |
| ------- | ------------------------------------------------------------------------ |
| Grunt   | Walks at the player in crowds                                            |
| Runner  | Is fast, and leaps                                                       |
| Brute   | Is slow and tough, and leaps for a heavy slam                            |
| Acolyte | Keeps its distance and throws orbs, which scythes can cut out of the air |

Whatever is about to land is marked on the ground first. The color shows what it is: red for slams, teal for the boss's bells, light blue for frost, and purple for a blink. The leaps of runners are only marked faintly. A leap that misses leaves the monster stuck for a moment.

**Elites** come in blue packs and as single yellow ones. They have up to four modifiers: Burning, Freezing, Blinking and Leeching. Yellow elites without Blinking leap instead, several times in a row.

## The Drowned Bellringer

His health has three phases. No hit can skip one, and each new phase grants a level. He has five attacks:

- **Slam:** two or three leaps in a row, each of which sends out a shockwave with one safe gap. The gap is always somewhere the player can stand. From the second phase on, the last slam sends two.
- **Charge:** a run across the arena. If he hits a column, it breaks, and he is stunned and takes more damage.
- **Bells:** bells fall on marked spots, and he starts his next attack while they are still falling.
- **Orbs:** rings of orbs in every direction. The first has one aimed at the player, and the next fills its gaps.
- **Frost:** from the second phase on, he appears beside the player and bursts with frost.

## What bosses unlock

Defeating the boss of an act for the first time unlocks something for good. Only a full run counts, not a practice fight.

| Act | Unlocks                                 |
| --- | --------------------------------------- |
| 1   | Evolutions, and the recipes to get them |
