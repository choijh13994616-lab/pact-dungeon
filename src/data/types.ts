// 오리지널 속성 9종과 상성표. 강하면 1.6배, 약하면 0.6배.
export const STRONG_MULT = 1.6;
export const WEAK_MULT = 0.6;

export type Elem =
  | 'normal' | 'fire' | 'water' | 'grass' | 'spark'
  | 'earth' | 'gale' | 'shadow' | 'light';

export const ELEMS: Elem[] = ['normal', 'fire', 'water', 'grass', 'spark', 'earth', 'gale', 'shadow', 'light'];

export const ELEM_INFO: Record<Elem, { name: string; color: string; icon: string }> = {
  normal: { name: '노말', color: '#b9b2a3', icon: '◆' },
  fire:   { name: '불꽃', color: '#ff7a3d', icon: '▲' },
  water:  { name: '물',   color: '#4aa3ff', icon: '●' },
  grass:  { name: '풀',   color: '#5ccf5a', icon: '♣' },
  spark:  { name: '전기', color: '#ffd23f', icon: 'ϟ' },
  earth:  { name: '대지', color: '#c8955a', icon: '■' },
  gale:   { name: '바람', color: '#8fe3e0', icon: '≈' },
  shadow: { name: '그림자', color: '#9a6bff', icon: '◐' },
  light:  { name: '빛',   color: '#fff2a8', icon: '✦' },
};

// 공격 속성 -> 강하게 들어가는 방어 속성
const STRONG: Record<Elem, Elem[]> = {
  normal: [],
  fire:   ['grass', 'shadow'],
  water:  ['fire', 'earth'],
  grass:  ['water', 'earth'],
  spark:  ['water', 'gale'],
  earth:  ['spark', 'fire'],
  gale:   ['grass', 'earth'],
  shadow: ['light', 'normal'],
  light:  ['shadow'],
};

// 공격 속성 -> 약하게 들어가는 방어 속성
const WEAK: Record<Elem, Elem[]> = {
  normal: ['earth'],
  fire:   ['water', 'earth', 'fire'],
  water:  ['grass', 'water'],
  grass:  ['fire', 'gale', 'grass'],
  spark:  ['earth', 'grass', 'spark'],
  earth:  ['gale', 'grass'],
  gale:   ['spark'],
  shadow: ['shadow'],
  light:  ['light', 'fire'],
};

export function typeMult(atk: Elem, defTypes: readonly Elem[]): number {
  let m = 1;
  for (const d of defTypes) {
    if (STRONG[atk].includes(d)) m *= STRONG_MULT;
    else if (WEAK[atk].includes(d)) m *= WEAK_MULT;
  }
  return m;
}

export function strongAgainst(atk: Elem): Elem[] { return STRONG[atk]; }
export function weakAgainst(atk: Elem): Elem[] { return WEAK[atk]; }
