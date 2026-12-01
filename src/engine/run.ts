import { CARDS, card as cardDef, type CardDef } from '../data/cards';
import { HELD, type HeldId } from '../data/items';
import { BOSSES, SPECIES, species } from '../data/species';
import type { Elem } from '../data/types';
import { allyFighter, enemyFighter, type Ev } from './battle';
import { Rng } from './rng';
import {
  DIFF_INFO, FLOORS, PARTY_MAX, maxHpOf, monMaxHp,
  type BattleState, type DeckCard, type Difficulty, type Door, type Mon, type Penalty, type RoomKind, type Run, type ShopItem,
} from './state';

// ───────── 시작 ─────────

export function newRun(o: { starter: string; difficulty: Difficulty; seed: string; daily: boolean; ascension: number }): Run {
  const rng = Rng.fromSeed(o.seed);
  const run: Run = {
    v: 1, seed: o.seed, daily: o.daily, rng: rng.state, difficulty: o.difficulty, ascension: o.ascension,
    floor: 0, party: [], deck: [], gold: 40, stones: 0, heldBag: [], doors: [], room: null,
    phase: { t: 'doors' }, battle: null, pending: [], nextUid: 1,
    stats: { battles: 0, elites: 0, bossBeaten: false, damage: 0, captured: [], evolved: [], faints: 0, turns: 0 },
    bossId: rng.pick(BOSSES), startedAt: Date.now(),
  };
  const sp = species(o.starter);
  run.party.push(newMon(run, o.starter));
  for (const id of sp.learn) addCard(run, id, sp.learn.length <= 2 ? 2 : id === sp.learn[2] ? 1 : 2);
  addCard(run, 'herb', 2);
  addCard(run, 'pact_old', 2);
  addCard(run, 'guard_stance', 1);
  run.rng = rng.state;
  nextFloor(run);
  return run;
}

function newMon(run: Run, sp: string, hpRatio = 1): Mon {
  const m: Mon = { uid: run.nextUid++, sp, hp: 0, held: null, wins: 0 };
  m.hp = Math.max(1, Math.round(monMaxHp(m) * hpRatio));
  return m;
}

export function addCard(run: Run, id: string, n = 1, plus = false): DeckCard[] {
  const out: DeckCard[] = [];
  for (let i = 0; i < n; i++) {
    const c = { uid: run.nextUid++, id, plus };
    run.deck.push(c);
    out.push(c);
  }
  return out;
}

function withRng<T>(run: Run, fn: (rng: Rng) => T): T {
  const rng = new Rng(run.rng);
  const r = fn(rng);
  run.rng = rng.state;
  return r;
}

// ───────── 층과 문 ─────────

export function nextFloor(run: Run) {
  run.floor++;
  run.room = null;
  run.battle = null;
  run.phase = { t: 'doors' };
  run.doors = withRng(run, (rng) => makeDoors(run.floor, rng));
}

function makeDoors(floor: number, rng: Rng): Door[] {
  if (floor >= FLOORS) return [{ kind: 'boss', seed: rng.int(1, 1e9) }];
  if (floor === 1) return [{ kind: 'battle', seed: rng.int(1, 1e9) }, { kind: 'battle', seed: rng.int(1, 1e9) }];
  const weights: Record<Exclude<RoomKind, 'boss'>, number> = {
    battle: 44,
    elite: floor >= 3 ? 16 : 0,
    rest: floor >= 3 ? 14 : 4,
    treasure: 9,
    shop: floor >= 2 ? 10 : 0,
    event: 9,
  };
  const n = floor <= 2 ? 2 : 3;
  const kinds: RoomKind[] = [];
  const entries = Object.entries(weights) as [Exclude<RoomKind, 'boss'>, number][];
  for (let guard = 0; kinds.length < n && guard < 50; guard++) {
    const k = rng.weighted(entries, ([, w]) => w)[0];
    if (k !== 'battle' && kinds.includes(k)) continue;
    kinds.push(k);
  }
  if (!kinds.some((k) => k === 'battle' || k === 'elite')) kinds[0] = 'battle';
  if (floor === FLOORS - 1 && !kinds.includes('rest')) kinds[n - 1] = 'rest';
  return rng.shuffle(kinds).map((kind) => ({ kind, seed: rng.int(1, 1e9) }));
}

export function enterDoor(run: Run, i: number): Ev[] {
  const door = run.doors[i];
  if (!door || run.phase.t !== 'doors') throw new Error('bad door');
  run.room = door.kind;
  const rng = new Rng(door.seed);
  switch (door.kind) {
    case 'battle': case 'elite': case 'boss':
      return startBattle(run, door.kind, rng);
    case 'rest':
      run.phase = { t: 'rest', done: false };
      return [];
    case 'treasure':
      run.phase = { t: 'treasure', held: pickHeld(rng, 2, run), gold: rng.int(20, 35) + run.floor * 3, taken: false };
      return [];
    case 'shop':
      run.phase = { t: 'shop', stock: makeShop(run, rng) };
      return [];
    case 'event':
      run.phase = { t: 'event', id: rng.pick(EVENT_IDS), resolved: null };
      return [];
  }
}

// ───────── 전투 ─────────

export function floorMult(run: Run): number {
  return (0.55 + 0.048 * (run.floor - 1)) * DIFF_INFO[run.difficulty].mult * (1 + 0.05 * run.ascension);
}

function wildPool(floor: number, stage: 1 | 2): string[] {
  return SPECIES.filter((s) => s.wild && floor >= s.wild[0] && floor <= s.wild[1] && s.stage === stage).map((s) => s.id);
}

function startBattle(run: Run, kind: 'battle' | 'elite' | 'boss', rng: Rng): Ev[] {
  const m = floorMult(run);
  const enemies = [];
  if (kind === 'boss') {
    enemies.push(enemyFighter(0, run.bossId, m * 1.05, { boss: true }));
    if (run.difficulty === 'hard' || run.ascension >= 2) enemies.push(enemyFighter(1, rng.pick(wildPool(9, 2)), m * 0.9));
  } else if (kind === 'elite') {
    const strong = wildPool(run.floor, 2);
    const weak = wildPool(run.floor, 1);
    enemies.push(enemyFighter(0, rng.pick(strong.length ? strong : weak), m * (strong.length ? 1.12 : 1.4), { elite: true }));
    const pool2 = run.floor >= 7 && strong.length ? strong : weak.length ? weak : strong;
    enemies.push(enemyFighter(1, rng.pick(pool2), m * 0.95));
  } else {
    const count = run.floor === 1 ? 1 : run.floor <= 3 ? rng.int(1, 2) : run.floor <= 6 ? 2 : rng.chance(0.25) ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const stage2 = run.floor >= 6 && rng.chance(0.25 + 0.08 * (run.floor - 6));
      const pool = stage2 ? wildPool(run.floor, 2) : wildPool(run.floor, 1);
      const p = pool.length ? pool : wildPool(run.floor, stage2 ? 1 : 2);
      enemies.push(enemyFighter(i, rng.pick(p), m));
    }
  }
  const penalties: Penalty[] = [];
  if (kind === 'boss') {
    const n = DIFF_INFO[run.difficulty].penalties + (run.ascension >= 3 ? 1 : 0);
    penalties.push(...rng.sample<Penalty>(['fog', 'cursed_ground', 'pressure'], Math.min(3, n)));
  }
  const b: BattleState = {
    kind, enemies, penalties,
    allies: run.party.map((mon, i) => allyFighter(mon, i)),
    draw: [], hand: [], discard: [], exhausted: [], round: 0, queue: [], turn: null, over: null, pacted: [],
  };
  run.battle = b;
  run.phase = { t: 'battle' };
  return [];
}

/** 전투가 끝난 뒤 결과를 반영하고 다음 단계로 */
export function finishBattle(run: Run) {
  const b = run.battle;
  if (!b || !b.over) return;
  for (const a of b.allies) {
    const mon = run.party.find((p) => p.uid === a.monUid);
    if (!mon) continue;
    mon.hp = a.hp;
    if (b.over === 'win') {
      // 전투가 끝나면 숨을 고른다: 살아 있으면 20%, 쓰러졌으면 10% 로 일어난다
      const max = monMaxHp(mon);
      if (a.hp > 0) { mon.wins++; const grown = monMaxHp(mon); mon.hp = Math.min(grown, mon.hp + (grown - max) + Math.ceil(grown * 0.2)); }
      else mon.hp = Math.ceil(max * 0.1);
    }
  }
  if (b.over === 'lose') {
    run.phase = { t: 'over', victory: false };
    run.endedAt = Date.now();
    run.battle = null;
    return;
  }
  run.stats.battles++;
  if (b.kind === 'elite') run.stats.elites++;

  const recruits: number[] = [];
  for (const id of b.pacted) {
    const e = b.enemies.find((x) => x.id === id)!;
    const mon = newMon(run, e.sp, Math.max(0.35, e.hp / e.maxHp));
    run.stats.captured.push(e.sp);
    run.pending.push(mon);
    recruits.push(mon.uid);
  }
  run.battle = null;

  if (b.kind === 'boss') {
    run.stats.bossBeaten = true;
    run.phase = { t: 'over', victory: true };
    run.endedAt = Date.now();
    return;
  }

  withRng(run, (rng) => {
    const elite = b.kind === 'elite';
    const gold = rng.int(12, 20) + run.floor * 2 + (elite ? 25 : 0);
    const cards = rewardCards(run, rng, elite ? 1 : 0);
    const held = elite ? pickHeld(rng, 2, run) : rng.chance(0.12) ? pickHeld(rng, 1, run) : [];
    const stone = elite ? rng.chance(0.3) : rng.chance(0.04);
    run.gold += gold;
    if (stone) run.stones++;
    run.phase = { t: 'reward', gold, cards, held, stone, recruits };
  });
  placePending(run);
}

/** 빈자리가 있으면 대기 중인 몬스터를 바로 파티에 넣는다 */
function placePending(run: Run) {
  while (run.pending.length && run.party.length < PARTY_MAX) joinParty(run, run.pending.shift()!);
}

function joinParty(run: Run, mon: Mon) {
  run.party.push(mon);
  for (const id of species(mon.sp).learn) addCard(run, id, 1);
}

export function partyElems(run: Run): Elem[] {
  return [...new Set(run.party.flatMap((m) => species(m.sp).types))];
}

function rewardPool(run: Run): CardDef[] {
  const elems = partyElems(run);
  return CARDS.filter((c) => {
    if (c.rarity === 'starter' || c.rarity === 'boss') return c.kind === 'item' && c.id === 'herb';
    if (c.user === 'any') return true;
    if ('elem' in c.user) return elems.includes(c.user.elem);
    return false;
  });
}

function rewardCards(run: Run, rng: Rng, luck: number): DeckCard[] {
  const pool = rewardPool(run);
  const w = (c: CardDef) => ({ common: 60, uncommon: 30 + luck * 15, rare: 8 + luck * 12, starter: 25, boss: 0 })[c.rarity];
  const out: DeckCard[] = [];
  for (let guard = 0; out.length < 3 && guard < 40; guard++) {
    const c = rng.weighted(pool, w);
    if (out.some((o) => o.id === c.id)) continue;
    out.push({ uid: -1 - out.length, id: c.id, plus: rng.chance(0.06 + run.floor * 0.01) });
  }
  return out;
}

function pickHeld(rng: Rng, n: number, run: Run): HeldId[] {
  const owned = new Set([...run.heldBag, ...run.party.map((m) => m.held).filter(Boolean)]);
  const pool = HELD.filter((h) => !owned.has(h.id));
  const w = (h: (typeof HELD)[number]) => ({ common: 50, uncommon: 32, rare: 14 })[h.rarity];
  const out: HeldId[] = [];
  for (let guard = 0; out.length < n && guard < 40 && pool.length; guard++) {
    const h = rng.weighted(pool, w);
    if (!out.includes(h.id)) out.push(h.id);
  }
  return out;
}

// ───────── 보상 화면 ─────────

export function takeRewardCard(run: Run, idx: number | null) {
  if (run.phase.t !== 'reward') return;
  if (idx !== null) {
    const c = run.phase.cards[idx];
    if (c) addCard(run, c.id, 1, c.plus);
  }
  run.phase.cards = [];
}

export function takeRewardHeld(run: Run, id: HeldId | null) {
  if (run.phase.t !== 'reward') return;
  if (id) run.heldBag.push(id);
  run.phase.held = [];
}

// ───────── 파티 관리 ─────────

export function releaseMon(run: Run, uid: number) {
  const mon = run.party.find((m) => m.uid === uid);
  if (!mon || run.party.length <= 1) return;
  if (mon.held) run.heldBag.push(mon.held);
  run.party = run.party.filter((m) => m.uid !== uid);
  const line = species(mon.sp).line;
  if (!run.party.some((m) => species(m.sp).line === line)) {
    run.deck = run.deck.filter((c) => {
      const u = cardDef(c.id).user;
      return !(u !== 'any' && 'line' in u && u.line === line);
    });
  }
  placePending(run);
}

/** 대기 중인 몬스터를 보내거나 파티의 누군가와 바꾼다 */
export function resolvePending(run: Run, pendingUid: number, replaceUid: number | null) {
  const p = run.pending.find((m) => m.uid === pendingUid);
  if (!p) return;
  if (replaceUid === null) {
    run.pending = run.pending.filter((m) => m.uid !== pendingUid);
    return;
  }
  releaseMon(run, replaceUid);
  run.pending = run.pending.filter((m) => m.uid !== pendingUid);
  joinParty(run, p);
}

export function equip(run: Run, monUid: number, item: HeldId | null) {
  const mon = run.party.find((m) => m.uid === monUid);
  if (!mon) return;
  if (item && !run.heldBag.includes(item)) return;
  if (mon.held) run.heldBag.push(mon.held);
  mon.held = item;
  if (item) run.heldBag.splice(run.heldBag.indexOf(item), 1);
}

export function canEvolve(run: Run, mon: Mon): 'cond' | 'stone' | null {
  const evo = species(mon.sp).evo;
  if (!evo) return null;
  if (run.floor >= evo.floor && mon.wins >= evo.wins) return 'cond';
  if (run.stones > 0) return 'stone';
  return null;
}

export function evolve(run: Run, monUid: number): string | null {
  const mon = run.party.find((m) => m.uid === monUid);
  if (!mon) return null;
  const how = canEvolve(run, mon);
  if (!how) return null;
  if (how === 'stone') run.stones--;
  const oldMax = monMaxHp(mon);
  const to = species(mon.sp).evo!.to;
  mon.sp = to;
  mon.hp = Math.max(1, mon.hp + (monMaxHp(mon) - oldMax));
  for (const id of species(to).learn) addCard(run, id, 1);
  run.stats.evolved.push(to);
  return to;
}

// ───────── 휴식방 ─────────

export function restHeal(run: Run) {
  if (run.phase.t !== 'rest' || run.phase.done) return;
  for (const m of run.party) m.hp = Math.min(monMaxHp(m), m.hp + Math.ceil(monMaxHp(m) * 0.5));
  run.phase.done = true;
}

export function restUpgrade(run: Run, cardUid: number) {
  if (run.phase.t !== 'rest' || run.phase.done) return;
  const c = run.deck.find((d) => d.uid === cardUid);
  if (!c || c.plus) return;
  c.plus = true;
  run.phase.done = true;
}

// ───────── 보물방 ─────────

export function takeTreasure(run: Run, choice: HeldId | 'gold') {
  if (run.phase.t !== 'treasure' || run.phase.taken) return;
  if (choice === 'gold') run.gold += run.phase.gold;
  else run.heldBag.push(choice);
  run.phase.taken = true;
}

// ───────── 상점 ─────────

function makeShop(run: Run, rng: Rng): ShopItem[] {
  const price = { common: 35, uncommon: 55, rare: 85, starter: 30, boss: 999 } as const;
  const cards = rewardCards(run, rng, 1).map((c) => ({ k: 'card' as const, card: { ...c, uid: -10 - Math.abs(c.uid) }, price: price[cardDef(c.id).rarity] + (c.plus ? 25 : 0) + rng.int(-5, 5), sold: false }));
  const held = pickHeld(rng, 2, run).map((id) => {
    const r = HELD.find((h) => h.id === id)!.rarity;
    return { k: 'held' as const, id, price: ({ common: 60, uncommon: 85, rare: 120 })[r] + rng.int(-8, 8), sold: false };
  });
  return [
    ...cards, ...held,
    { k: 'stone', price: 110, sold: false },
    { k: 'heal', price: 35, sold: false },
    { k: 'remove', price: 50, sold: false },
  ];
}

export function buy(run: Run, idx: number, arg?: number): boolean {
  if (run.phase.t !== 'shop') return false;
  const it = run.phase.stock[idx];
  if (!it || it.sold || run.gold < it.price) return false;
  switch (it.k) {
    case 'card': addCard(run, it.card.id, 1, it.card.plus); break;
    case 'held': run.heldBag.push(it.id); break;
    case 'stone': run.stones++; break;
    case 'heal': for (const m of run.party) m.hp = Math.min(monMaxHp(m), m.hp + Math.ceil(monMaxHp(m) * 0.3)); break;
    case 'remove': {
      if (arg === undefined || run.deck.length <= 5) return false;
      run.deck = run.deck.filter((c) => c.uid !== arg);
      break;
    }
  }
  run.gold -= it.price;
  it.sold = true;
  return true;
}

// ───────── 이벤트 ─────────

export interface EventDef {
  id: string;
  title: string;
  text: string;
  options: { label: string; hint: string; can?: (run: Run) => boolean; act: (run: Run, rng: Rng) => string }[];
}

export const EVENTS: EventDef[] = [
  {
    id: 'spring', title: '신비한 샘', text: '푸르게 빛나는 샘이 있다. 바닥에는 동전이 잔뜩 깔려 있다.',
    options: [
      { label: '물을 마신다', hint: '파티 전체 HP 50% 회복', act: (run) => { for (const m of run.party) m.hp = Math.min(monMaxHp(m), m.hp + Math.ceil(monMaxHp(m) * 0.5)); return '시원한 물이 온몸에 퍼졌다. 모두 기운을 차렸다!'; } },
      { label: '동전을 던지며 소원을 빈다', hint: '25골드를 내고 지닌 물건 1개', can: (run) => run.gold >= 25,
        act: (run, rng) => { run.gold -= 25; const h = pickHeld(rng, 1, run)[0]; if (!h) return '아무 일도 일어나지 않았다...'; run.heldBag.push(h); return `샘 바닥에서 ${HELD.find((x) => x.id === h)!.name}이(가) 떠올랐다!`; } },
      { label: '동전을 줍는다', hint: '골드를 얻지만 누군가 화를 낼지도', act: (run, rng) => {
        const g = rng.int(30, 55); run.gold += g;
        if (rng.chance(0.5)) { for (const m of run.party) m.hp = Math.max(1, m.hp - Math.ceil(monMaxHp(m) * 0.15)); return `${g}골드를 주웠지만, 샘의 정령이 물벼락을 내렸다! (파티 HP 15% 감소)`; }
        return `${g}골드를 주웠다. 아무도 보지 못한 것 같다.`;
      } },
    ],
  },
  {
    id: 'altar', title: '낡은 제단', text: '카드를 바치라는 글귀가 새겨진 제단이 있다.',
    options: [
      { label: '카드 한 장을 바친다', hint: '무작위 카드 1장이 사라지고, 다른 카드 2장이 강화된다', can: (run) => run.deck.length > 6,
        act: (run, rng) => {
          const victim = rng.pick(run.deck);
          run.deck = run.deck.filter((c) => c !== victim);
          const ups = rng.sample(run.deck.filter((c) => !c.plus), 2);
          for (const u of ups) u.plus = true;
          return `${cardDef(victim.id).name}을(를) 바쳤다. ${ups.map((u) => cardDef(u.id).name).join(', ')}이(가) 빛나기 시작했다!`;
        } },
      { label: '그냥 지나간다', hint: '', act: () => '제단을 뒤로하고 길을 서둘렀다.' },
    ],
  },
  {
    id: 'lost', title: '길 잃은 몬스터', text: '배고파 보이는 야생 몬스터가 이쪽을 바라보고 있다.',
    options: [
      { label: '먹이를 나눠 준다', hint: '20골드, 동료가 될지도', can: (run) => run.gold >= 20,
        act: (run, rng) => {
          run.gold -= 20;
          const pool = SPECIES.filter((s) => s.wild && s.stage === 1 && run.floor >= s.wild[0] - 1).map((s) => s.id);
          const sp = rng.pick(pool);
          if (rng.chance(0.7)) {
            const mon = newMon(run, sp, 0.8);
            run.pending.push(mon);
            run.stats.captured.push(sp);
            placePending(run);
            return `${species(sp).name}이(가) 고마워하며 따라왔다!`;
          }
          return `${species(sp).name}은(는) 먹이만 먹고 달아났다...`;
        } },
      { label: '조용히 지나간다', hint: '', act: () => '몬스터는 아쉬운 듯 바라보다 사라졌다.' },
    ],
  },
  {
    id: 'trainer', title: '떠돌이 수련가', text: '"내 수련법을 알려 줄까? 공짜는 아니지만."',
    options: [
      { label: '수련을 받는다', hint: '40골드, 카드 1장 강화', can: (run) => run.gold >= 40 && run.deck.some((c) => !c.plus),
        act: (run, rng) => { run.gold -= 40; const c = rng.pick(run.deck.filter((d) => !d.plus)); c.plus = true; return `${cardDef(c.id).name}이(가) 강화되었다!`; } },
      { label: '대련을 청한다', hint: '파티 HP 20% 감소, 모두 승리 +1', act: (run) => {
        for (const m of run.party) { m.hp = Math.max(1, m.hp - Math.ceil(monMaxHp(m) * 0.2)); m.wins++; }
        return '힘든 대련이었지만 모두 한층 성장했다! (진화 조건 승리 +1)';
      } },
      { label: '거절한다', hint: '', act: () => '"아쉽군. 다음에 또 보자."' },
    ],
  },
];

export const EVENT_IDS = EVENTS.map((e) => e.id);

export function resolveEvent(run: Run, optIdx: number): string | null {
  if (run.phase.t !== 'event' || run.phase.resolved) return null;
  const ev = EVENTS.find((e) => e.id === (run.phase as { id: string }).id)!;
  const opt = ev.options[optIdx];
  if (!opt || (opt.can && !opt.can(run))) return null;
  const text = withRng(run, (rng) => opt.act(run, rng));
  run.phase.resolved = text;
  return text;
}

// ───────── 점수 ─────────

export function score(run: Run): number {
  const s = run.stats;
  let base = (run.floor - 1) * 100 + s.battles * 15 + s.elites * 40 + s.captured.length * 20 + s.evolved.length * 30;
  if (s.bossBeaten) base += 1000 + Math.max(0, 600 - s.turns * 4);
  return Math.round(base * DIFF_INFO[run.difficulty].score * (1 + 0.1 * run.ascension));
}

export function enemyPreviewHp(sp: string, mult: number) { return maxHpOf(species(sp), mult); }
