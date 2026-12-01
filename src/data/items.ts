// 지닌 물건: 한 마리당 1개, 전투 중 자동 발동. 효과 처리는 engine/battle.ts 에 모여 있다.

export type HeldId =
  | 'rage_charm' | 'band' | 'specs' | 'scarf' | 'weak_trinket' | 'sash'
  | 'lunchbox' | 'fang' | 'thorn_armor' | 'vest' | 'counter_ins'
  | 'boots' | 'berry_heal' | 'berry_cure' | 'scope' | 'quick_bell' | 'cocoon';

export interface HeldDef {
  id: HeldId;
  name: string;
  desc: string;
  rarity: 'common' | 'uncommon' | 'rare';
  icon: string;
}

export const HELD: HeldDef[] = [
  { id: 'rage_charm', name: '광폭의 부적', desc: '기술 위력 1.3배. 공격할 때마다 최대 HP의 1/10을 잃는다.', rarity: 'rare', icon: '☄' },
  { id: 'band', name: '외골수 머리띠', desc: '물리 기술 위력 1.5배. 전투에서 처음 낸 공격 기술만 쓸 수 있다.', rarity: 'rare', icon: '⚑' },
  { id: 'specs', name: '외골수 안경', desc: '특수 기술 위력 1.5배. 전투에서 처음 낸 공격 기술만 쓸 수 있다.', rarity: 'rare', icon: '◎' },
  { id: 'scarf', name: '외골수 목도리', desc: '스피드 1.5배. 전투에서 처음 낸 공격 기술만 쓸 수 있다.', rarity: 'rare', icon: '∿' },
  { id: 'weak_trinket', name: '약점 노리개', desc: '효과가 굉장한 기술의 위력 1.25배.', rarity: 'uncommon', icon: '✧' },
  { id: 'sash', name: '버팀 부적', desc: 'HP가 가득할 때 쓰러질 공격을 받으면 HP 1로 버틴다. (전투마다 1회)', rarity: 'uncommon', icon: '❖' },
  { id: 'lunchbox', name: '남은 도시락', desc: '라운드가 끝날 때마다 최대 HP의 1/12 회복.', rarity: 'uncommon', icon: '▤' },
  { id: 'fang', name: '흡혈 송곳니', desc: '준 피해의 1/6만큼 회복.', rarity: 'common', icon: '▼' },
  { id: 'thorn_armor', name: '가시 갑옷', desc: '접촉 기술에 맞으면 상대가 최대 HP의 1/6을 잃는다.', rarity: 'common', icon: '✷' },
  { id: 'vest', name: '강철 조끼', desc: '특수방어 1.5배. 변화 기술을 낼 수 없다.', rarity: 'uncommon', icon: '⛨' },
  { id: 'counter_ins', name: '역습 보험', desc: '효과가 굉장한 공격을 맞으면 공격과 특공 2단계 상승. (전투마다 1회)', rarity: 'uncommon', icon: '⇪' },
  { id: 'boots', name: '두꺼운 장화', desc: '보스방의 독 안개 피해를 받지 않는다.', rarity: 'common', icon: '▙' },
  { id: 'berry_heal', name: '회복 열매', desc: 'HP가 절반 아래로 내려가면 최대 HP의 30% 회복. (전투마다 1회)', rarity: 'common', icon: '●' },
  { id: 'berry_cure', name: '정화 열매', desc: '상태이상에 걸리면 바로 낫는다. (전투마다 1회)', rarity: 'common', icon: '◍' },
  { id: 'scope', name: '예리한 발톱', desc: '급소에 맞힐 확률이 크게 오른다.', rarity: 'common', icon: '⟋' },
  { id: 'quick_bell', name: '선수 방울', desc: '라운드마다 20% 확률로 가장 먼저 행동한다.', rarity: 'uncommon', icon: '♪' },
  { id: 'cocoon', name: '미완의 고치', desc: '아직 진화할 수 있으면 방어와 특수방어 1.4배.', rarity: 'uncommon', icon: '◒' },
];

export const HELD_MAP = Object.fromEntries(HELD.map((h) => [h.id, h])) as Record<HeldId, HeldDef>;
