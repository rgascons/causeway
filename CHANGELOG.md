# Changelog

Versions follow `GAME_VERSION` in `src/save/log.ts`, which is also in every run log.

## 18, unreleased

### Added

- The pause screen has a recipe panel that shows what each evolution needs, and how far you are.

### Changed

- Powers can only evolve after you defeat the Drowned Bellringer in a full run. Practice fights do not count.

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
