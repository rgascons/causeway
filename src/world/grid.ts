/** The grid laid over each map, used to look up what is walkable and how far the player is. */
import type { GameMap, Point } from '../types/index.ts';
import { state } from '../game/state.ts';

/** Width and height of a cell in map units. */
export const CELL_SIZE = 50;

/** The grid cell at a point of the current map, or -1 outside the grid. */
export function cellAt(x: number, y: number) {
  const { gridX, gridY, columns, rows } = state.map;
  const column = Math.floor((x - gridX) / CELL_SIZE);
  const row = Math.floor((y - gridY) / CELL_SIZE);
  const isInside = column >= 0 && row >= 0 && column < columns && row < rows;
  return isInside ? row * columns + column : -1;
}

/** The point in the middle of a cell. */
export function cellCenter(map: GameMap, cell: number): Point {
  const column = cell % map.columns;
  const row = Math.floor(cell / map.columns);
  return [map.gridX + (column + 0.5) * CELL_SIZE, map.gridY + (row + 0.5) * CELL_SIZE];
}

/** Whether a cell of the current map can be walked on now. A closed gate blocks its cells. */
export function isCellOpen(cell: number) {
  const { walkable, gateInCell, gates } = state.map;
  if (cell < 0 || !walkable[cell]) {
    return false;
  }
  const gateIndex = gateInCell[cell];
  return gateIndex < 0 || gates[gateIndex].isOpen;
}
