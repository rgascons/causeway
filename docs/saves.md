# Saves

The game stores small documents by path, through the `Store` interface in [`src/types/saves.ts`](../src/types/saves.ts). Where they end up depends on where the game runs:

| Where                                         | Store                                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `npm start`                                   | Files in `saves/`, written by the local server                                      |
| A website                                     | The player's own browser, in `localStorage` under names that start with `causeway:` |
| The Android app                               | The app's own storage on the phone, in the same way as on a website                 |
| A website, but the browser blocks its storage | None. Progress lasts until the page is closed, and the game says so                 |

[`src/save/store.ts`](../src/save/store.ts) picks the store when the page loads.

On a website nothing is sent anywhere. Players keep their progress as long as they use the same browser and do not clear its data. If the game is shown inside a page of another domain, browsers keep separate progress for it there.

## The bank: `save/bank`

```json
{
  "gold": 1200,
  "up": { "dmg": 2, "hp": 1 },
  "classes": ["reaper"],
  "acts": 1,
  "got": "",
  "at": 1766440000000
}
```

| Field     | What it is                                                                              |
| --------- | --------------------------------------------------------------------------------------- |
| `gold`    | Gold that can still be spent. It becomes 0 when a full run begins                       |
| `up`      | The rank of each permanent upgrade, by its stored name                                  |
| `classes` | The classes that were unlocked, by stored name. Missing in saves from before version 17 |
| `acts`    | The highest act whose boss was defeated. Missing in saves from before version 18        |
| `kept`    | The item kept for the next run, if there is one                                         |
| `got`     | The id of the last payment collected from `save/owed`                                   |
| `at`      | When it was saved, in milliseconds                                                      |

**These names never change.** Players' progress is stored under them. The code uses longer names, and `STORED_UPGRADE_NAMES` and `STORED_CLASS_NAMES` in [`src/save/bank.ts`](../src/save/bank.ts) translate between the two.

A kept item is stored just as the game uses it, so the ids of slots, bonuses and item effects in [`src/types/ids.ts`](../src/types/ids.ts) can never change either. An item the game does not recognize is left out.

Two rules protect a player's progress:

- The bank is never written before it has been read. If it cannot be read, the game keeps trying and nothing can be bought.
- The local server writes a new file first and then swaps it in, and refuses to serve a damaged one. A crash or a broken file can never turn into an empty save.

## Payments: `save/owed`

Whoever runs the game can leave gold for a player here, for example after a change of prices: `{ "id": "refund-1", "gold": 300 }`. It is added once per `id`.

## Run logs: `runs/<id>`

Only the local server keeps these. Each run is saved every half minute and when it ends, to judge balance from real play. The document has a few fields to search by, such as `result`, `lvl` and `secs`, and the whole log as JSON text in `log`. Its shape is `RunRecord` in [`src/types/saves.ts`](../src/types/saves.ts).

The game never reads run logs, so their shape may change. Raise `GAME_VERSION` in [`src/save/log.ts`](../src/save/log.ts) when it does, and with every release.
