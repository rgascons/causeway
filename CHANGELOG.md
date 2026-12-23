# Changelog

Versions follow `GAME_VERSION` in `src/save/log.ts`, which is also in every run log.

## 16, unreleased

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
