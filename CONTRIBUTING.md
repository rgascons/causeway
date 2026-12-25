# Contributing

Thanks for helping! Bug reports, balance feedback and code are all welcome.

## Reporting a bug or an idea

Open an issue. For a bug, say what you did, what happened, and what you expected. If it happened during a run you played with `npm start`, the newest file in `saves/runs/` helps a lot.

## Changing the code

1. Install [Node.js](https://nodejs.org) 22.18 or newer, and run `npm install`.
2. Make your change. [Architecture](docs/architecture.md) shows how the parts fit together, and [Adding content](docs/adding-content.md) has a recipe for most new things.
3. Play it with `npm start`.
4. Add a test if you changed a rule or fixed a bug.
5. Run `npm run check`. The same checks run on every pull request.
6. Add a line to the [changelog](CHANGELOG.md) if players or contributors would notice.

If balance could change, run the right `npm run measure` before and after, and include both results in the pull request. [Balance](docs/balance.md) says which one, and how to read it. Bots do not play like people, so compare the results with each other and not with your own runs.

If your change goes against a [decision](docs/decisions.md), or needs a new one, say so in the pull request.

## Code style

Prettier decides the formatting (`npm run format`), and ESLint checks what it can. What they cannot check:

- **Say what things are.** `secondsLeft` and not `t`, `damageEnemy` and not `hit`. The only short names are `x`, `y` and `z`.
- **Put the unit in the name** where it is not obvious: `Seconds`, `Percent`, `Distance`.
- **Name yes-or-no values as questions:** `isOpen`, `hasEvolved`, `canBuy`.
- **One step at a time.** If a line needs a second look, give its parts names.
- **Small functions** that do what their name says. When one grows sections, split it.
- **No unexplained numbers.** Numbers that matter for balance belong in `src/tuning.ts` or `src/data/`. Others get a named constant, unless they only place a few pixels.
- **Comments say why,** or what the reader cannot see. Everything exported gets a short one, unless its name already says it all.

## Two promises

- **Old saves keep working.** Read [Saves](docs/saves.md) before touching `src/save/`.
- **No libraries in the game.** Tools for developing are fine.
