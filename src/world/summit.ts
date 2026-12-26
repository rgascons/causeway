/** The end of the line: a snowy turntable in the mountains, where both bosses wait. */
import type { GameMap } from '../types/index.ts';
import { TILESETS } from '../data/tiles.ts';
import { createEmptyMap, layGrid, placeDecorations } from './map.ts';

export const SUMMIT_RADIUS = 500;

/** A round floor without a way in or out, with its middle at the origin. */
export function createSummitMap(): GameMap {
  const map = createEmptyMap(
    [
      [0, 1],
      [0, 0],
    ],
    SUMMIT_RADIUS,
  );
  map.arena = { x: 0, y: 0, radius: SUMMIT_RADIUS };
  layGrid(map);
  placeDecorations(map, TILESETS.summit);
  return map;
}
