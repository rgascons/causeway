# Working on Causeway

Causeway is an isometric roguelite with acts, hordes and elites, in strict TypeScript without libraries. Read this first. It says where things are, and how the maintainer likes to work.

## Where to look

| Question                                      | Read                                             |
| --------------------------------------------- | ------------------------------------------------ |
| How does the game work, by the rules?         | [docs/gameplay.md](docs/gameplay.md)             |
| Why is it this way? What is planned?          | [docs/decisions.md](docs/decisions.md)           |
| Is it too hard or too easy? How do I measure? | [docs/balance.md](docs/balance.md)               |
| How does the code fit together?               | [docs/architecture.md](docs/architecture.md)     |
| How do I add a monster, power, class or act?  | [docs/adding-content.md](docs/adding-content.md) |
| What is stored, and what can never change?    | [docs/saves.md](docs/saves.md)                   |
| What about the Android app and its key?       | [docs/android.md](docs/android.md)               |
| How should code look?                         | [CONTRIBUTING.md](CONTRIBUTING.md)               |

The design doc has the ideas and plans that are not built yet: <https://claude.ai/artifact/661irTxzGTBuPUcTmBdYci>. It is private to the maintainer. Without access, go by `docs/decisions.md`.

## Commands

```sh
npm start                    # the game, on http://localhost:8791
npm run check                # types, lint rules, formatting and tests: all have to pass
npm run measure              # lists what can be measured, such as classes, maps and bosses
npm run simulate -- 40 '{"mine": {"classId": "ringer", "act": 2}}'   # bots with your own setup
```

Add `?practice` to the address to start at a boss, at the camp or on the train.

## Before you call something done

1. Look at it in the running game, not only in tests. Check the size of a phone too, because that is where the game is often played.
2. If the difficulty could change, measure before and after, and say what you found in plain words.
3. Run `npm run check`.
4. Without being asked, update what your change makes out of date: `docs/`, `CHANGELOG.md`, the design doc if you can open it, and the results in `docs/balance.md`.
5. If something was decided, add it to `docs/decisions.md` with its reason.

## Working with the maintainer

- They have little time, so test things yourself and hand over something that works. Keep reports short, with the result first. A playful tone is welcome.
- Propose, then build. For a new idea, describe it with a recommendation first. Build in small steps that can be played.
- Work on a branch. Commit, merge and push only when asked.
- Playing is the real test. If a bot and the maintainer disagree about what is fun, the bot is wrong.

## Careful

- **They may be playing right now** on port 8791. For your own tests, use another port and another folder: `PORT=8799 SAVES=<temporary folder> npm start`. Never delete anything in `saves/`, and never write `saves/save/bank.json` while the game may be open, because the open page overwrites it. [Balance](docs/balance.md#gold-for-testing) says how to add gold.
- **Never let the Android build make a new key** if the app is already on someone's phone. Ask the maintainer for theirs. A new key means that updates cost players their progress.
- **This repository is public.** Keep personal details, saves and keys out of it.
