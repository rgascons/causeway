/** Everything that moves or happens on a map. */
import type { LeapType, MonsterLeapType } from './data.ts';
import type {
  BossAttackId,
  BossId,
  Circle,
  EliteKind,
  HordeKind,
  ModifierId,
  Point,
  Position,
  YellowKind,
} from './ids.ts';
import type { Capsule, Gate, Obstacle } from './map.ts';
import type { Item } from './run.ts';

// ---------- the player ----------

export interface Hero extends Position {
  health: number;
  /** Seconds during which nothing can hurt the player. */
  invulnerableSeconds: number;
  slowSeconds: number;
  /** 1 to the right, and -1 to the left. */
  facing: number;
  /** Drives the walking animation. */
  walkCycle: number;

  /** Seconds left of the current dodge, and its direction. */
  dashSeconds: number;
  dashX: number;
  dashY: number;
  dodgesReady: number;
  /** Seconds until the next dodge is back, and how long that takes in full. */
  dodgeCooldown: number;
  dodgeCooldownTotal: number;
  /** Whether the current dodge has already avoided something. */
  hasDodgedHit: boolean;

  /** The last direction pressed. */
  lastInputX?: number;
  lastInputY?: number;
  previousX?: number;
  previousY?: number;
  velocityX: number;
  velocityY: number;
  /** When burning ground may hurt the player again. */
  nextFireHitAt: number;
  lastGround?: Capsule;
}

// ---------- monsters ----------

export interface Leap<T extends LeapType = LeapType> extends Position {
  type: T;
  phase: 'windUp' | 'air';
  /** Seconds left of this phase. */
  secondsLeft: number;
  /** Seconds the whole leap takes. */
  totalSeconds: number;
  velocityX: number;
  velocityY: number;
  /** How many more leaps follow this one. */
  leapsLeft: number;
  /** Only for the boss: the direction of the shockwave's safe gap. */
  gapAngle?: number;
}

/** The hook of a Hauler, from the moment he aims until it is back. */
export interface Hook extends Position {
  phase:
    | 'aim'
    | 'fly'
    /** Pulling the player in, and then hitting them. */
    | 'reel'
    | 'swing'
    /** In the floor after a miss, and then on its way back. */
    | 'stuck'
    | 'return';
  /** Seconds left of this phase, if it has an end. */
  secondsLeft: number;
  directionX: number;
  directionY: number;
  /** How far ahead of the player he aims. */
  leadSeconds: number;
  /** Monsters that it drags along on its way back. */
  caught: Enemy[];
}

/** What ties the Twins together. Both of them have the same one. */
export interface Cord {
  /** The one that moves it: the first of them, or whoever is left. */
  owner: EliteEnemy;
  phase:
    | 'slack'
    /** The line is marked, they leap to both ends of it, and then the cord burns. */
    | 'pull'
    | 'burn'
    /** Getting ready to run around the middle, and then doing it. */
    | 'brace'
    | 'spin'
    /** Only for the last of them: swinging the loose end. */
    | 'windUp'
    | 'lash';
  /** Seconds left of this phase. While it is slack, until they use it again. */
  secondsLeft: number;
  /** Every second time they also run around with it. */
  useCount: number;
  /** The circle they run around, where its owner is on it, and which way they go: 1 or -1. */
  centerX: number;
  centerY: number;
  reach: number;
  angle: number;
  turn: number;
  nextHitAt: number;
}

/** Elites that were sent together. Their loot comes when the last one dies. */
export interface Pack {
  kind: EliteKind;
  /** What kind of yellow elite it is, if it is one. */
  yellowKind?: YellowKind;
  modifiers: ModifierId[];
  aliveCount: number;
  /** The gate it guards. */
  gate?: Gate;
  goldMultiplier?: number;
  source: 'gate' | 'shrine' | 'roam';
  dropsRareItems: boolean;
  alwaysDropsItem?: boolean;
  /** When the fight began. */
  startedAt?: number;
  /** The one whose name tag is shown. */
  leader?: Enemy;
}

export interface PackOptions {
  /** Whatever the luck. */
  alwaysDropsItem?: boolean;
  /** Instead of a random one of the act. */
  yellowKind?: YellowKind;
  modifierCount?: number;
  isAsleep?: boolean;
  gate?: Gate;
  goldMultiplier?: number;
  dropsRareItems?: boolean;
  /** Replaces the health scale of the current point in the run. */
  healthLevel?: number;
}

export interface Shield {
  /** The direction it is held in. */
  angle: number;
  /** 1 when it is new. It breaks at 0. */
  strength: number;
}

/** What all monsters have. Seconds count down; the moments are on the run's clock. */
export interface EnemyBase extends Position {
  health: number;
  maxHealth: number;
  speed: number;
  damage: number;
  radius: number;
  xp: number;
  /** Size on screen, compared to an ordinary monster of its kind. */
  scale: number;
  /** Drives the walking animation. */
  walkCycle: number;
  knockbackX: number;
  knockbackY: number;
  isAsleep?: boolean;
  isDead?: boolean;
  /** Rose from the water, and is not part of the map's own horde. */
  isDrowned?: boolean;
  leap?: Leap<MonsterLeapType> | null;
  /** Under the ground, where nothing can hit it. */
  isBuried?: boolean;
  shield?: Shield;
  /** Only for powder carriers: clad in iron, so that only its own blast can kill it. */
  isIronclad?: boolean;
  /** Only for powder carriers: whether it reached the player, and so blows up for real. */
  hasLandedLeap?: boolean;
  /** Only for Haulers: the hook while it is in use. */
  hook?: Hook | null;
  /** Only for Haulers: hangs over the edge of the train until then, and takes more damage. */
  hangingUntil?: number;
  /** Close to a lampkeeper, and so hard to hurt. */
  isInLamplight?: boolean;

  /** Until it may hurt the player by touching them again. */
  contactCooldown: number;
  /** Until its next leap or orb. Unset until it has woken up. */
  abilityCooldown?: number;
  slowSeconds: number;
  stunSeconds: number;
  castSeconds: number;
  /** Shows white for a moment after being hit. */
  flashSeconds: number;
  burnSeconds: number;
  burnTickCooldown: number;
  /** Damage of each tick. */
  burnDamage: number;

  nextScytheHitAt: number;
  nextFireHitAt: number;
  /** Smoke makes its hits weaker until then. */
  weakenedUntil: number;
  frozenUntil: number;

  lastGround?: Capsule;
}

export interface HordeEnemy extends EnemyBase {
  kind: HordeKind;
  isBoss?: undefined;
  elite?: undefined;
  pack?: undefined;
  modifiers?: undefined;
}

export interface EliteEnemy extends EnemyBase {
  kind: HordeKind;
  isBoss?: undefined;
  elite: EliteKind;
  pack: Pack;
  modifiers: ModifierId[];
  freezeCooldown: number;
  blinkCooldown: number;
  fireTrailCooldown: number;
  /** How many more times it can call for help. */
  reinforcementCalls?: number;
  /** Only for twins: the other one, and whether that one has fallen. */
  twin?: EliteEnemy;
  cord?: Cord;
  isFurious?: boolean;
  /** One of them is dark, so that they look like a pair and not like the same one twice. */
  isDarkTwin?: boolean;
}

export interface BossEnemy extends Omit<EnemyBase, 'leap'> {
  kind: 'boss';
  isBoss: true;
  elite?: undefined;
  pack?: undefined;
  modifiers?: undefined;
  leap?: Leap | null;
  /** The fight he belongs to. There can be two bosses at once. */
  fight: BossFight;
}

export type Enemy = HordeEnemy | EliteEnemy | BossEnemy;

// ---------- the boss fight ----------

/** What the boss is doing. See enemies/bellringer.ts and enemies/foreman.ts. */
export type BossState =
  /** He has not landed yet. */
  | 'fall'
  | 'walk'
  /** Unable to move after an attack, or after running into a column. */
  | 'stuck'
  | 'crash'
  /** Calling the drowned at the start of a phase. */
  | 'call'
  | 'slam'
  /** Aiming a charge, and then charging. */
  | 'aim'
  | 'charge'
  /** Ringing for falling bells. */
  | 'ring'
  | 'orbs'
  /** Appearing beside the player, and then bursting with frost. */
  | 'blink'
  | 'frost'
  /** Under the ground, coming out of it, and calling down rocks. */
  | 'tunnel'
  | 'burst'
  | 'rocks';

export interface Shockwave extends Circle {
  speed: number;
  delaySeconds: number;
  /** The direction of its safe gap, and half its width in radians. */
  gapAngle: number;
  gapHalfWidth: number;
  hasHit?: boolean;
}

/** A marked spot that something is about to land on. */
export interface Hazard extends Circle {
  secondsLeft: number;
  /** Seconds it is marked for. It is not shown while more than this is left. */
  totalSeconds: number;
  damage: number;
  /** What the run log calls it. */
  name: string;
  /** What falls onto it. Nothing if this is unset. */
  kind?: 'bell' | 'rock';
}

export interface BossFight {
  id: BossId;
  /** The fight against the other boss, if two came together. */
  partner: BossFight | null;
  /** 0, 1 or 2. */
  phase: number;
  state: BossState;
  stateSeconds: number;
  startedAt: number;
  endedAt: number;
  isWon: boolean;
  /** Set once he has landed. */
  boss?: BossEnemy;

  /** Attacks still to come before the bag is filled again. */
  attackBag: BossAttackId[];
  lastAttack: BossAttackId | null;
  /** How often the current attack still happens. */
  repeatsLeft: number;
  shockwaves: Shockwave[];
  hazards: Hazard[];
  reinforcementCooldown: number;
  /** Where he drops in. */
  landingPlace: Position;
  /** Where the next ring of orbs begins. */
  orbAngle: number;
  /** The direction he is about to charge in. */
  chargeAngle: number | null;
  hasChargeHit: boolean;

  /** Seconds until his lamp burns again: 0 when it does, and null if he has none. */
  lampOffSeconds: number | null;
  /** Until another powder carrier comes, if his lamp burns and there is none left. */
  carrierCooldown: number;
  /** The outer ring of the floor, about to fall. `radius` is how far it reaches until then. */
  collapse: { secondsLeft: number; totalSeconds: number; radius: number } | null;
  /** The hole he is stuck in. */
  trap: Obstacle | null;
}

// ---------- things in flight and on the ground ----------

export interface Shot extends Position {
  velocityX: number;
  velocityY: number;
  secondsLeft: number;
  damage: number;
  /** How many more enemies it can pass through. */
  pierceLeft: number;
  alreadyHit: Set<Enemy>;
  /** If set, it splits on its first hit, and each part does this share of its damage. */
  forkDamage?: number;
  /** If set, it leaves fire behind; this counts the distance since the last patch. */
  distanceSinceFire?: number;
  isIceShard?: boolean;
  /** What the run log calls it. */
  source?: string;
}

/** A powder keg the player left behind. */
export interface Keg extends Position {
  /** Until it can go off. */
  armingSeconds: number;
  secondsLeft: number;
}

export interface Pickaxe extends Position {
  velocityX: number;
  velocityY: number;
  phase: 'out' | 'stuck' | 'back' | 'caught';
  /** Seconds left of flying out, or of being stuck. */
  secondsLeft: number;
  damage: number;
  /** Everyone it has hit since it last turned around. */
  alreadyHit: Set<Enemy>;
}

/** A cloud that hunts on its own. */
export interface Wisp extends Position {
  hitCooldown: number;
}

export interface Orb extends Position {
  velocityX: number;
  velocityY: number;
  secondsLeft: number;
  damage: number;
  /** What the run log calls it. */
  name?: string;
  shooter?: Enemy;
}

export interface FirePatch extends Circle {
  secondsLeft: number;
  /** The player's own fire hurts monsters, and all other fire hurts the player. */
  isFriendly: boolean;
  damage?: number;
  tickCooldown?: number;
  /** What the run log calls it. */
  source?: string;
}

/** A blink, a freezing burst or a blast of powder that is about to happen. */
export interface Telegraph extends Circle {
  kind: 'frost' | 'blink' | 'powder';
  enemy: Enemy;
  secondsLeft: number;
  totalSeconds: number;
}

export interface DelayedAction {
  secondsLeft: number;
  run: () => void;
}

export type DropContents =
  { kind: 'xp' | 'gold' | 'heal'; amount: number } | { kind: 'item'; item: Item };

export type Drop = DropContents &
  Position & {
    velocityX: number;
    velocityY: number;
    /** Seconds since it fell. */
    age: number;
    lastGround?: Capsule;
    /** Flying to the player. */
    isPulled?: boolean;
    /** After a wave of the train: when it takes off, and how high it flies. */
    takeOffSeconds?: number;
    height?: number;
    isCollected?: boolean;
  };

// ---------- things that only look nice ----------

interface TimedEffect {
  secondsLeft: number;
  totalSeconds: number;
}

export interface RingEffect extends Circle, TimedEffect {
  kind: 'ring';
  color: string;
  isFilled: boolean;
}

export interface BellEffect extends Circle, TimedEffect {
  kind: 'bell';
}

/** A fading copy of the player, left behind by a dodge. */
export interface GhostEffect extends Position, TimedEffect {
  kind: 'ghost';
  isFacingLeft: boolean;
}

export interface ArcEffect extends TimedEffect {
  kind: 'arc';
  points: Point[];
}

export interface ParticleEffect extends Position {
  kind: 'particle';
  height: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  secondsLeft: number;
  color: string;
}

export type Effect = RingEffect | BellEffect | GhostEffect | ArcEffect | ParticleEffect;

/** A number or word that floats up. */
export interface FloatingText extends Position {
  height: number;
  text: string | number;
  secondsLeft: number;
  isCritical?: boolean;
  isHealing?: boolean;
  /** Most of the hit was lost in the light of a lampkeeper. */
  isWeak?: boolean;
}

/** How a hit on an enemy behaves. */
export interface HitOptions {
  /** What the run log calls it. */
  source?: string;
  /** Cannot be critical, and triggers no item effects. */
  isRaw?: boolean;
  /** The damage already includes the player's bonuses. */
  ignoresBonuses?: boolean;
  /** Where it comes from. Shields can only block hits that come from somewhere. */
  origin?: Position;
  knockbackX?: number;
  knockbackY?: number;
  /** Only for explosions: how hard they push things away, and how long they stun. */
  pushForce?: number;
  stunSeconds?: number;
}
