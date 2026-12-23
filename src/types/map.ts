/** Maps and everything that is part of them. */
import type { Circle, Point, Position } from './ids.ts';
import type { Pack } from './entities.ts';

export type ObstacleKind =
  | 'column'
  | 'grave'
  | 'crucible'
  | 'crystal'
  | 'stump'
  | 'fire'
  | 'stall'
  | 'log'
  | 'cart'
  | 'ore'
  | 'hole';
export type SceneryKind =
  'tree' | 'arch' | 'chimney' | 'crystal' | 'redtree' | 'timber' | 'stalagmite';

/** One piece of walkable ground: a line with rounded ends, `radius` wide on each side. */
export interface Capsule {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  radius: number;
}

export interface Obstacle extends Circle {
  kind: ObstacleKind;
  /** One of the boss arena's columns, which he can break. */
  isPillar?: boolean;
}

export interface Decoration extends Position {
  kind: SceneryKind | 'pad';
  scale: number;
}

export interface Shrine extends Position {
  /** How long the player has stood on it. */
  chargeSeconds: number;
  isUsed: boolean;
}

/** A place in the camp that does something when the player steps onto it. */
export interface Station extends Circle {
  kind: 'pool' | 'shop';
  isUsed?: boolean;
  isHeroInside?: boolean;
}

export interface Gate extends Position {
  /** Direction of the path here. */
  directionX: number;
  directionY: number;
  /** Direction across the path. */
  normalX: number;
  normalY: number;
  halfWidth: number;
  isOpen: boolean;
  isBossGate: boolean;
  /** 0 when it is sunk into the ground, and 1 when it is fully up. */
  raisedAmount: number;
  distanceAlongPath: number;
  /** Where its guards wait. */
  guardX: number;
  guardY: number;
  /** The first gate is 0. */
  index: number;
  guards?: Pack;
}

export interface GameMap {
  /** The corners of the path, and how far along it each one is. */
  corners: Point[];
  cornerDistances: number[];
  /** Length of the whole path. */
  length: number;
  exit: Point;
  ground: Capsule[];

  gates: Gate[];
  shrines: Shrine[];
  obstacles: Obstacle[];
  decorations: Decoration[];
  /** Only on the last map. */
  arena?: Circle;
  isCamp?: boolean;
  /** Only at the camp. */
  stations?: Station[];

  /** The corner of the grid over the map, and its size in cells. */
  gridX: number;
  gridY: number;
  columns: number;
  rows: number;
  /** For each cell: 1 if it can be walked on, not looking at gates. */
  walkable: Uint8Array;
  /** For each cell: the index of the gate that stands there, or -1. */
  gateInCell: Int8Array;
  /** For each cell: how many steps it is from the player, or -1 if there is no way. */
  stepsToHero: Int16Array;
  /** The cells with a way to the player, nearest first. Only `reachableCount` of them count. */
  reachableCells: Int32Array;
  reachableCount: number;
}
