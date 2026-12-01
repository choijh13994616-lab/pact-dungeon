import type { HeldId } from '../data/items';
import type { Stat, Status } from '../data/cards';
import { species, type SpeciesDef } from '../data/species';
import type { Elem } from '../data/types';

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFF_INFO: Record<Difficulty, { name: string; mult: number; penalties: number; score: number }> = {
  easy:   { name: '쉬움',   mult: 0.85, penalties: 0, score: 0.7 },
  normal: { name: '보통',   mult: 1.0,  penalties: 1, score: 1.0 },
  hard:   { name: '어려움', mult: 1.12, penalties: 2, score: 1.5 },
};

export const FLOORS = 10;
export const PARTY_MAX = 3;
export const HAND_MAX = 5;

export interface Mon {
  uid: number;
  sp: string;
  hp: number;
  held: HeldId | null;
  wins: number;
}

export interface DeckCard { uid: number; id: string; plus: boolean }

export type RoomKind = 'battle' | 'elite' | 'rest' | 'treasure' | 'shop' | 'event' | 'boss';

export interface Door { kind: RoomKind; seed: number }

export type Phase =
  | { t: 'doors' }
  | { t: 'battle' }
  | { t: 'reward'; gold: number; cards: DeckCard[]; held: HeldId[]; stone: boolean; recruits: number[] }
  | { t: 'recruit' }
  | { t: 'rest'; done: boolean }
  | { t: 'treasure'; held: HeldId[]; gold: number; taken: boolean }
  | { t: 'shop'; stock: ShopItem[] }
  | { t: 'event'; id: string; resolved: string | null }
  | { t: 'over'; victory: boolean };

export type ShopItem =
  | { k: 'card'; card: DeckCard; price: number; sold: boolean }
  | { k: 'held'; id: HeldId; price: number; sold: boolean }
  | { k: 'stone'; price: number; sold: boolean }
  | { k: 'remove'; price: number; sold: boolean }
  | { k: 'heal'; price: number; sold: boolean };

export interface RunStats {
  battles: number; elites: number; bossBeaten: boolean;
  damage: number; captured: string[]; evolved: string[];
  faints: number; turns: number;
}

export interface Run {
  v: 1;
  seed: string;
  daily: boolean;
  rng: number;
  difficulty: Difficulty;
  ascension: number;
  floor: number;
  party: Mon[];
  deck: DeckCard[];
  gold: number;
  stones: number;
  heldBag: HeldId[];
  doors: Door[];
  room: RoomKind | null;
  phase: Phase;
  battle: BattleState | null;
  /** 계약에 성공했지만 파티가 꽉 차서 자리를 기다리는 몬스터 */
  pending: Mon[];
  nextUid: number;
  stats: RunStats;
  bossId: string;
  startedAt: number;
  endedAt?: number;
}

// ───────── 전투 상태 ─────────

export type Stages = Record<Stat, number>;

export interface Fighter {
  id: string;          // a0..a2 / e0..e2
  side: 'ally' | 'enemy';
  sp: string;
  hp: number;
  maxHp: number;
  /** 적 능력치 배율 (층, 난이도) */
  mult: number;
  monUid?: number;
  held: HeldId | null;
  stages: Stages;
  status: Status | null;
  sleep: number;
  shield: number;
  acted: boolean;
  lock: string | null;
  used: { sash?: boolean; ins?: boolean; berry?: boolean; cure?: boolean };
  rage: boolean;
  boss: boolean;
  elite: boolean;
  captured: boolean;
  intent: { card: string; target: string } | null;
}

export interface BattleState {
  kind: 'battle' | 'elite' | 'boss';
  allies: Fighter[];
  enemies: Fighter[];
  draw: DeckCard[];
  hand: DeckCard[];
  discard: DeckCard[];
  exhausted: DeckCard[];
  round: number;
  queue: string[];
  turn: string | null;
  penalties: Penalty[];
  over: 'win' | 'lose' | null;
  /** 이번 전투에서 계약에 성공한 적 id */
  pacted: string[];
}

export type Penalty = 'fog' | 'cursed_ground' | 'pressure';
export const PENALTY_INFO: Record<Penalty, { name: string; desc: string }> = {
  fog: { name: '독 안개', desc: '라운드마다 아군 전체가 최대 HP의 5%를 잃는다.' },
  cursed_ground: { name: '저주받은 땅', desc: '회복 효과가 절반이 된다.' },
  pressure: { name: '압박', desc: '손패가 4장까지만 찬다.' },
};

// ───────── 능력치 ─────────

export function maxHpOf(sp: SpeciesDef, mult = 1): number {
  return Math.max(1, Math.floor((sp.base.hp * 1.05 + 32) * mult));
}

export function statOf(sp: SpeciesDef, stat: Stat, mult = 1): number {
  return Math.max(1, Math.round(sp.base[stat] * mult));
}

export function typesOf(spId: string): Elem[] { return species(spId).types; }

export function stageMult(n: number): number {
  return n >= 0 ? (2 + n) / 2 : 2 / (2 - n);
}

export function newStages(): Stages { return { atk: 0, def: 0, sat: 0, sdf: 0, spe: 0 }; }

/** 승리할 때마다 조금씩 강해진다 (최대 +50%) */
export function monMult(m: Mon): number { return 1 + 0.025 * Math.min(m.wins, 20); }

export function monLevel(m: Mon): number { return 1 + Math.min(m.wins, 20); }

/** 아군은 적보다 HP가 20% 많다 */
export function monMaxHp(m: Mon): number { return maxHpOf(species(m.sp), monMult(m) * 1.2); }
