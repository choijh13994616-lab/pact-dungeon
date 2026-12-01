import type { Elem } from './types';

export type Status = 'burn' | 'poison' | 'para' | 'sleep';
export type Stat = 'atk' | 'def' | 'sat' | 'sdf' | 'spe';
export type Cat = 'phys' | 'spec' | 'status';
export type CardKind = 'skill' | 'item' | 'pact' | 'tactic';
export type Target = 'enemy' | 'allEnemies' | 'self' | 'ally' | 'allAllies' | 'deadAlly' | 'none';
/** 누가 낼 수 있는가: 특정 진화 계열 전용, 특정 속성 전용, 누구나 */
export type CardUser = { line: string } | { elem: Elem } | 'any';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'starter' | 'boss';

export type Effect =
  | { k: 'status'; s: Status; chance: number; to: 'target' | 'self' }
  | { k: 'stage'; stat: Stat; d: number; to: 'target' | 'self' | 'allies' | 'enemies'; chance?: number }
  | { k: 'heal'; pct: number }
  | { k: 'drain'; pct: number }
  | { k: 'recoil'; pct: number }
  | { k: 'shield'; pct: number }
  | { k: 'draw'; n: number }
  | { k: 'cure' }
  | { k: 'revive'; pct: number }
  | { k: 'cleanse' };

export interface CardDef {
  id: string;
  name: string;
  kind: CardKind;
  elem: Elem;
  cat: Cat;
  power: number;
  target: Target;
  user: CardUser;
  rarity: Rarity;
  effects: Effect[];
  contact?: boolean;
  priority?: number;
  hits?: number;
  critUp?: boolean;
  /** 계약(포획) 성공 배율 */
  pactRate?: number;
  /** 한 전투에 한 번만 (쓰면 전투 끝까지 사라짐) */
  exhaust?: boolean;
  flavor?: string;
}

const C = (d: Omit<CardDef, 'effects'> & { effects?: Effect[] }): CardDef => ({ effects: [], ...d });

export const CARDS: CardDef[] = [
  // ───── 콩불 계열 (불꽃) ─────
  C({ id: 'ember_tail', name: '꼬리불씨 휘두르기', kind: 'skill', elem: 'fire', cat: 'phys', power: 50, target: 'enemy', user: { line: 'kongbul' }, rarity: 'starter', contact: true,
      effects: [{ k: 'status', s: 'burn', chance: 0.1, to: 'target' }] }),
  C({ id: 'ash_breath', name: '잿불 숨결', kind: 'skill', elem: 'fire', cat: 'spec', power: 55, target: 'enemy', user: { line: 'kongbul' }, rarity: 'starter',
      effects: [{ k: 'status', s: 'burn', chance: 0.2, to: 'target' }] }),
  C({ id: 'flame_whirl', name: '불꽃 회오리', kind: 'skill', elem: 'fire', cat: 'spec', power: 40, target: 'allEnemies', user: { line: 'kongbul' }, rarity: 'starter',
      effects: [{ k: 'status', s: 'burn', chance: 0.1, to: 'target' }] }),
  C({ id: 'heat_up', name: '열기 모으기', kind: 'skill', elem: 'fire', cat: 'status', power: 0, target: 'self', user: { line: 'kongbul' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'sat', d: 2, to: 'self' }] }),
  C({ id: 'sun_tail', name: '태양 꼬리', kind: 'skill', elem: 'fire', cat: 'spec', power: 100, target: 'enemy', user: { line: 'kongbul' }, rarity: 'starter',
      effects: [{ k: 'recoil', pct: 0.2 }] }),
  C({ id: 'corona', name: '홍염 폭발', kind: 'skill', elem: 'light', cat: 'spec', power: 70, target: 'allEnemies', user: { line: 'kongbul' }, rarity: 'starter',
      effects: [{ k: 'status', s: 'burn', chance: 0.2, to: 'target' }] }),

  // ───── 퐁당 계열 (물) ─────
  C({ id: 'bubble_shot', name: '물방울 탄환', kind: 'skill', elem: 'water', cat: 'spec', power: 50, target: 'enemy', user: { line: 'pongdang' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'spe', d: -1, to: 'target', chance: 0.3 }] }),
  C({ id: 'fin_slap', name: '지느러미 치기', kind: 'skill', elem: 'water', cat: 'phys', power: 45, target: 'enemy', user: { line: 'pongdang' }, rarity: 'starter', contact: true, priority: 1 }),
  C({ id: 'foam_veil', name: '거품 장막', kind: 'skill', elem: 'water', cat: 'status', power: 0, target: 'allAllies', user: { line: 'pongdang' }, rarity: 'starter',
      effects: [{ k: 'shield', pct: 0.15 }] }),
  C({ id: 'rapid_rush', name: '급류 돌진', kind: 'skill', elem: 'water', cat: 'phys', power: 70, target: 'enemy', user: { line: 'pongdang' }, rarity: 'starter', contact: true }),
  C({ id: 'tide_heal', name: '밀물의 노래', kind: 'skill', elem: 'water', cat: 'status', power: 0, target: 'allAllies', user: { line: 'pongdang' }, rarity: 'starter',
      effects: [{ k: 'heal', pct: 0.15 }, { k: 'cure' }] }),
  C({ id: 'abyss_wave', name: '심해 파도', kind: 'skill', elem: 'water', cat: 'spec', power: 65, target: 'allEnemies', user: { line: 'pongdang' }, rarity: 'starter' }),
  C({ id: 'dark_current', name: '검은 해류', kind: 'skill', elem: 'shadow', cat: 'spec', power: 85, target: 'enemy', user: { line: 'pongdang' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'sdf', d: -1, to: 'target', chance: 0.5 }] }),

  // ───── 씨앗북 계열 (풀) ─────
  C({ id: 'seed_toss', name: '씨앗 던지기', kind: 'skill', elem: 'grass', cat: 'spec', power: 45, target: 'enemy', user: { line: 'ssiatbuk' }, rarity: 'starter',
      effects: [{ k: 'drain', pct: 0.5 }] }),
  C({ id: 'shell_bash', name: '등껍질 박치기', kind: 'skill', elem: 'normal', cat: 'phys', power: 50, target: 'enemy', user: { line: 'ssiatbuk' }, rarity: 'starter', contact: true }),
  C({ id: 'iron_guard', name: '단단한 방어', kind: 'skill', elem: 'normal', cat: 'status', power: 0, target: 'self', user: { line: 'ssiatbuk' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'def', d: 1, to: 'self' }, { k: 'shield', pct: 0.2 }] }),
  C({ id: 'vine_lash', name: '덩굴 채찍', kind: 'skill', elem: 'grass', cat: 'phys', power: 65, target: 'enemy', user: { line: 'ssiatbuk' }, rarity: 'starter', contact: true }),
  C({ id: 'photosynth', name: '햇볕 쬐기', kind: 'skill', elem: 'grass', cat: 'status', power: 0, target: 'ally', user: { line: 'ssiatbuk' }, rarity: 'starter',
      effects: [{ k: 'heal', pct: 0.35 }] }),
  C({ id: 'root_quake', name: '고목 뿌리 흔들기', kind: 'skill', elem: 'earth', cat: 'phys', power: 60, target: 'allEnemies', user: { line: 'ssiatbuk' }, rarity: 'starter' }),
  C({ id: 'forest_bless', name: '숲의 축복', kind: 'skill', elem: 'grass', cat: 'status', power: 0, target: 'allAllies', user: { line: 'ssiatbuk' }, rarity: 'starter',
      effects: [{ k: 'heal', pct: 0.2 }, { k: 'stage', stat: 'def', d: 1, to: 'allies' }] }),

  // ───── 번개 계열 (해금 스타터) ─────
  C({ id: 'bulb_flash', name: '전구 섬광', kind: 'skill', elem: 'spark', cat: 'spec', power: 50, target: 'enemy', user: { line: 'jeongu' }, rarity: 'starter',
      effects: [{ k: 'status', s: 'para', chance: 0.2, to: 'target' }] }),
  C({ id: 'silk_string', name: '전기 실 뿜기', kind: 'skill', elem: 'spark', cat: 'status', power: 0, target: 'allEnemies', user: { line: 'jeongu' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'spe', d: -1, to: 'enemies' }] }),
  C({ id: 'storm_wing', name: '뇌운 날갯짓', kind: 'skill', elem: 'gale', cat: 'spec', power: 75, target: 'enemy', user: { line: 'jeongu' }, rarity: 'starter' }),
  C({ id: 'thunder_dust', name: '번개 비늘가루', kind: 'skill', elem: 'spark', cat: 'spec', power: 45, target: 'allEnemies', user: { line: 'jeongu' }, rarity: 'starter',
      effects: [{ k: 'status', s: 'para', chance: 0.3, to: 'target' }] }),

  // ───── 불도롱 계열 (불꽃) ─────
  C({ id: 'flame_bite', name: '불꽃 물기', kind: 'skill', elem: 'fire', cat: 'phys', power: 55, target: 'enemy', user: { line: 'bultorong' }, rarity: 'starter', contact: true,
      effects: [{ k: 'status', s: 'burn', chance: 0.15, to: 'target' }] }),
  C({ id: 'heat_dash', name: '열기 질주', kind: 'skill', elem: 'fire', cat: 'phys', power: 40, target: 'enemy', user: { line: 'bultorong' }, rarity: 'starter', contact: true, priority: 1 }),
  C({ id: 'lava_rush', name: '용암 돌진', kind: 'skill', elem: 'fire', cat: 'phys', power: 85, target: 'enemy', user: { line: 'bultorong' }, rarity: 'starter', contact: true,
      effects: [{ k: 'recoil', pct: 0.2 }] }),
  C({ id: 'magma_skin', name: '마그마 피부', kind: 'skill', elem: 'fire', cat: 'status', power: 0, target: 'self', user: { line: 'bultorong' }, rarity: 'starter',
      effects: [{ k: 'shield', pct: 0.2 }, { k: 'stage', stat: 'atk', d: 1, to: 'self' }] }),

  // ───── 도토람 계열 (풀) ─────
  C({ id: 'acorn_flick', name: '도토리 튕기기', kind: 'skill', elem: 'grass', cat: 'phys', power: 45, target: 'enemy', user: { line: 'dotoram' }, rarity: 'starter', priority: 1 }),
  C({ id: 'cheek_stash', name: '볼주머니 뒤지기', kind: 'skill', elem: 'normal', cat: 'status', power: 0, target: 'self', user: { line: 'dotoram' }, rarity: 'starter',
      effects: [{ k: 'draw', n: 1 }, { k: 'heal', pct: 0.15 }] }),
  C({ id: 'leaf_dance', name: '잎새 춤', kind: 'skill', elem: 'grass', cat: 'status', power: 0, target: 'allAllies', user: { line: 'dotoram' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'spe', d: 1, to: 'allies' }, { k: 'heal', pct: 0.1 }] }),
  C({ id: 'oak_drop', name: '떡갈 낙하', kind: 'skill', elem: 'grass', cat: 'phys', power: 80, target: 'enemy', user: { line: 'dotoram' }, rarity: 'starter', contact: true,
      effects: [{ k: 'stage', stat: 'def', d: -1, to: 'target', chance: 0.3 }] }),

  // ───── 모래게 계열 (대지·물) ─────
  C({ id: 'mud_splash', name: '진흙 끼얹기', kind: 'skill', elem: 'earth', cat: 'spec', power: 50, target: 'enemy', user: { line: 'moraege' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'spe', d: -1, to: 'target', chance: 0.5 }] }),
  C({ id: 'shell_wall', name: '껍데기 성벽', kind: 'skill', elem: 'water', cat: 'status', power: 0, target: 'self', user: { line: 'moraege' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'def', d: 1, to: 'self' }, { k: 'stage', stat: 'sdf', d: 1, to: 'self' }] }),
  C({ id: 'fortress', name: '성채의 수호', kind: 'skill', elem: 'earth', cat: 'status', power: 0, target: 'allAllies', user: { line: 'moraege' }, rarity: 'starter',
      effects: [{ k: 'shield', pct: 0.2 }] }),
  C({ id: 'crab_hammer', name: '집게 망치', kind: 'skill', elem: 'water', cat: 'phys', power: 90, target: 'enemy', user: { line: 'moraege' }, rarity: 'starter', contact: true, critUp: true }),

  // ───── 원석이 계열 (대지·빛) ─────
  C({ id: 'gem_toss', name: '원석 던지기', kind: 'skill', elem: 'earth', cat: 'phys', power: 55, target: 'enemy', user: { line: 'wonseok' }, rarity: 'starter', critUp: true }),
  C({ id: 'core_glow', name: '핵의 빛', kind: 'skill', elem: 'light', cat: 'status', power: 0, target: 'self', user: { line: 'wonseok' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'atk', d: 1, to: 'self' }, { k: 'stage', stat: 'def', d: 1, to: 'self' }] }),
  C({ id: 'prism_beam', name: '프리즘 광선', kind: 'skill', elem: 'light', cat: 'spec', power: 75, target: 'enemy', user: { line: 'wonseok' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'sdf', d: -1, to: 'target', chance: 0.3 }] }),
  C({ id: 'crystal_shard', name: '결정 파편', kind: 'skill', elem: 'earth', cat: 'phys', power: 45, target: 'allEnemies', user: { line: 'wonseok' }, rarity: 'starter' }),
  C({ id: 'gem_cataclysm', name: '원석 대붕괴', kind: 'skill', elem: 'earth', cat: 'phys', power: 105, target: 'enemy', user: { line: 'wonseok' }, rarity: 'starter',
      effects: [{ k: 'stage', stat: 'def', d: -1, to: 'self' }] }),
  C({ id: 'diamond_storm', name: '금강 폭풍', kind: 'skill', elem: 'light', cat: 'spec', power: 70, target: 'allEnemies', user: { line: 'wonseok' }, rarity: 'starter' }),

  // ───── 속성 공용 기술 (보상) ─────
  C({ id: 'fire_fist', name: '불주먹', kind: 'skill', elem: 'fire', cat: 'phys', power: 65, target: 'enemy', user: { elem: 'fire' }, rarity: 'common', contact: true,
      effects: [{ k: 'status', s: 'burn', chance: 0.1, to: 'target' }] }),
  C({ id: 'ember_rain', name: '불씨 소나기', kind: 'skill', elem: 'fire', cat: 'spec', power: 45, target: 'allEnemies', user: { elem: 'fire' }, rarity: 'uncommon' }),
  C({ id: 'blaze_burst', name: '대폭염', kind: 'skill', elem: 'fire', cat: 'spec', power: 110, target: 'enemy', user: { elem: 'fire' }, rarity: 'rare',
      effects: [{ k: 'stage', stat: 'sat', d: -2, to: 'self' }] }),
  C({ id: 'water_cannon', name: '물대포', kind: 'skill', elem: 'water', cat: 'spec', power: 70, target: 'enemy', user: { elem: 'water' }, rarity: 'common' }),
  C({ id: 'spray_dash', name: '물보라 돌격', kind: 'skill', elem: 'water', cat: 'phys', power: 60, target: 'enemy', user: { elem: 'water' }, rarity: 'common', contact: true, priority: 1 }),
  C({ id: 'deluge', name: '대홍수', kind: 'skill', elem: 'water', cat: 'spec', power: 70, target: 'allEnemies', user: { elem: 'water' }, rarity: 'rare' }),
  C({ id: 'thorn_vine', name: '가시 덩굴', kind: 'skill', elem: 'grass', cat: 'phys', power: 55, target: 'enemy', user: { elem: 'grass' }, rarity: 'common', contact: true,
      effects: [{ k: 'stage', stat: 'spe', d: -1, to: 'target' }] }),
  C({ id: 'drowsy_pollen', name: '졸음 꽃가루', kind: 'skill', elem: 'grass', cat: 'status', power: 0, target: 'enemy', user: { elem: 'grass' }, rarity: 'uncommon',
      effects: [{ k: 'status', s: 'sleep', chance: 0.65, to: 'target' }] }),
  C({ id: 'leaf_storm', name: '낙엽 폭풍', kind: 'skill', elem: 'grass', cat: 'spec', power: 95, target: 'enemy', user: { elem: 'grass' }, rarity: 'rare',
      effects: [{ k: 'drain', pct: 0.35 }] }),
  C({ id: 'shock_needle', name: '전기 침', kind: 'skill', elem: 'spark', cat: 'phys', power: 55, target: 'enemy', user: { elem: 'spark' }, rarity: 'common', contact: true,
      effects: [{ k: 'status', s: 'para', chance: 0.2, to: 'target' }] }),
  C({ id: 'volt_net', name: '번개 그물', kind: 'skill', elem: 'spark', cat: 'spec', power: 40, target: 'allEnemies', user: { elem: 'spark' }, rarity: 'uncommon',
      effects: [{ k: 'stage', stat: 'spe', d: -1, to: 'target' }] }),
  C({ id: 'rock_throw', name: '돌 던지기', kind: 'skill', elem: 'earth', cat: 'phys', power: 60, target: 'enemy', user: { elem: 'earth' }, rarity: 'common' }),
  C({ id: 'ground_rumble', name: '땅울림', kind: 'skill', elem: 'earth', cat: 'phys', power: 50, target: 'allEnemies', user: { elem: 'earth' }, rarity: 'uncommon' }),
  C({ id: 'wing_slice', name: '날개 베기', kind: 'skill', elem: 'gale', cat: 'phys', power: 55, target: 'enemy', user: { elem: 'gale' }, rarity: 'common', contact: true, critUp: true }),
  C({ id: 'tailwind', name: '순풍', kind: 'skill', elem: 'gale', cat: 'status', power: 0, target: 'allAllies', user: { elem: 'gale' }, rarity: 'uncommon',
      effects: [{ k: 'stage', stat: 'spe', d: 1, to: 'allies' }] }),
  C({ id: 'shadow_claw', name: '그림자 손톱', kind: 'skill', elem: 'shadow', cat: 'phys', power: 60, target: 'enemy', user: { elem: 'shadow' }, rarity: 'common', contact: true, critUp: true }),
  C({ id: 'curse_whisper', name: '저주의 속삭임', kind: 'skill', elem: 'shadow', cat: 'status', power: 0, target: 'enemy', user: { elem: 'shadow' }, rarity: 'uncommon',
      effects: [{ k: 'stage', stat: 'atk', d: -1, to: 'target' }, { k: 'stage', stat: 'sat', d: -1, to: 'target' }] }),
  C({ id: 'light_spear', name: '빛의 창', kind: 'skill', elem: 'light', cat: 'spec', power: 65, target: 'enemy', user: { elem: 'light' }, rarity: 'common' }),
  C({ id: 'healing_ray', name: '치유의 빛', kind: 'skill', elem: 'light', cat: 'status', power: 0, target: 'ally', user: { elem: 'light' }, rarity: 'uncommon',
      effects: [{ k: 'heal', pct: 0.4 }, { k: 'cure' }] }),

  // ───── 추가 속성 기술 ─────
  C({ id: 'gale_blast', name: '돌풍', kind: 'skill', elem: 'gale', cat: 'spec', power: 60, target: 'enemy', user: { elem: 'gale' }, rarity: 'common' }),
  C({ id: 'night_fang', name: '밤의 송곳니', kind: 'skill', elem: 'shadow', cat: 'phys', power: 80, target: 'enemy', user: { elem: 'shadow' }, rarity: 'uncommon', contact: true,
      effects: [{ k: 'stage', stat: 'def', d: -1, to: 'target', chance: 0.3 }] }),
  C({ id: 'dawn_burst', name: '여명', kind: 'skill', elem: 'light', cat: 'spec', power: 50, target: 'allEnemies', user: { elem: 'light' }, rarity: 'uncommon' }),
  C({ id: 'venom_spore', name: '독 포자', kind: 'skill', elem: 'grass', cat: 'status', power: 0, target: 'enemy', user: { elem: 'grass' }, rarity: 'uncommon',
      effects: [{ k: 'status', s: 'poison', chance: 0.85, to: 'target' }] }),
  C({ id: 'toxic_goo', name: '독 점액', kind: 'skill', elem: 'water', cat: 'spec', power: 50, target: 'enemy', user: { elem: 'water' }, rarity: 'common',
      effects: [{ k: 'status', s: 'poison', chance: 0.3, to: 'target' }] }),
  C({ id: 'will_o', name: '도깨비 불꽃', kind: 'skill', elem: 'fire', cat: 'status', power: 0, target: 'enemy', user: { elem: 'fire' }, rarity: 'uncommon',
      effects: [{ k: 'status', s: 'burn', chance: 0.85, to: 'target' }] }),
  C({ id: 'quake_stomp', name: '대지 가르기', kind: 'skill', elem: 'earth', cat: 'phys', power: 95, target: 'enemy', user: { elem: 'earth' }, rarity: 'rare' }),
  C({ id: 'thunderbolt_x', name: '벼락 떨구기', kind: 'skill', elem: 'spark', cat: 'spec', power: 95, target: 'enemy', user: { elem: 'spark' }, rarity: 'rare',
      effects: [{ k: 'status', s: 'para', chance: 0.1, to: 'target' }] }),

  // ───── 보스 전용 ─────
  C({ id: 'magma_quake', name: '용암 대분출', kind: 'skill', elem: 'fire', cat: 'spec', power: 70, target: 'allEnemies', user: 'any', rarity: 'boss',
      effects: [{ k: 'status', s: 'burn', chance: 0.2, to: 'target' }] }),
  C({ id: 'abyss_grip', name: '심연의 손아귀', kind: 'skill', elem: 'shadow', cat: 'phys', power: 85, target: 'enemy', user: 'any', rarity: 'boss', contact: true,
      effects: [{ k: 'drain', pct: 0.5 }] }),
  C({ id: 'tempest', name: '폭풍 낙뢰', kind: 'skill', elem: 'spark', cat: 'spec', power: 70, target: 'allEnemies', user: 'any', rarity: 'boss',
      effects: [{ k: 'status', s: 'para', chance: 0.15, to: 'target' }] }),
  C({ id: 'boss_roar', name: '군림의 포효', kind: 'skill', elem: 'normal', cat: 'status', power: 0, target: 'self', user: 'any', rarity: 'boss',
      effects: [{ k: 'stage', stat: 'atk', d: 1, to: 'self' }, { k: 'stage', stat: 'sat', d: 1, to: 'self' }, { k: 'cleanse' }] }),

  // ───── 누구나 쓰는 기술 ─────
  C({ id: 'headbutt', name: '들이받기', kind: 'skill', elem: 'normal', cat: 'phys', power: 45, target: 'enemy', user: 'any', rarity: 'common', contact: true }),
  C({ id: 'roar', name: '위협의 고함', kind: 'skill', elem: 'normal', cat: 'status', power: 0, target: 'allEnemies', user: 'any', rarity: 'common',
      effects: [{ k: 'stage', stat: 'atk', d: -1, to: 'enemies' }] }),
  C({ id: 'focus', name: '정신 집중', kind: 'skill', elem: 'normal', cat: 'status', power: 0, target: 'self', user: 'any', rarity: 'uncommon',
      effects: [{ k: 'stage', stat: 'atk', d: 1, to: 'self' }, { k: 'stage', stat: 'sat', d: 1, to: 'self' }] }),
  C({ id: 'swift_strike', name: '선제 찌르기', kind: 'skill', elem: 'normal', cat: 'phys', power: 40, target: 'enemy', user: 'any', rarity: 'common', contact: true, priority: 2 }),
  C({ id: 'mega_slam', name: '전력 몸통 찍기', kind: 'skill', elem: 'normal', cat: 'phys', power: 95, target: 'enemy', user: 'any', rarity: 'rare', contact: true,
      effects: [{ k: 'recoil', pct: 0.25 }] }),

  // ───── 전술 카드 ─────
  C({ id: 'regroup', name: '재정비', kind: 'tactic', elem: 'normal', cat: 'status', power: 0, target: 'none', user: 'any', rarity: 'common',
      effects: [{ k: 'draw', n: 2 }] }),
  C({ id: 'guard_stance', name: '방어 태세', kind: 'tactic', elem: 'normal', cat: 'status', power: 0, target: 'ally', user: 'any', rarity: 'common',
      effects: [{ k: 'shield', pct: 0.3 }] }),
  C({ id: 'war_cry', name: '함성', kind: 'tactic', elem: 'normal', cat: 'status', power: 0, target: 'allAllies', user: 'any', rarity: 'rare', exhaust: true,
      effects: [{ k: 'stage', stat: 'atk', d: 1, to: 'allies' }, { k: 'stage', stat: 'sat', d: 1, to: 'allies' }] }),

  // ───── 도구 카드 ─────
  C({ id: 'herb', name: '약초', kind: 'item', elem: 'normal', cat: 'status', power: 0, target: 'ally', user: 'any', rarity: 'starter',
      effects: [{ k: 'heal', pct: 0.3 }] }),
  C({ id: 'fine_herb', name: '고급 약초', kind: 'item', elem: 'normal', cat: 'status', power: 0, target: 'ally', user: 'any', rarity: 'uncommon',
      effects: [{ k: 'heal', pct: 0.55 }] }),
  C({ id: 'panacea', name: '만능 물약', kind: 'item', elem: 'normal', cat: 'status', power: 0, target: 'ally', user: 'any', rarity: 'common',
      effects: [{ k: 'cure' }, { k: 'cleanse' }, { k: 'heal', pct: 0.15 }] }),
  C({ id: 'revive_feather', name: '되살림 깃털', kind: 'item', elem: 'normal', cat: 'status', power: 0, target: 'deadAlly', user: 'any', rarity: 'rare', exhaust: true,
      effects: [{ k: 'revive', pct: 0.5 }] }),

  // ───── 계약 카드 (포획) ─────
  C({ id: 'pact_old', name: '낡은 계약서', kind: 'pact', elem: 'normal', cat: 'status', power: 0, target: 'enemy', user: 'any', rarity: 'starter', pactRate: 1 }),
  C({ id: 'pact_silver', name: '은빛 계약서', kind: 'pact', elem: 'normal', cat: 'status', power: 0, target: 'enemy', user: 'any', rarity: 'uncommon', pactRate: 1.6 }),
  C({ id: 'pact_gold', name: '황금 계약서', kind: 'pact', elem: 'normal', cat: 'status', power: 0, target: 'enemy', user: 'any', rarity: 'rare', pactRate: 2.6 }),
];

export const CARD_MAP: Record<string, CardDef> = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function card(id: string): CardDef {
  const c = CARD_MAP[id];
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

/** 강화(+) 카드의 실제 수치 */
export function upgraded(def: CardDef): CardDef {
  return {
    ...def,
    name: def.name + '+',
    power: def.power ? Math.round((def.power * 1.3) / 5) * 5 : 0,
    pactRate: def.pactRate ? def.pactRate * 1.4 : undefined,
    effects: def.effects.map((e) => {
      switch (e.k) {
        case 'heal': return { ...e, pct: e.pct + 0.1 };
        case 'shield': return { ...e, pct: e.pct + 0.1 };
        case 'status': return { ...e, chance: Math.min(1, e.chance + 0.15) };
        case 'stage': return e.chance ? { ...e, chance: Math.min(1, e.chance + 0.25) } : e;
        case 'draw': return { ...e, n: e.n + 1 };
        case 'revive': return { ...e, pct: e.pct + 0.25 };
        case 'recoil': return { ...e, pct: e.pct / 2 };
        default: return e;
      }
    }),
  };
}

export const STATUS_INFO: Record<Status, { name: string; short: string; color: string; desc: string }> = {
  burn:   { name: '화상', short: '화상', color: '#ff6a3d', desc: '라운드마다 최대 HP의 1/16 피해, 물리 공격 위력 절반' },
  poison: { name: '독',   short: '독',   color: '#b45cff', desc: '라운드마다 최대 HP의 1/8 피해' },
  para:   { name: '마비', short: '마비', color: '#ffd23f', desc: '스피드 절반, 25% 확률로 행동 못 함' },
  sleep:  { name: '잠듦', short: '잠',   color: '#8aa0c8', desc: '1~2턴 행동 못 함' },
};

export const STAT_NAME: Record<Stat, string> = { atk: '공격', def: '방어', sat: '특공', sdf: '특방', spe: '스피드' };
