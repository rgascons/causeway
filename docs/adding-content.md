# Adding content

Start by adding the new name to its list in [`src/types/ids.ts`](../src/types/ids.ts). Then run `npm run typecheck`: it points at most of the places that have to know about it. The rest is listed here.

Try things out by opening <http://localhost:8791/?practice>: the start screen then has buttons to ride the last train, or to start at the camp or at either boss, with an ordinary build or a busted one, and every class is free there. Practice earns and unlocks nothing. Run `npm run simulate` before and after if balance could change.

## A power

1. Add its id to `PowerId`.
2. Describe it in [`src/data/powers.ts`](../src/data/powers.ts). Give it a `firstAct` if earlier acts should not have it.
3. Make it work in [`src/game/powers.ts`](../src/game/powers.ts). A power that fires now and then goes into `POWER_CASTS`. One that is always there gets its own function, called from `updatePowers`. Larger ones have a file of their own, like [`src/game/kegs.ts`](../src/game/kegs.ts).

It should not be a power nobody can pair: give it a part in an evolution as well.

Multiply sizes by `state.totals.area`. Hurt monsters with `damageEnemy` or `explode`, which take care of bonuses, critical hits and item effects, and pass a `source` so that the run log knows what did it.

## An evolution

1. Add the power's id to `EvolutionId`. An evolution goes by the name of the power it came from.
2. Add its partner and texts to [`src/data/evolutions.ts`](../src/data/evolutions.ts).
3. Put its effect in [`src/game/evolutions.ts`](../src/game/evolutions.ts), and call it where the power checks `state.evolutions`.

## A class

1. Add its id to `ClassId`.
2. Describe it in [`src/data/classes.ts`](../src/data/classes.ts), with its price and the power it begins with. That has to be part of an evolution. Give it a `firstAct` if its power only appears from a later act on.
3. Give it a stored name in `STORED_CLASS_NAMES` in [`src/save/bank.ts`](../src/save/bank.ts). It [can never change](saves.md).
4. Paint it in [`src/draw/hero-painters.ts`](../src/draw/hero-painters.ts). It has to look to the right: the game mirrors it for walking to the left. Stay away from the colors of monsters, so that the player is easy to find in a crowd.

Compare it with the others: `npm run measure -- classes`. [Balance](balance.md) says how sure the result is.

## An item effect

1. Add its id to `SpecialId`. It [can never change](saves.md), because players can keep items.
2. Describe it in `SPECIAL_EFFECTS` in [`src/data/items.ts`](../src/data/items.ts), with its strength on blue and on yellow items. Give it a `firstAct` if earlier acts should not have it.
3. Read `state.totals.<id>` where it should matter. It is the strength of the effect, or `undefined` if the player does not wear it.

## A curse or a boon

1. Add its id to `CurseId` or `BoonId`.
2. Describe it in [`src/data/routes.ts`](../src/data/routes.ts). A boon that only gives `bonuses` is done now.
3. For anything else, check `hasRouteEffect('<id>')` where it should matter.
4. If a boon would simply cancel a curse, add the pair to `CONFLICTING_BOONS`.

## A monster

1. Add its id to `HordeKind`.
2. Give it numbers in [`src/data/monsters.ts`](../src/data/monsters.ts). If it leaps, add its leap to `LEAP_TYPES` as well.
3. Paint it in [`src/draw/sprite-painters.ts`](../src/draw/sprite-painters.ts).
4. Let it appear in an act, in [`src/enemies/horde-mixes.ts`](../src/enemies/horde-mixes.ts). How large its groups are is in [`src/enemies/horde.ts`](../src/enemies/horde.ts).
5. If it does more than walk at the player, give it a file of its own like [`src/enemies/digger.ts`](../src/enemies/digger.ts), and call it from [`src/enemies/enemies.ts`](../src/enemies/enemies.ts).

## A yellow elite

1. Add its id to `YellowKind`, and follow the steps for a monster.
2. Give it health, speed, size and XP in the tables at the top of [`src/enemies/spawn.ts`](../src/enemies/spawn.ts), and a name for messages in `PACK_NAMES` in [`src/data/monsters.ts`](../src/data/monsters.ts).
3. Add it to `yellowElites` of the acts it lives in, in [`src/enemies/horde-mixes.ts`](../src/enemies/horde-mixes.ts), or to the `packs` of a wave.
4. Write its attack in a file of its own, like [`src/enemies/hauler.ts`](../src/enemies/hauler.ts), and name it on its tag in [`src/draw/labels.ts`](../src/draw/labels.ts).

## A place

1. Add its id to `MapTileId`.
2. Describe it in [`src/data/tiles.ts`](../src/data/tiles.ts): the width and bends of its path, its obstacles and its colors.
3. A new floor pattern also needs a painter in [`src/draw/tiles.ts`](../src/draw/tiles.ts).

4. If its floor does something, look at how the streams of the smelter work: [`src/world/streams.ts`](../src/world/streams.ts).
5. Add it to the `tiles` of an act in [`src/data/acts.ts`](../src/data/acts.ts).

The map tests pick up new places by themselves, and check that the player can always get through.

## An act

Describe it in [`src/data/acts.ts`](../src/data/acts.ts): its places and monsters, how many maps there are, after which one the camp comes, and how strong monsters are at its start. It opens once the boss of the act before it is defeated. Compare it with the others: `npm run measure -- maps`. Every map needs a row in `GATE_GUARDS` in [`src/data/monsters.ts`](../src/data/monsters.ts).

If the length changes, players reach the boss with a different build, so tune him again: `npm run measure -- bosses`. Adjust `createSampleBuild` in [`src/game/practice.ts`](../src/game/practice.ts) first, so that practice matches a real run.

## A permanent upgrade

1. Add its id to `UpgradeId`.
2. Describe it in [`src/data/upgrades.ts`](../src/data/upgrades.ts).
3. Give it a stored name in `STORED_UPGRADE_NAMES` in [`src/save/bank.ts`](../src/save/bank.ts). Choose well: it [can never change](saves.md).

Keep its last rank below what one won run brings back, because players cannot save up.

The upgrade screen has keys for ten upgrades, which are all in use. An eleventh needs a new way to choose it with the keyboard.

## A boss attack

1. Add its id to `BossAttackId`, and a name for each of its steps to `BossState` in [`src/types/entities.ts`](../src/types/entities.ts).
2. In the boss's file, [`src/enemies/bellringer.ts`](../src/enemies/bellringer.ts) or [`src/enemies/foreman.ts`](../src/enemies/foreman.ts), add how it begins to his attacks, and what happens in each state to `states` in his behavior.
3. Add it to the attacks he can pick in `startNextAttack`.
4. Mark where it will land. `fight.hazards` are drawn without any more work; anything else goes into [`src/draw/boss.ts`](../src/draw/boss.ts).

## A boss

1. Add its id to `BossId`.
2. Describe it in [`src/data/boss.ts`](../src/data/boss.ts), and give it to an act in [`src/data/acts.ts`](../src/data/acts.ts).
3. Give it a file with a `BossBehavior`, like [`src/enemies/foreman.ts`](../src/enemies/foreman.ts), and return it from `currentBehavior` in [`src/enemies/boss.ts`](../src/enemies/boss.ts).
4. Paint it in [`src/draw/sprite-painters.ts`](../src/draw/sprite-painters.ts), and give it a color in `BOSS_COLORS`.

## A wave of the last train

Add it to `WAVES` in [`src/data/waves.ts`](../src/data/waves.ts). Its place in the list decides how strong its monsters are: see `waveProgress` in [`src/tuning.ts`](../src/tuning.ts). To check the balance, let bots ride: `npm run simulate -- 40 '{"train": {"ridesTrain": true, "dodgeChance": 0.7}}'`.

For a new kind of twist, add its name to `TwistId` in [`src/types/ride.ts`](../src/types/ride.ts), write what it does in [`src/world/twists.ts`](../src/world/twists.ts), start it in `sendTwists` in [`src/game/ride.ts`](../src/game/ride.ts), and draw it in [`src/draw/train.ts`](../src/draw/train.ts) or [`src/draw/beside-train.ts`](../src/draw/beside-train.ts). `canStart` in `ride.ts` says what it cannot be combined with. Twists strictly take turns, so one that is never allowed to start would hold up the wave. Something that comes only once in a wave, like the second train or the fire, is an event: see `nextEvent` there.
