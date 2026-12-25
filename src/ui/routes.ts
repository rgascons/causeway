/** Choosing the way to the next map. */
import type { Actions, MapTileId, Route } from '../types/index.ts';
import { keysOf, random } from '../core/utils.ts';
import { mapIndexOf } from '../data/acts.ts';
import { BOONS, CONFLICTING_BOONS, CURSES } from '../data/routes.ts';
import { TILESETS } from '../data/tiles.ts';
import { floorPatternOf } from '../draw/tiles.ts';
import { enterStage } from '../game/run.ts';
import { currentAct, state } from '../game/state.ts';
import { logEvent, secondsSince } from '../save/log.ts';
import { openDialog } from './dialog.ts';
import { cardKeysText, joinHtml } from './html.ts';

const ROUTE_COUNT = 3;

type FullRoute = Required<Route>;

/** A copy of the list in random order. */
function shuffle<T>(list: readonly T[]): T[] {
  return list
    .map((value) => ({ value, order: random() }))
    .sort((first, second) => first.order - second.order)
    .map(({ value }) => value);
}

/**
 * Different places, new ones first, and never the one just crossed. An act with too few of them
 * offers the same place more than once.
 */
function pickTiles(): MapTileId[] {
  const lastTile = state.visitedTiles.at(-1);
  const { tiles } = currentAct();
  const otherTiles = tiles.filter((id) => id !== lastTile);
  const candidates = otherTiles.length > 0 ? otherTiles : tiles;
  const newTiles = candidates.filter((id) => !state.visitedTiles.includes(id));
  const knownTiles = candidates.filter((id) => state.visitedTiles.includes(id));
  const sorted = [...shuffle(newTiles), ...shuffle(knownTiles)];
  return Array.from({ length: ROUTE_COUNT }, (_, index) => sorted[index % sorted.length]);
}

/** Every route has its own curse and boon, and no boon simply cancels its curse. */
function generateRoutes(): FullRoute[] {
  const tiles = pickTiles();
  const curses = shuffle(keysOf(CURSES));
  const boons = shuffle(keysOf(BOONS));
  return tiles.map((tile) => {
    const curse = curses.pop()!;
    const conflicts = CONFLICTING_BOONS[curse] ?? [];
    const boonIndex = boons.findIndex((boon) => !conflicts.includes(boon));
    const [boon] = boons.splice(boonIndex, 1);
    return { tile, curse, boon };
  });
}

function routeCardHtml({ tile, curse, boon }: FullRoute, key: number) {
  const tileset = TILESETS[tile];
  floorPatternOf(tileset); // painting the floor also makes its preview picture
  const background = tileset.previewUrl
    ? `url(${tileset.previewUrl}) 0 0/84px`
    : tileset.groutColor;
  return `
    <button class="card route" data-action="${key}">
      <i style="background:${background};border-color:${tileset.waterColors[0]}"></i>
      <strong>${tileset.name}</strong>
      <span>${tileset.description}</span>
      <div class="curse"><b>${CURSES[curse].name}</b><br>${CURSES[curse].description}</div>
      <div class="boon"><b>${BOONS[boon].name}</b><br>${BOONS[boon].description}</div>
    </button>`;
}

/** Offers three routes to the given stage, and enters it by the one that is chosen. */
export function openRouteChoice(stage: number) {
  const routes = generateRoutes();
  const openedAt = performance.now();
  const mapNumber = mapIndexOf(currentAct(), stage) + 1;
  const actions: Actions = {};
  routes.forEach((route, index) => {
    actions[index + 1] = () => {
      logEvent('route', {
        to: mapNumber,
        picked: route,
        offered: routes,
        secondsToChoose: secondsSince(openedAt),
      });
      enterStage(stage, route);
    };
  });
  openDialog(
    `<h2>Choose the way to map ${mapNumber}</h2>
    <div class="cards">${joinHtml(routes, (route, index) => routeCardHtml(route, index + 1))}</div>
    <p>
      The curse and the boon last for that map only. You have ${Math.ceil(state.hero.health)} of
      ${state.totals.maxHealth} health. ${cardKeysText(routes.length)}
    </p>`,
    actions,
  );
  state.routeOffers = routes;
}
