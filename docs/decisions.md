# Decisions

Why the game is the way it is. Each entry says what was decided and the reason, so that nobody has to find out twice. How things work is in [How the game works](gameplay.md), and the numbers behind the difficulty are in [Balance](balance.md).

Add a line when something is decided, and change it when the decision changes. "Maintainer" is the person who designs the game and has the last word.

## What the game should feel like

- **Frantic, with real danger.** Many monsters, big slams, and attacks that make the player move. Fights that only take long are dull.
- **Threat, not health.** Yellow elites once had so much health that they were a slog. Now they are quick to kill and hard to ignore. This goes for every new monster.
- **Two things set it apart from other horde survivors:** maps to travel through instead of one arena, and packs of elites that carry the loot.
- **Everything is original.** Other games may inspire an idea, but names, places and characters are our own.

## Acts and maps

- **An act has a map between its camp and its boss.** Healing right before the boss would be a free pass.
- **Every act can have its own number of maps.** Act 1 has its camp after the third of four maps, act 2 after the second.
- **Act 1 tests dodging, act 2 tests where you stand and what you kill first.** A new act should ask for something new.
- **A new act brings visible change.** The classes from the mines have bodies of their own, because "we're in a new act and that should mean something".
- **New powers and item effects begin with their act.** Act 1 keeps its own seven powers, so it stays as it is while the game grows.
- **Between acts 2 and 3 comes the last train,** a short ride with waves of monsters. It is a change of pace, and it brings the next kind of upgrade before act 3 needs it.
- **Act 3 is in the mountains.**

## Elites

- **Act 1 only has the yellow brute.** Later places add yellow elites that ask for something else than dodging leaps: the Hauler brings the player to him, and the Twins make the space between them dangerous.
- **Those who come as a pair have to act as one.** When the Twins only took turns to leap, they felt like two separate monsters. The cord and their shared leap are there to change that.
- **Nobody waits for the player to make a mistake.** The Twins first used their cord only when someone walked between them, which almost never happened. Now they leap to both sides themselves.

## The last train

- **Every other wave gives an item for certain, and not every wave.** With only luck, a ride could end with a single item. The maintainer chose the careful amount, so that finding more is still exciting.
- **It stops where the player has to choose.** The calm way helps those who are hurt, and the wild way pays with powers, so both are right at times.
- **The second train is a place, not a delivery.** At first it came several times a wave, dropped its monsters and left, and did not add much. Now it comes once, stays, and gives a reason to cross over.
- **The dark hides monsters, but never an attack.** Whatever is about to land is always lit.
- **The end of a wave is a reward to watch.** Loot used to be handed over unseen, and it looked as if it was lost. Now it all flies to the player at once, for the chaos and the feeling of power.

- **The train gets shorter, and stays shorter.** The fire is a surprise once, but less floor changes every wave after it.
- **It ends with both bosses at once.** The player knows each of them, so the new part is how they get in each other's way. Luring one into the other is the best move, and nobody has to explain it twice.

## Bosses

- **Dangerous, not tanky.** A boss is a challenge because of what he does. Permanent upgrades may make him easy later.
- **He shows it from his first phase.** When only the later phases got harder, he "felt the same", because that is where players notice it first.
- **Every attack has an answer:** a gap, a column, a dodge, or a trap for him.
- **The Foreman takes 1% of the damage while his lamp burns.** With less protection, strong builds ignored the lamp, and the fight lost its point.
- **Only their own blast kills ironclads.** Players killed ordinary powder carriers before they could put the lamp out.
- **Powder carriers leap before they blow up.** When they only exploded on death, they cleared the map for the player.

## Powers and classes

- **Evolutions unlock with the first boss.** They come as a surprise, so the game does not mention them before that.
- **Five powers at most, from act 2 on.** There are ten to choose from by then, and a limit makes each new one a choice. It also made evolutions rarer, so one of the choices always completes a pair until the player has one.
- **Classes differ only in their first power and their looks.** They all share one pool of powers.
- **Classes need not be equally strong.** Later and pricier ones may be better. Only fix a class that is too weak to be fun, and never weaken one to match the others.
- **Classes from act 2 cannot play act 1.** Their powers do not exist there. Earlier acts may get harder one day, probably after act 3.

## Gold, upgrades and unlocks

- **Gold cannot be saved up.** What is left when a new run begins is lost, there are no refunds, and practice pays nothing. Players should go further in a run, not end runs early to farm. No upgrade rank may cost more than a good run brings back.
- **Dying costs half the gold.**
- **An item can be kept only once,** and only after beating the Foreman in a full run. Otherwise one good item would stay forever.
- **Only full runs unlock anything.**
- **A new class never means repeating a grind.** Whatever is unlocked counts for all classes.

## Decided, but not built yet

- **Keepsakes:** permanent passives that change the rules instead of raising numbers. A player brings three into a run. Upgrades run out around the end of act 2, and more of the same would be dull.
- **Tickets unlock keepsakes, and gold improves them.** Each class earns one ticket per station of the train, once, so there is nothing to farm. There are always more tickets than needed: any four classes that finish the train unlock the first twelve keepsakes.
- **Two difficulties.** The harder one opens after act 4.

## Still open

- May someone who wins a run keep an item too?
- Should a route's curse and boon last one map, or the rest of the run?

## How it is built

- **No libraries in the game, and no build step while developing.** Anyone can read what runs.
- **Bots judge the difficulty before people do.** They are cheap and patient, but they do not play like people. [Balance](balance.md) explains how to read them.
- **Stored names never change,** so that no update costs anyone their progress. See [Saves](saves.md).
