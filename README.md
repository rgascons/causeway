# Causeway

An isometric, act-based horde roguelite for the browser. Plain JavaScript and canvas: no libraries and no build step.

- **Play locally:** `npm start`, then open http://localhost:8791. Opening `index.html` directly won't work, because browsers only load separate script files from a server.
- **Saves:** played locally, your gold, upgrades and run logs are files in `saves/`, which git ignores. They are separate from your online save. Copy that folder to back them up, or delete it to start over.
- **Check the balance:** `npm run sim` has bots play a few setups and prints how they did. Options are listed at the top of `tools/bot.mjs`.
- **Play online:** https://claude.ai/artifact/TMP41svAV3oFEUdabXwXos
- **Design doc:** https://claude.ai/artifact/661irTxzGTBuPUcTmBdYci

## Where things are

| To change... | Look in |
| --- | --- |
| Difficulty, speeds, prices | `js/tuning.js` |
| Names, texts and numbers of powers, evolutions, items, curses, tilesets | `js/data/` |
| What powers do | `js/casting.js`, and `js/evolutions.js` once evolved |
| Monsters: spawning, movement, attacks, the boss | `js/enemies/` |
| Damage, dodging, drops | `js/combat.js`, `js/hero.js`, `js/loot.js` |
| Map layout, gates, shrines, fire | `js/world/` |
| Menus and what is on screen | `js/ui/` and `css/style.css` |
| How it looks | `js/draw/` |
| Permanent upgrades and saved gold | `js/bank.js` |

`js/step.js` is the best place to start reading: it runs 60 times a second and calls everything else in order. The current run lives in one object, `S`, from `js/state.js`.

## Adding things

- **A power:** describe it in `js/data/powers.js`, then add what it does to `CAST` in `js/casting.js`.
- **An evolution:** add its recipe to `js/data/evolutions.js`, then its effect to `js/evolutions.js`.
- **A tileset:** add it to `js/data/tiles.js`. A new floor pattern also needs a few lines in `js/draw/tiles.js`.
- **A release:** raise `VERSION` in `js/log.js`, so run logs show which version was played.
