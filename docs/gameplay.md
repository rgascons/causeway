# How the game works

This describes the rules. The exact numbers are in [`src/tuning.ts`](../src/tuning.ts) and [`src/data/`](../src/data).

## A run

A run is one act. Defeating the boss of an act opens the next one, and the player then chooses where to go before every run. Every run starts at level 1.

| Act | Name                 | Maps | Camp        | Boss                   |
| --- | -------------------- | ---- | ----------- | ---------------------- |
| 1   | The drowned causeway | 4    | After map 3 | The Drowned Bellringer |
| 2   | The mines            | 4    | After map 2 | The Foreman            |

This is act 1:

```mermaid
flowchart LR
  map1[Map 1] --> map2[Map 2] --> map3[Map 3] --> camp[Camp] --> map4[Map 4] --> boss[Boss]
```

Before maps 2 to 4 the player chooses one of three routes. Each leads to a different place, and has a **curse** and a **boon** that last for that map only.

Winning brings back all of the gold, and dying or giving up half of it. It has to be spent before the next full run begins: what is left then is lost. That way one long run is worth more than many short ones.

## Classes

Before a run, the player chooses who they are. Classes look different, but play by the same rules: the only difference is the power they begin with. It is always part of an evolution.

| Class       | Begins with      | Part of        | Price | Plays         |
| ----------- | ---------------- | -------------- | ----- | ------------- |
| Lamplighter | Ember bolt       | Comets         | Free  | Every act     |
| Reaper      | Circling scythes | Reaper's wheel | 650   | Every act     |
| Winterling  | Frost pulse      | Glass winter   | 650   | Every act     |
| Ringer      | Falling bells    | Storm bells    | 950   | Every act     |
| Sapper      | Powder kegs      | Chain blast    | 1450  | Act 2 onwards |
| Delver      | Pickaxes         | Lightning rods | 1450  | Act 2 onwards |
| Canary      | Lantern          | Will-o'-wisps  | 1450  | Act 2 onwards |

Those from the mines can only be bought once act 2 is open. Their powers do not exist in act 1, so they do not go there.

A class is bought with gold, once, and stays unlocked for good.

## On a map

- **The path** winds from the start to the exit. The arrow points to the next goal.
- **Gates** close it off in four places. Each is guarded by a pack of elites. Killing them opens the gate and grants a level. On the last map, the fourth gate leads into the boss arena.
- **Shrines** stand in nooks beside the path. Standing on one calls an elite pack that carries double gold and a better chance of rare items.
- **Lingering** has a price: after a while without progress, the drowned rise from the water.

Every place plays differently. These are the ones in the mines:

| Place              | What makes it different                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| The old workings   | Narrow tunnels between wide caverns                                                                              |
| The flooded shaft  | Thin walkways with sharp turns, and little room to dodge                                                         |
| The crystal cavern | Wide halls where crystals stop orbs. Ambushes come from behind about as often as from ahead                      |
| The smelter        | Channels across the path fill with molten metal on a rhythm. They glow before they do, and burn monsters as well |

## Getting stronger

**Levels** come from XP and from opened gates. Even levels offer powers and odd ones offer stats. A badly hurt player may heal instead of taking a power.

**Powers** fire by themselves and go up to rank 8. At rank 5, some can **evolve** if the player also owns their partner. This has to be [unlocked](#what-bosses-unlock) first, and the pause screen shows the recipes:

| Power            | Partner      | Evolution      | What changes                                               |
| ---------------- | ------------ | -------------- | ---------------------------------------------------------- |
| Ember bolt       | Burning wake | Comets         | Bolts leave burning ground wherever they fly               |
| Circling scythes | Censer smoke | Reaper's wheel | The scythes grow huge, and smoke drags monsters in         |
| Frost pulse      | Ember bolt   | Glass winter   | The pulse freezes, and slowed monsters shatter into shards |
| Falling bells    | Arc chain    | Storm bells    | Every bell that lands sends out lightning                  |

Three powers only appear from act 2 on, and with them three more evolutions:

| Power       | What it does                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------- |
| Powder kegs | Stay behind the player, and blow up when a monster touches them                                   |
| Pickaxes    | Fly out and come back, and hit everyone on the way twice. On the way back they get behind shields |
| Lantern     | A light around the player, in which monsters burn a little and take more damage from everything   |

| Power        | Partner     | Evolution      | What changes                                                        |
| ------------ | ----------- | -------------- | ------------------------------------------------------------------- |
| Burning wake | Powder kegs | Chain blast    | Fire sets off kegs, whose blasts are bigger and leave more fire     |
| Arc chain    | Pickaxes    | Lightning rods | Pickaxes stick in the ground, and lightning jumps between them      |
| Censer smoke | Lantern     | Will-o'-wisps  | Three glowing clouds leave the smoke and hunt monsters on their own |

**The limit:** from act 2 on, a player can carry five powers. After that, only those are offered. Until they own a pair that can evolve, one of the choices always makes one, so that bad luck cannot rule out every evolution. Act 1 has no limit, because it only has seven powers.

**Items** come from elites and from gambling at the camp. There are four slots. Blue items have one bonus and yellow ones have two, and each item has one effect that changes how the player fights.

Five effects are only found from act 2 on:

| Item       | Effect                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------- |
| Ruthless   | Monsters that miss are stuck for twice as long, and take more damage while stuck or stunned |
| Blastproof | Blasts of powder carriers hurt the player less, or not at all, and monsters more            |
| Collapsing | The ground caves in where the player dodges from, which hurts and stuns                     |
| Gilded     | Ordinary monsters sometimes drop gold                                                       |
| Plated     | A plate blocks one hit completely, and comes back after a while                             |

**The pause screen** shows what all of this adds up to, next to the player's items and recipes.

**The camp** has a healing pool that works once, and a store that sells one power per visit, plus unknown items for as long as the gold lasts.

**Permanent upgrades** are bought with gold between runs. They are final: a refund would be a way to save up gold after all.

## Monsters

Grunts, runners, brutes and acolytes live in every act:

| Monster | What it does                                                             |
| ------- | ------------------------------------------------------------------------ |
| Grunt   | Walks at the player in crowds                                            |
| Runner  | Is fast, and leaps                                                       |
| Brute   | Is slow and tough, and leaps for a heavy slam                            |
| Acolyte | Keeps its distance and throws orbs, which scythes can cut out of the air |

The mines have four more, which ask for more than a good dodge:

| Monster        | What it does                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Digger         | Tunnels towards the player, where nothing can hit it, and bursts out of the ground                                              |
| Shieldbearer   | Blocks every hit from the front. It turns slowly, and its shield breaks after enough hits                                       |
| Lampkeeper     | Stays behind the others, who take about a third of the damage while they are in its light                                       |
| Powder carrier | Leaps at the player and blows up where it lands, which hurts monsters as well. If it is killed first, there is only a small pop |

Smoke, fire and bells that land right on a shieldbearer get past its shield.

Whatever is about to land is marked on the ground first. The color shows what it is: red for slams, teal for the boss's bells, light blue for frost, purple for a blink, and orange for powder. The leaps of runners are only marked faintly. A leap that misses leaves the monster stuck for a moment.

**Elites** come in blue packs and as single yellow ones. They have up to four modifiers: Burning, Freezing, Blinking and Leeching. There are three kinds of yellow ones:

| Yellow elite | Where               | What it does                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Brute        | Everywhere          | Leaps several times in a row, or teleports if it has Blinking. After a miss it is stuck                                                                                                                                                                                                                                                                                                                               |
| The Hauler   | Mines and the train | Throws a hook along a marked lane, which follows the player until just before the throw. It pulls them in for a heavy blow. A dodge breaks free                                                                                                                                                                                                                                                                       |
| The Twins    | The train           | Are tied together by a cord. They leap to both sides of the player at once and pull it tight along a marked line, where it burns. Every second time they then sweep it around in a marked circle, and are dizzy afterwards. In between they take turns to leap. They split their modifiers. When one falls, the other gets health back, all of the modifiers, and becomes furious: faster, and swinging the loose end |

If the Hauler misses, he is helpless for a moment. Then he pulls the hook back, and drags every ordinary monster in its way into one pile.

## The Drowned Bellringer

His health has three phases. No hit can skip one, and each new phase grants a level. He has five attacks:

- **Slam:** two or three leaps in a row, each of which sends out a shockwave with one safe gap. The gap is always somewhere the player can stand. From the second phase on, the last slam sends two.
- **Charge:** a run across the arena. If he hits a column, it breaks, and he is stunned and takes more damage.
- **Bells:** bells fall on marked spots, and he starts his next attack while they are still falling.
- **Orbs:** rings of orbs in every direction. The first has one aimed at the player, and the next fills its gaps.
- **Frost:** from the second phase on, he appears beside the player and bursts with frost.

## The Foreman

His fight has three phases as well. He has three attacks:

- **Drill:** two or three times in a row he tunnels after the player, where nothing can hit him, and bursts out of the floor. Every burst leaves a hole. Nobody can walk over one, but a dodge carries the player across. There is always a way around, and with too many holes the oldest is filled.
- **Charge:** a run across the arena. If a hole lies in his way, he falls in. He is stunned and takes more damage, and the hole is gone afterwards.
- **Rocks:** rocks fall on marked spots all over the arena, and he starts his next attack while they are still falling.

**His lamp** has to go out before anything really hurts him: while it burns, he takes 1% of the damage, and his health bar is grey. Everyone else in its light takes about a third, as with a lampkeeper. It goes out for a few seconds if he falls into a hole, or if powder goes off in its light.

**Ironclads** are powder carriers in iron plates. Attacks pass right through them, and only their own blast kills them, so all that matters is where the player stands when one leaps. While the lamp burns there is always one on its way. It comes from behind him, so that its way to the player leads through the light.

**The floor** gets smaller at the start of the second and third phase. The outer ring glows for three seconds and then falls, with every monster on it.

## The last train

A ride through waves of monsters instead of maps. It has eleven waves and then both bosses at once, and so far only practice has it: open the game with `?practice`. There it can also begin at either station, or right at the bosses. It begins at level 1 with your permanent upgrades, and has the powers, items and limit of five of act 2.

- **Waves** end when every monster is gone. Then the player is a magnet for about two seconds: everything on the ground flies to them, nothing can hurt them, and menus wait until it is over. Each wave gives a power to choose and 15% of your health.
- **Monsters** climb up at the edges, where dust shows them coming. Nobody can dig here, so there are no diggers.
- **Bends** slide everything to the outside after a warning. Ordinary monsters fall off, and leave their XP. Elites hold on, but are hurt and stunned. The Hauler hangs from his chain for three seconds, and takes twice the damage until he is back up. The edge hurts you too, so walk against the slide.
- **Low beams** sweep over the train from front to back. Dodge as one reaches you, or step aside if it only reaches over one half. They hit monsters as well.
- **Tunnels** are dark for about nine seconds. Only what glows can be seen: eyes, fire, the player's own powers, and every attack that is about to land. Monsters drop from the ceiling instead of climbing up at the edges.
- **The second train** comes once in waves 7, 8 and 11, with two packs and six groups of monsters, and docks for about half a minute. Planks connect both trains, so everyone can cross.
  - Some of its crew leap over, and where they land is marked. The others guard its cannon.
  - The cannon fires three shells at a time at a player on their own train. They are marked, and hurt monsters too. It cannot hit anyone who has crossed over.
  - Standing beside it for about two seconds blows it up. That hits everything nearby and gives a level, and the train leaves soon after.
  - It announces when it leaves. Then the planks turn red for four seconds. A player who is still aboard is thrown back and hurt. Elites leap back too, and ordinary monsters are carried off.
  - While it is there, there are no bends, beams or tunnels.
- **The fire** comes once, in wave 9. Flames spread over the last wagon for eleven seconds, and its coupling glows for the last three. Then the wagon falls behind for good. A player who is still on it is thrown forward and hurt, elites leap over, and ordinary monsters are carried off without a reward. The rest of the ride has two wagons.
- **Items:** the last pack of every second wave drops one for certain. All others have the usual chance.
- **Stations** after the fourth and the eighth wave are where the player chooses the way for the next stretch. The valley line gives back 40% of their health. The cliff line has 25% more monsters and far more trouble, but gives two powers after every wave.

### The end of the line

After wave 11 the train stops in the mountains, and the player steps off onto a round turntable in the snow. The Bellringer and the Foreman land on two sides of it. They have 2.4 times their usual health, since the player has the build of a whole ride. They call fewer helpers than alone, and walk around longer between attacks.

- **Lure one into the other.** A charge that hits the other boss stuns both for 2.6 seconds, and puts out the Foreman's lamp.
- **The Foreman's holes** stop the Bellringer's charge as well.
- **The floor** stays whole, unlike in the mines.
- **When one falls,** the other fights on alone, and the player gains a level. The ride is won when both have fallen. It does not count as beating act 1 or 2.

The waves are in [`src/data/waves.ts`](../src/data/waves.ts), and the numbers of bends and beams in [`src/world/twists.ts`](../src/world/twists.ts).

## What bosses unlock

Defeating the boss of an act for the first time unlocks something for good. Only a full run counts, not a practice fight.

| Act | Unlocks                                  |
| --- | ---------------------------------------- |
| 1   | Evolutions with their recipes, and act 2 |
| 2   | Keeping an item                          |

**Keeping an item:** after losing or giving up a full run, the player chooses one of the items they wore, and begins the next full run with it. An item that was kept once cannot be kept again. Whatever was kept is used up as soon as that run begins.
