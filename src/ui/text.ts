import { STAT_NAME, STATUS_INFO, type CardDef, type Effect } from '../data/cards';
import { HELD_MAP, type HeldId } from '../data/items';
import { species } from '../data/species';
import { ELEM_INFO, type Elem } from '../data/types';
import { h } from './dom';

const pct = (n: number) => `${Math.round(n * 100)}%`;

function effectText(e: Effect, def: CardDef): string {
  const tgt = (to: string) => ({ target: def.target === 'allEnemies' ? '맞은 적' : '대상', self: '자신', allies: '아군 전체', enemies: '적 전체' } as Record<string, string>)[to] ?? '';
  switch (e.k) {
    case 'status': { const t = e.to === 'self' ? '자신을' : `${tgt(e.to)}${josa(tgt(e.to), '을', '를')}`; return `${e.chance >= 1 ? '' : pct(e.chance) + ' 확률로 '}${t} ${STATUS_INFO[e.s].name}${e.s === 'sleep' ? '에 빠뜨림' : ' 상태로'}`; }
    case 'stage': return `${e.chance ? pct(e.chance) + ' 확률로 ' : ''}${tgt(e.to)} ${STAT_NAME[e.stat]} ${e.d > 0 ? '+' : ''}${e.d}단계`;
    case 'heal': return `최대 HP의 ${pct(e.pct)} 회복`;
    case 'drain': return `준 피해의 ${pct(e.pct)} 흡수`;
    case 'recoil': return `준 피해의 ${pct(e.pct)} 반동`;
    case 'shield': return `최대 HP의 ${pct(e.pct)} 보호막`;
    case 'draw': return `카드 ${e.n}장 뽑기`;
    case 'cure': return '상태이상 치료';
    case 'revive': return `쓰러진 동료를 HP ${pct(e.pct)}로 부활`;
    case 'cleanse': return '떨어진 능력치 회복';
  }
}

export function targetText(def: CardDef): string {
  return ({ enemy: '적 1', allEnemies: '적 전체', self: '자신', ally: '아군 1', allAllies: '아군 전체', deadAlly: '쓰러진 아군', none: '' } as const)[def.target];
}

export function cardLines(def: CardDef): string[] {
  const out: string[] = [];
  if (def.kind === 'pact') {
    out.push(`야생 몬스터와 계약 (성공률 ×${(def.pactRate ?? 1).toFixed(1)})`);
    out.push('HP가 낮고 상태이상이면 잘 된다. 성공하면 카드 소모');
    return out;
  }
  if (def.power > 0) out.push(`위력 ${def.power}${def.hits ? ` ×${def.hits}` : ''}${def.contact ? ' · 접촉' : ''}`);
  if (def.priority) out.push('선제: 아직 행동 안 한 적에게 1.5배');
  if (def.critUp) out.push('급소에 잘 맞음');
  for (const e of def.effects) out.push(effectText(e, def));
  if (def.exhaust) out.push('전투당 1회');
  return out;
}

export function userText(def: CardDef): string {
  if (def.user === 'any') return '공용';
  if ('line' in def.user) return `${species(def.user.line).name} 계열`;
  return `${ELEM_INFO[def.user.elem].name} 속성`;
}

export function catText(def: CardDef): string {
  if (def.kind === 'item') return '도구';
  if (def.kind === 'pact') return '계약';
  if (def.kind === 'tactic') return '전술';
  return ({ phys: '물리', spec: '특수', status: '변화' } as const)[def.cat];
}

export function elemChip(e: Elem, small = false) {
  const info = ELEM_INFO[e];
  return h('span', { class: `elem${small ? ' sm' : ''}`, style: `--ec:${info.color}` }, info.name);
}

export function heldName(id: HeldId) { return HELD_MAP[id].name; }

export function josa(word: string, withBatchim: string, without: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return withBatchim + '(' + without + ')';
  return (c - 0xac00) % 28 ? withBatchim : without;
}

/** (으)로: 받침이 없거나 ㄹ 받침이면 '로' */
export function ro(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return '(으)로';
  const jong = (c - 0xac00) % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
}
