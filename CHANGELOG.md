# Changelog

Versions follow `GAME_VERSION` in `src/save/log.ts`, which is also in every run log.

## 19, unreleased

### Added

- An app for Android phones, made by `npm run build:android`. It has the whole game inside and works offline.
- Act 2, the mines. It opens once you have defeated the Drowned Bellringer, and you choose the act before every run. It has four maps with the camp after the second, and monsters start out tougher. It has four places: the old workings, the flooded shaft, the crystal cavern, and the smelter, where molten metal runs across the floor and burns monsters as well as you.
- Three classes from the mines: the Sapper begins with powder kegs, the Delver with pickaxes, and the Canary with the lantern. They cost 1,450 gold each once act 2 is open, and only play act 2 onwards.
- Three powers that only appear from act 2 on: powder kegs, pickaxes and the lantern. Each is the missing partner of a power that could not evolve before: Burning wake becomes Chain blast, Arc chain becomes Lightning rods, and Censer smoke becomes Will-o'-wisps.
- Beating the Foreman lets you keep one item when you lose a run, and begin the next one with it. Each item can be kept only once.
- Five item effects that are only found from act 2 on: Ruthless, Blastproof, Collapsing, Gilded and Plated.
- In act 2 you can carry five powers. Once you do, level-ups and the store only offer those. Until you have a pair that can evolve, one of the choices always makes one.
- The Foreman, the boss of the mines. He drills up out of the floor and leaves holes, charges, and calls down rocks, and the arena gets smaller with every phase. While his lamp burns, hardly anything hurts him. Let an ironclad blow up in its light to put it out, or lure his charge over one of his own holes. Ironclads are powder carriers in iron plates: only their own blast can kill them.
- A dodge carries you over a hole.
- On a website, progress is saved in the player's browser. The help screen says where progress goes, and visitors no longer read about logs of their runs or `npm start`.
- The last train, a first taste of what comes after act 2. It is a ride through eleven waves of monsters on moving wagons, with both bosses at the end, and for now only in practice. Sharp bends throw everything to one side, and monsters off the train. Low beams hit whoever does not dodge or step aside. In tunnels you only see what glows, and monsters drop from the ceiling. Once in some waves a second train docks beside you: its crew leaps across, and its cannon shells you until you cross over the planks and blow it up, which gives a level. In the ninth wave the last wagon burns and drops off, and the train stays shorter. After the fourth and the eighth wave the train stops at a station, where you choose a calm way that heals you, or a wild one with more trouble and two powers a wave. Every other wave gives an item for certain. Clearing a wave turns you into a magnet: everything on the ground flies to you, and then you choose a power and get some health back.
- The end of the line, a snowy turntable in the mountains where the Bellringer and the Foreman fight you together. Lure one into the other to stun them both and put out the lamp.
- Two new yellow elites:
  - The Hauler, in the mines and on the train. He throws a hook along a marked lane, pulls in whoever it catches, and swings at them. A dodge tears you free. If he misses, he is helpless for a moment, and then drags every ordinary monster in the way into one pile. A bend can leave him hanging over the edge, where he takes twice the damage.
  - The Twins, only on the train: one gold and one dark, tied together by a cord. They leap to both sides of you at once and pull it tight, so that it burns whoever stands on the line, and every second time they sweep it all around. In between they take turns to leap. They split their modifiers. When one falls, the other becomes furious, takes over both, and swings the loose end.
- Practice has buttons to fight the Foreman, and every class can be played there without buying it.
- Four monsters that only live in the mines:
  - Diggers tunnel towards you, where nothing can hit them, and burst out of the ground.
  - Shieldbearers block hits from the front. Get around them, or wear the shield down.
  - Lampkeepers protect every monster in their light.
  - Powder carriers leap at you and blow up where they land, which hurts monsters too. Kill one before that, and it only goes off with a small pop.
- For contributors: `npm run measure` compares classes, maps, bosses, powers, item effects and evolutions. `docs/balance.md` explains how to read it, `docs/decisions.md` why the game is the way it is, and `CLAUDE.md` where everything is.

### Changed

- The start screen is short: only the controls and the buttons. The rules are behind a "How to play" button, there and on the pause screen.
- On touch screens, menus no longer mention keys, and the start screen explains the touch controls.
- On touch screens the pause button is an icon beside the time. It is easier to hit, and takes less room.
- A closed gate says how to open it when you come near.
- Gold can no longer be saved up. What you have not spent when a new run begins is lost, and the game warns you before that.
- Practice earns no gold anymore, for the same reason.
- Permanent upgrades are final. The refund is gone, because it was a way to save up gold after all.

## 18

### Added

- The pause screen has a recipe panel that shows what each evolution needs, and how far you are.
- Practice has a busted build, with every power, every evolution and the best items. It earns no gold.
- The pause screen shows your stats: what level-ups, items, permanent upgrades and the boon add up to.

### Changed

- Practice is hidden, unless the address ends with `?practice`. So are the numbers for tuning at the end of a run.
- Powers can only evolve after you defeat the Drowned Bellringer in a full run. Practice fights do not count.
- An act has four maps instead of five: three, the camp, and one more that ends with the boss. How long an act is can now be set for each act.
- The Drowned Bellringer is more dangerous. He hits harder, moves faster and barely rests, attacks while his bells are still falling, slams at least twice in a row, and aims his orbs at you. Many more of the drowned join in, and his arena is 20% bigger. He has less health, and the gap in his shockwaves is wider.

- Second wind is hard to miss: the game slows down in a golden glow and says what happened. After that, the stats show it as used.
- The powers you choose at the start are numbered if Head start gives you more than one.
- Warnings on the ground show where a hit will come from: falling bells are teal, slams are red, and the small leaps of runners are faint.

### Fixed

- When the Bellringer falls in the middle of a slam or a charge, its warning goes with him.
- The safe gap in the Bellringer's shockwaves is always inside the arena. Near the edge it could point out over the water, where nobody can stand.

## 17

### Added

- Four classes, chosen before every run: Lamplighter, Reaper, Winterling and Ringer. Each begins with a different power that can evolve, and has its own look. The Lamplighter is free, and banked gold unlocks the others for good.

### Changed

- Frost pulse hits harder and fires more often, most of all at low ranks. It used to be too weak to begin a run with.
- Practice builds always improve the power of the chosen class.
- The class is part of the run log.

### Removed

- Saving in the database of a claude.ai page. The game is played with `npm start`, which keeps saves as files.

### Fixed

- Evolving a power counts as a reward when a run log measures the pace.

## 16

The game plays exactly as before.

### Fixed

- On the first visit, text no longer appears in the wrong font for a moment.

### Changed

- The code is now TypeScript, with readable names, small functions and comments throughout.
- Run logs use the same names as the code. Existing saves keep working.
- `npm run sim` is now `npm run simulate`, and its options have new names.

### Added

- Tests, lint rules, formatting, and automatic checks for pull requests.
- `npm run build`, for hosting the game as plain JavaScript.
- Guides to the architecture, the rules, adding content, and saves.

## 15

### Added

- Four evolutions: Comets, Reaper's wheel, Glass winter and Storm bells.
- Gold, upgrades and run logs are saved when the game is played with `npm start`.

### Changed

- The code is split into modules. It used to be a single page.

Earlier versions were prototypes and are not listed.
