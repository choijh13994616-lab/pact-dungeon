import { card as cardDef, upgraded, type CardDef, type Stat, type Status } from '../data/cards';
import type { HeldId } from '../data/items';
import { species } from '../data/species';
import { typeMult, type Elem } from '../data/types';
import { Rng } from './rng';
import {
  HAND_MAX, maxHpOf, monMaxHp, monMult, newStages, stageMult, statOf,
  type BattleState, type DeckCard, type Fighter, type Mon, type Run,
} from './state';

export type DmgSrc = 'burn' | 'poison' | 'recoil' | 'fog' | 'thorn' | 'charm';

export type Ev =
  | { t: 'round'; n: number }
  | { t: 'turn'; who: string }
  | { t: 'use'; who: string; name: string; elem: Elem; cat: CardDef['cat']; kind: CardDef['kind']; targets: string[] }
  | { t: 'dmg'; who: string; amount: number; hp: number; shield: number; eff: number; crit: boolean; src?: DmgSrc }
  | { t: 'block'; who: string; amount: number; shield: number }
  | { t: 'heal'; who: string; amount: number; hp: number }
  | { t: 'shield'; who: string; amount: number; shield: number }
  | { t: 'status'; who: string; s: Status | null }
  | { t: 'stage'; who: string; stat: Stat; d: number }
  | { t: 'faint'; who: string }
  | { t: 'revive'; who: string; hp: number }
  | { t: 'skip'; who: string; reason: 'sleep' | 'para' }
  | { t: 'pact'; who: string; ok: boolean; shakes: number }
  | { t: 'rage'; who: string }
  | { t: 'item'; who: string; item: HeldId; text: string }
  | { t: 'draw'; n: number }
  | { t: 'msg'; text: string }
  | { t: 'end'; result: 'win' | 'lose' };

export const BASIC_ATTACK: CardDef = {
  id: '__basic', name: '기본 공격', kind: 'skill', elem: 'normal', cat: 'phys', power: 35,
  target: 'enemy', user: 'any', rarity: 'starter', effects: [], contact: true,
};

export function defOf(dc: DeckCard): CardDef {
  return dc.plus ? upgraded(cardDef(dc.id)) : cardDef(dc.id);
}

export function allyFighter(m: Mon, i: number): Fighter {
  return baseFighter(`a${i}`, 'ally', m.sp, Math.min(m.hp, monMaxHp(m)), monMaxHp(m), monMult(m), m.held, m.uid);
}

export function enemyFighter(i: number, sp: string, mult: number, opts: { elite?: boolean; boss?: boolean } = {}): Fighter {
  const hp = maxHpOf(species(sp), mult * (opts.boss ? 2.1 : 1));
  const f = baseFighter(`e${i}`, 'enemy', sp, hp, hp, mult, null);
  f.elite = !!opts.elite; f.boss = !!opts.boss;
  return f;
}

function baseFighter(id: string, side: Fighter['side'], sp: string, hp: number, maxHp: number, mult: number, held: HeldId | null, monUid?: number): Fighter {
  return {
    id, side, sp, hp, maxHp, mult, held, monUid, stages: newStages(), status: null, sleep: 0, shield: 0,
    acted: false, lock: null, used: {}, rage: false, boss: false, elite: false, captured: false, intent: null,
  };
}

export class Engine {
  rng: Rng;
  ev: Ev[] = [];

  constructor(public run: Run, public b: BattleState) {
    this.rng = new Rng(run.rng);
  }

  private flush(): Ev[] {
    this.run.rng = this.rng.state;
    const e = this.ev;
    this.ev = [];
    return e;
  }

  // ───────── 조회 ─────────

  all(): Fighter[] { return [...this.b.allies, ...this.b.enemies]; }
  f(id: string): Fighter { return this.all().find((x) => x.id === id)!; }
  up(f: Fighter): boolean { return f.hp > 0 && !f.captured; }
  living(side: Fighter['side']): Fighter[] {
    return (side === 'ally' ? this.b.allies : this.b.enemies).filter((x) => this.up(x));
  }
  foes(f: Fighter): Fighter[] { return this.living(f.side === 'ally' ? 'enemy' : 'ally'); }
  friends(f: Fighter): Fighter[] { return this.living(f.side); }
  handMax(): number { return this.b.penalties.includes('pressure') ? HAND_MAX - 1 : HAND_MAX; }

  stat(f: Fighter, s: Stat): number {
    let v = statOf(species(f.sp), s, f.mult) * stageMult(f.stages[s]);
    if (s === 'spe') {
      if (f.status === 'para') v *= 0.5;
      if (f.held === 'scarf') v *= 1.5;
    }
    if (s === 'sdf' && f.held === 'vest') v *= 1.5;
    if ((s === 'def' || s === 'sdf') && f.held === 'cocoon' && species(f.sp).evo) v *= 1.4;
    if ((s === 'atk' || s === 'sat') && f.rage) v *= 1.2;
    return v;
  }

  /** 이 카드를 낼 수 없는 이유 (낼 수 있으면 null) */
  unusable(userId: string, def: CardDef): string | null {
    const u = this.f(userId);
    const sp = species(u.sp);
    if (def.user !== 'any') {
      if ('line' in def.user && def.user.line !== sp.line) return `${lineName(def.user.line)} 계열 전용`;
      if ('elem' in def.user && !sp.types.includes(def.user.elem)) return '속성이 맞지 않음';
    }
    if (def.kind === 'skill' && def.cat === 'status' && u.held === 'vest') return '강철 조끼 때문에 변화 기술 불가';
    if (u.lock && def.kind === 'skill' && def.power > 0 && def.id !== u.lock) return '외골수 물건으로 고정됨';
    if (def.kind === 'pact') {
      if (!this.foes(u).some((e) => !e.boss)) return '계약할 수 있는 상대가 없음';
    }
    if (def.target === 'deadAlly' && !this.b.allies.some((a) => a.hp <= 0)) return '쓰러진 동료가 없음';
    return null;
  }

  /** 대상 후보. 빈 배열이면 대상 선택이 필요 없다 */
  targets(userId: string, def: CardDef): string[] {
    const u = this.f(userId);
    switch (def.target) {
      case 'enemy': return this.foes(u).filter((e) => def.kind !== 'pact' || !e.boss).map((e) => e.id);
      case 'ally': return this.friends(u).map((a) => a.id);
      case 'deadAlly': return this.b.allies.filter((a) => a.hp <= 0).map((a) => a.id);
      default: return [];
    }
  }

  // ───────── 진행 ─────────

  start(): Ev[] {
    this.b.draw = this.rng.shuffle([...this.run.deck]);
    this.ev.push({ t: 'msg', text: this.b.kind === 'boss' ? '던전의 주인이 모습을 드러냈다!' : '야생 몬스터가 나타났다!' });
    this.beginRound();
    this.advance();
    return this.flush();
  }

  private beginRound() {
    const b = this.b;
    b.round++;
    this.run.stats.turns++;
    this.ev.push({ t: 'round', n: b.round });
    for (const f of this.all()) f.acted = false;

    if (b.round > 20) {
      this.ev.push({ t: 'msg', text: '던전이 흔들린다! 모두가 지쳐 간다...' });
      for (const f of this.all()) if (this.up(f)) this.damage(f, Math.max(1, Math.floor(f.maxHp * 0.08 * (b.round - 20))), { src: 'fog' });
      if (this.checkEnd()) return;
    }

    if (b.penalties.includes('fog')) {
      for (const a of this.living('ally')) {
        if (a.held === 'boots') continue;
        this.damage(a, Math.max(1, Math.floor(a.maxHp * 0.05)), { src: 'fog' });
      }
      if (this.checkEnd()) return;
    }

    this.drawCards(this.handMax() - b.hand.length);

    for (const e of this.living('enemy')) e.intent = this.chooseIntent(e);

    const order = this.all().filter((f) => this.up(f)).map((f) => {
      let s = this.stat(f, 'spe') + this.rng.next();
      if (f.held === 'quick_bell' && this.rng.chance(0.2)) {
        s += 1e6;
        this.ev.push({ t: 'item', who: f.id, item: 'quick_bell', text: '선수 방울이 울렸다!' });
      }
      return { f, s };
    });
    order.sort((x, y) => y.s - x.s);
    const queue = order.map((o) => o.f.id);
    // 분노한 보스는 한 라운드에 두 번 움직인다 (두 번째는 맨 끝)
    for (const e of this.living('enemy')) if (e.boss && e.rage) queue.push(e.id);
    b.queue = queue;
  }

  private drawCards(n: number) {
    const b = this.b;
    let drawn = 0;
    for (let i = 0; i < n; i++) {
      if (!b.draw.length) {
        if (!b.discard.length) break;
        b.draw = this.rng.shuffle(b.discard);
        b.discard = [];
        this.ev.push({ t: 'msg', text: '버린 카드를 섞어 덱을 다시 만들었다.' });
      }
      const c = b.draw.pop()!;
      if (b.hand.length >= this.handMax()) { b.discard.push(c); continue; }
      b.hand.push(c);
      drawn++;
    }
    if (drawn) this.ev.push({ t: 'draw', n: drawn });
  }

  /** 아군 차례가 올 때까지 (또는 전투가 끝날 때까지) 진행 */
  private advance() {
    const b = this.b;
    for (let guard = 0; guard < 500; guard++) {
      if (b.over) return;
      if (!b.queue.length) {
        this.endRound();
        if (this.checkEnd()) return;
        this.beginRound();
        if (b.over) return;
        continue;
      }
      const id = b.queue.shift()!;
      const f = this.f(id);
      if (!this.up(f)) continue;
      b.turn = id;
      this.ev.push({ t: 'turn', who: id });
      if (f.shield) { f.shield = 0; this.ev.push({ t: 'shield', who: id, amount: 0, shield: 0 }); }
      if (!this.canAct(f)) { f.acted = true; b.turn = null; continue; }
      if (f.side === 'ally') return; // 입력 대기
      this.enemyAct(f);
      f.acted = true;
      b.turn = null;
      if (this.checkEnd()) return;
    }
  }

  private canAct(f: Fighter): boolean {
    if (f.status === 'sleep') {
      f.sleep--;
      if (f.sleep > 0) { this.ev.push({ t: 'skip', who: f.id, reason: 'sleep' }); return false; }
      f.status = null;
      this.ev.push({ t: 'status', who: f.id, s: null });
      this.ev.push({ t: 'msg', text: `${nameOf(f)}이(가) 잠에서 깼다!` });
    }
    if (f.status === 'para' && this.rng.chance(0.25)) {
      this.ev.push({ t: 'skip', who: f.id, reason: 'para' });
      return false;
    }
    return true;
  }

  private endRound() {
    for (const f of this.all()) {
      if (!this.up(f)) continue;
      if (f.status === 'burn') this.damage(f, Math.max(1, Math.floor(f.maxHp / 16)), { src: 'burn' });
      else if (f.status === 'poison') this.damage(f, Math.max(1, Math.floor(f.maxHp / 8)), { src: 'poison' });
      if (this.up(f) && f.held === 'lunchbox' && f.hp < f.maxHp) {
        this.heal(f, Math.max(1, Math.floor(f.maxHp / 12)));
      }
    }
  }

  private checkEnd(): boolean {
    const b = this.b;
    if (b.over) return true;
    if (!this.living('enemy').length) { b.over = 'win'; this.ev.push({ t: 'end', result: 'win' }); }
    else if (!this.living('ally').length) { b.over = 'lose'; this.ev.push({ t: 'end', result: 'lose' }); }
    if (b.over) b.turn = null;
    return !!b.over;
  }

  // ───────── 플레이어 행동 ─────────

  playCard(handIdx: number, targetId: string | null): Ev[] {
    const b = this.b;
    const userId = b.turn;
    if (!userId || b.over) throw new Error('not your turn');
    const dc = b.hand[handIdx];
    if (!dc) throw new Error('no card');
    const def = defOf(dc);
    const why = this.unusable(userId, def);
    if (why) throw new Error(why);
    const cands = this.targets(userId, def);
    if (cands.length && (!targetId || !cands.includes(targetId))) throw new Error('bad target');

    b.hand.splice(handIdx, 1);
    const user = this.f(userId);
    const consumed = this.use(user, def, targetId);
    if (consumed) {
      this.run.deck = this.run.deck.filter((c) => c.uid !== dc.uid);
    } else if (def.exhaust) b.exhausted.push(dc);
    else b.discard.push(dc);

    this.finishTurn(user);
    return this.flush();
  }

  basic(targetId: string): Ev[] {
    const userId = this.b.turn;
    if (!userId) throw new Error('not your turn');
    const user = this.f(userId);
    this.use(user, BASIC_ATTACK, targetId);
    this.finishTurn(user);
    return this.flush();
  }

  private finishTurn(user: Fighter) {
    user.acted = true;
    this.b.turn = null;
    if (!this.checkEnd()) this.advance();
  }

  // ───────── 카드 효과 ─────────

  /** 카드를 쓴다. 계약 성공으로 카드가 소모되면 true */
  private use(user: Fighter, def: CardDef, targetId: string | null): boolean {
    let targets: Fighter[];
    switch (def.target) {
      case 'enemy': case 'ally': case 'deadAlly': targets = targetId ? [this.f(targetId)] : []; break;
      case 'allEnemies': targets = this.foes(user); break;
      case 'allAllies': targets = this.friends(user); break;
      case 'self': targets = [user]; break;
      default: targets = [];
    }
    this.ev.push({ t: 'use', who: user.id, name: def.name, elem: def.elem, cat: def.cat, kind: def.kind, targets: targets.map((t) => t.id) });

    if (def.kind === 'pact') return this.pact(user, def, targets[0]);

    let dealt = 0;
    if (def.power > 0) {
      for (const t of targets) {
        if (!this.up(t)) continue;
        const r = this.calcDamage(user, t, def, true);
        if (r.eff === 0) continue;
        const lost = this.damage(t, r.dmg, { eff: r.eff, crit: r.crit, attacker: user, contact: def.contact });
        dealt += lost;
        if (user.side === 'ally') this.run.stats.damage += lost;
        if (this.up(t) && r.eff > 1 && t.held === 'counter_ins' && !t.used.ins) {
          t.used.ins = true;
          this.ev.push({ t: 'item', who: t.id, item: 'counter_ins', text: '역습 보험 발동!' });
          this.stage(t, 'atk', 2); this.stage(t, 'sat', 2);
        }
        for (const e of def.effects) {
          if (!this.up(t)) break;
          if (e.k === 'status' && e.to === 'target' && this.rng.chance(e.chance)) this.inflict(t, e.s);
          if (e.k === 'stage' && e.to === 'target' && this.rng.chance(e.chance ?? 1)) this.stage(t, e.stat, e.d);
        }
      }
      if (user.held && ['band', 'specs', 'scarf'].includes(user.held) && !user.lock && def.kind === 'skill' && def.id !== '__basic') {
        user.lock = def.id;
        this.ev.push({ t: 'item', who: user.id, item: user.held, text: `${def.name}(으)로 고정!` });
      }
    }

    for (const e of def.effects) {
      switch (e.k) {
        case 'status':
          if (def.power === 0 && e.to === 'target') for (const t of targets) { if (this.up(t) && this.rng.chance(e.chance)) this.inflict(t, e.s, true); }
          if (e.to === 'self' && this.up(user) && this.rng.chance(e.chance)) this.inflict(user, e.s);
          break;
        case 'stage': {
          if (e.chance !== undefined && !this.rng.chance(e.chance)) break;
          let who: Fighter[] = [];
          if (e.to === 'self') who = [user];
          else if (e.to === 'allies') who = this.friends(user);
          else if (e.to === 'enemies') who = this.foes(user);
          else if (e.to === 'target' && def.power === 0) who = targets;
          for (const w of who) if (this.up(w)) this.stage(w, e.stat, e.d);
          break;
        }
        case 'heal': for (const t of targets) if (this.up(t)) this.heal(t, Math.floor(t.maxHp * e.pct)); break;
        case 'drain': if (dealt && this.up(user)) this.heal(user, Math.max(1, Math.floor(dealt * e.pct))); break;
        case 'recoil': if (dealt && this.up(user)) this.damage(user, Math.max(1, Math.floor(dealt * e.pct)), { src: 'recoil' }); break;
        case 'shield':
          for (const t of targets) if (this.up(t)) {
            const amt = Math.floor(t.maxHp * e.pct);
            t.shield += amt;
            this.ev.push({ t: 'shield', who: t.id, amount: amt, shield: t.shield });
          }
          break;
        case 'draw': if (user.side === 'ally') this.drawCards(e.n); break;
        case 'cure':
          for (const t of targets) if (this.up(t) && t.status) { t.status = null; t.sleep = 0; this.ev.push({ t: 'status', who: t.id, s: null }); }
          break;
        case 'cleanse':
          for (const t of targets) if (this.up(t)) {
            for (const s of Object.keys(t.stages) as Stat[]) if (t.stages[s] < 0) { this.ev.push({ t: 'stage', who: t.id, stat: s, d: -t.stages[s] }); t.stages[s] = 0; }
          }
          break;
        case 'revive':
          for (const t of targets) if (t.hp <= 0) {
            t.hp = Math.max(1, Math.floor(t.maxHp * e.pct));
            t.status = null; t.stages = newStages(); t.acted = true;
            this.ev.push({ t: 'revive', who: t.id, hp: t.hp });
          }
          break;
      }
    }

    if (dealt && user.held === 'fang' && this.up(user)) {
      const h = Math.max(1, Math.floor(dealt / 6));
      if (user.hp < user.maxHp) this.heal(user, h);
    }
    if (def.power > 0 && user.held === 'rage_charm' && this.up(user)) {
      this.damage(user, Math.max(1, Math.floor(user.maxHp / 10)), { src: 'charm' });
    }
    return false;
  }

  calcDamage(user: Fighter, t: Fighter, def: CardDef, roll: boolean): { dmg: number; eff: number; crit: boolean } {
    const phys = def.cat === 'phys';
    let A = this.stat(user, phys ? 'atk' : 'sat');
    const D = this.stat(t, phys ? 'def' : 'sdf');
    if (phys && user.status === 'burn') A *= 0.5;
    let power = def.power;
    if (def.priority && !t.acted) power *= 1.5;
    const base = (power * A / D) / 4.5 + 2;
    const stab = species(user.sp).types.includes(def.elem) ? 1.2 : 1;
    const eff = typeMult(def.elem, species(t.sp).types);
    let item = 1;
    if (user.held === 'rage_charm') item *= 1.3;
    if (user.held === 'band' && phys) item *= 1.5;
    if (user.held === 'specs' && !phys) item *= 1.5;
    if (user.held === 'weak_trinket' && eff > 1) item *= 1.25;
    let crit = false;
    let rand = 0.95;
    if (roll) {
      let cc = def.critUp ? 1 / 6 : 1 / 16;
      if (user.held === 'scope') cc += 1 / 6;
      crit = this.rng.chance(cc);
      rand = 0.9 + this.rng.next() * 0.1;
    }
    const dmg = Math.max(1, Math.floor(base * stab * eff * item * (crit ? 1.5 : 1) * rand));
    return { dmg, eff, crit };
  }

  private damage(t: Fighter, amount: number, o: { src?: DmgSrc; eff?: number; crit?: boolean; attacker?: Fighter; contact?: boolean }): number {
    if (!this.up(t)) return 0;
    let amt = amount;
    if (t.shield && !o.src) {
      const blocked = Math.min(t.shield, amt);
      t.shield -= blocked;
      amt -= blocked;
      if (blocked) this.ev.push({ t: 'block', who: t.id, amount: blocked, shield: t.shield });
    }
    if (amt >= t.hp && t.hp === t.maxHp && t.held === 'sash' && !t.used.sash && !o.src) {
      t.used.sash = true;
      amt = t.hp - 1;
      this.ev.push({ t: 'item', who: t.id, item: 'sash', text: '버팀 부적으로 버텼다!' });
    }
    const lost = Math.min(t.hp, amt);
    t.hp -= lost;
    if (lost > 0 || !o.src) this.ev.push({ t: 'dmg', who: t.id, amount: lost, hp: t.hp, shield: t.shield, eff: o.eff ?? 1, crit: !!o.crit, src: o.src });
    if (t.hp <= 0) {
      t.hp = 0; t.status = null; t.shield = 0;
      this.ev.push({ t: 'faint', who: t.id });
      if (t.side === 'ally') this.run.stats.faints++;
    } else {
      if (t.boss && !t.rage && t.hp <= t.maxHp / 2) {
        t.rage = true;
        this.ev.push({ t: 'rage', who: t.id });
      }
      if (t.held === 'berry_heal' && !t.used.berry && t.hp < t.maxHp / 2) {
        t.used.berry = true;
        this.ev.push({ t: 'item', who: t.id, item: 'berry_heal', text: '회복 열매를 먹었다!' });
        this.heal(t, Math.floor(t.maxHp * 0.3));
      }
    }
    if (o.attacker && o.contact && t.held === 'thorn_armor' && this.up(o.attacker) && lost > 0) {
      this.ev.push({ t: 'item', who: t.id, item: 'thorn_armor', text: '가시 갑옷에 찔렸다!' });
      this.damage(o.attacker, Math.max(1, Math.floor(o.attacker.maxHp / 6)), { src: 'thorn' });
    }
    return lost;
  }

  private heal(t: Fighter, amount: number) {
    let amt = amount;
    if (t.side === 'ally' && this.b.penalties.includes('cursed_ground')) amt = Math.floor(amt / 2);
    const got = Math.min(t.maxHp - t.hp, Math.max(0, amt));
    t.hp += got;
    this.ev.push({ t: 'heal', who: t.id, amount: got, hp: t.hp });
  }

  private inflict(t: Fighter, s: Status, announceFail = false) {
    if (t.status) { if (announceFail) this.ev.push({ t: 'msg', text: `${nameOf(t)}에게는 효과가 없었다.` }); return; }
    const types = species(t.sp).types;
    if ((s === 'burn' && types.includes('fire')) || (s === 'para' && types.includes('spark')) ) {
      if (announceFail) this.ev.push({ t: 'msg', text: `${nameOf(t)}에게는 효과가 없었다.` });
      return;
    }
    if (t.boss && s === 'sleep') { if (announceFail) this.ev.push({ t: 'msg', text: '보스는 잠들지 않는다!' }); return; }
    t.status = s;
    if (s === 'sleep') t.sleep = this.rng.int(2, 3);
    this.ev.push({ t: 'status', who: t.id, s });
    if (t.held === 'berry_cure' && !t.used.cure) {
      t.used.cure = true;
      t.status = null; t.sleep = 0;
      this.ev.push({ t: 'item', who: t.id, item: 'berry_cure', text: '정화 열매로 나았다!' });
      this.ev.push({ t: 'status', who: t.id, s: null });
    }
  }

  private stage(t: Fighter, s: Stat, d: number) {
    const before = t.stages[s];
    t.stages[s] = Math.max(-6, Math.min(6, before + d));
    const real = t.stages[s] - before;
    this.ev.push({ t: 'stage', who: t.id, stat: s, d: real });
  }

  private pact(_user: Fighter, def: CardDef, t: Fighter | undefined): boolean {
    if (!t || !this.up(t) || t.boss) { this.ev.push({ t: 'msg', text: '계약할 수 없다!' }); return false; }
    const sp = species(t.sp);
    let p = sp.pact * (def.pactRate ?? 1) * (1 - 0.8 * (t.hp / t.maxHp)) * (t.status ? 1.5 : 1) * (t.elite ? 0.6 : 1) + 0.04;
    p = Math.max(0.03, Math.min(0.95, p));
    const ok = this.rng.chance(p);
    const shakes = ok ? 3 : Math.min(2, Math.floor(this.rng.next() * 3 * p + this.rng.next()));
    this.ev.push({ t: 'pact', who: t.id, ok, shakes });
    if (ok) {
      t.captured = true;
      this.b.pacted.push(t.id);
      this.checkEnd();
    }
    return ok;
  }

  // ───────── 적 인공지능 ─────────

  private chooseIntent(e: Fighter): { card: string; target: string } {
    const moves = species(e.sp).moves.map((id) => cardDef(id));
    const smart = e.elite || e.boss;
    const opts: { card: string; target: string; score: number }[] = [];
    for (const m of moves) {
      if (m.power > 0) {
        if (m.target === 'allEnemies') {
          const s = this.living('ally').reduce((acc, a) => acc + this.attackScore(e, a, m, smart), 0) * 0.9;
          opts.push({ card: m.id, target: '*', score: s });
        } else {
          for (const a of this.living('ally')) opts.push({ card: m.id, target: a.id, score: this.attackScore(e, a, m, smart) });
        }
      } else {
        opts.push({ card: m.id, target: this.supportTarget(e, m), score: this.supportScore(e, m) });
      }
    }
    if (!opts.length) return { card: moves[0].id, target: this.living('ally')[0]?.id ?? '*' };
    let pick;
    if (smart) {
      pick = opts.reduce((best, o) => (o.score * (0.85 + this.rng.next() * 0.3) > best.score ? o : best), opts[0]);
    } else {
      pick = this.rng.weighted(opts, (o) => Math.max(1, o.score) ** 0.7);
    }
    return { card: pick.card, target: pick.target };
  }

  private attackScore(e: Fighter, a: Fighter, m: CardDef, smart: boolean): number {
    const { dmg } = this.calcDamage(e, a, m, false);
    let s = dmg;
    if (smart) {
      if (dmg >= a.hp) s *= 1.8;
      s *= 1 + (1 - a.hp / a.maxHp) * 0.5;
    }
    return s;
  }

  private supportScore(e: Fighter, m: CardDef): number {
    let s = 0;
    for (const ef of m.effects) {
      if (ef.k === 'stage' && ef.to === 'self') s += e.stages[ef.stat] < 2 ? 14 : 0;
      if (ef.k === 'stage' && (ef.to === 'enemies' || ef.to === 'target')) s += this.living('ally').some((a) => a.stages[ef.stat] > -2) ? 12 : -5;
      if (ef.k === 'status') s += this.living('ally').some((a) => !a.status) ? 22 : -5;
      if (ef.k === 'heal') s += (1 - Math.min(...this.friends(e).map((f) => f.hp / f.maxHp))) * 45;
      if (ef.k === 'shield') s += 12;
      if (ef.k === 'cleanse') s += Object.values(e.stages).some((v) => v < 0) ? 18 : 0;
    }
    if (e.boss && m.id === 'boss_roar' && e.rage && e.stages.atk < 1) s += 30;
    return s;
  }

  private supportTarget(e: Fighter, m: CardDef): string {
    if (m.target === 'self') return e.id;
    if (m.target === 'ally') {
      const fr = this.friends(e);
      return fr.reduce((lo, f) => (f.hp / f.maxHp < lo.hp / lo.maxHp ? f : lo), fr[0]).id;
    }
    if (m.target === 'enemy') {
      const al = this.living('ally').filter((a) => !a.status);
      return (al.length ? this.rng.pick(al) : this.rng.pick(this.living('ally'))).id;
    }
    return '*';
  }

  private enemyAct(e: Fighter) {
    let intent = e.intent ?? this.chooseIntent(e);
    const def = cardDef(intent.card);
    let target: string | null = intent.target === '*' ? null : intent.target;
    if (def.target === 'enemy') {
      const t = target ? this.f(target) : null;
      if (!t || !this.up(t) || t.side !== 'ally') {
        const al = this.living('ally');
        if (!al.length) return;
        target = al.reduce((best, a) => (this.attackScore(e, a, def, true) > this.attackScore(e, best, def, true) ? a : best), al[0]).id;
      }
    } else if (def.target === 'ally') {
      target = this.supportTarget(e, def);
    }
    this.use(e, def, target);
    e.intent = null;
  }
}

export function nameOf(f: Fighter): string { return species(f.sp).name; }

export function lineName(line: string): string { return species(line).name; }
