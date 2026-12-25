# Causeway

An isometric, act-based horde roguelite for the browser. Your attacks fire on their own; where you stand and when you move is up to you. Choose one of seven classes, cross four ruined maps, fight through the elites at every gate, evolve your powers, and beat the Drowned Bellringer. Then go down into the mines, where the Foreman is waiting.

Written in TypeScript and drawn on a plain canvas, with no libraries in the game itself.

![The player surrounded by a crowd of monsters and a yellow elite in the sunken church](docs/images/crowd.png)

## Playing

You need [Node.js](https://nodejs.org) 22.18 or newer. There is nothing to install or build:

```sh
npm start
```

Then open <http://localhost:8791>.

| Control                               | What it does                                                     |
| ------------------------------------- | ---------------------------------------------------------------- |
| WASD, arrow keys, or hold and drag    | Move                                                             |
| Space, or the button on touch screens | Dodge: nothing can hurt you during it, then it needs 2.5 seconds |
| P or Escape                           | Pause                                                            |
| M                                     | Turn the sound off or on                                         |

To practice without playing a whole run, open <http://localhost:8791/?practice>.

Gold you bring back from a run buys permanent upgrades. Your progress and a log of each run are kept as files in `saves/`, which git ignores. Copy that folder to back them up, or delete it to start over.

### On a website

`npm run build` makes `dist/`. Upload what is in it to any folder of a website, or show it inside a page:

```html
<iframe
  src="/causeway/"
  title="Causeway"
  width="960"
  height="600"
  allow="autoplay; fullscreen"
></iframe>
```

There, progress is saved in each visitor's browser. Nothing is sent to a server.

### On an Android phone

`npm run build:android` makes `android/causeway-<version>.apk`, which needs no internet to play. Copy it to a phone with Android 8 or newer and open it there. How to build it is explained in [docs/android.md](docs/android.md).

The rules are explained in [docs/gameplay.md](docs/gameplay.md).

![The boss fight against the Drowned Bellringer](docs/images/boss.png)

## Developing

```sh
npm install      # the compiler, linter and formatter; the game itself needs none of them
npm run check    # everything that has to pass before a change is merged
```

| Command                 | What it does                                                     |
| ----------------------- | ---------------------------------------------------------------- |
| `npm start`             | Runs the game on this computer. Reload the page to see a change. |
| `npm run check`         | Types, lint rules, formatting and tests                          |
| `npm test`              | Only the tests                                                   |
| `npm run format`        | Formats every file                                               |
| `npm run measure`       | Measures the balance: classes, maps, bosses, powers and more     |
| `npm run simulate`      | Lets bots play a setup of your own and prints how they did       |
| `npm run build`         | Makes `dist/`: plain JavaScript that any web host can serve      |
| `npm run build:android` | Makes the app for Android phones                                 |

### Where things are

| Folder          | What is in it                                                       |
| --------------- | ------------------------------------------------------------------- |
| `src/tuning.ts` | The numbers behind the difficulty, pace and prices                  |
| `src/data/`     | Names, texts and numbers of powers, items, monsters, maps and so on |
| `src/game/`     | The rules: a run, the player, damage, powers, evolutions, drops     |
| `src/enemies/`  | What monsters, elites and the boss do, and when they appear         |
| `src/world/`    | Building maps, finding the way, gates, shrines, fire and the camp   |
| `src/draw/`     | Everything on the canvas                                            |
| `src/ui/`       | Menus and everything around the canvas, styled by `css/style.css`   |
| `src/save/`     | Gold, permanent upgrades and run logs                               |
| `src/types/`    | What every object in the game is made of                            |
| `tools/`        | The local server, the build, the bot, and what it measures          |
| `android/`      | The Android app that shows the game                                 |
| `test/`         | The tests                                                           |

### Documentation

- [Architecture](docs/architecture.md): how the parts fit together, and what happens in one frame
- [Adding content](docs/adding-content.md): new powers, evolutions, items, monsters, maps and more
- [Balance](docs/balance.md): how we measure the difficulty, what we aim for, and the last results
- [Decisions](docs/decisions.md): why the game is the way it is, and what is planned
- [Saves](docs/saves.md): what is stored, and the promises that keep old saves working
- [Android](docs/android.md): building the app, and the key that signs it
- [Contributing](CONTRIBUTING.md): how to propose a change, and the code style
- [Changelog](CHANGELOG.md)

## License

[MIT](LICENSE). The fonts, [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans) and [Grenze Gotisch](https://fonts.google.com/specimen/Grenze+Gotisch), are loaded from Google Fonts and have their own open license.
