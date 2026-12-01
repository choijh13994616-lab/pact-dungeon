// 자동 플레이로 엔진 오류와 밸런스를 확인한다.  npm run sim -- [판 수]
import { species } from '../src/data/species';
import { defOf, Engine, BASIC_ATTACK } from '../src/engine/battle';
import {
  buy, canEvolve, enterDoor, equip, evolve, finishBattle, newRun, nextFloor, resolveEvent, resolvePending,
  restHeal, restUpgrade, takeRewardCard, takeRewardHeld, takeTreasure, EVENTS,
} from '../src/engine/run';
import { monMaxHp, type Difficulty, type Run } from '../src/engine/state';

function partyHpRatio(run: Run) {
  return run.party.reduce((s, m) => s + m.hp, 0) / run.party.reduce((s, m) => s + monMaxHp(m), 0);
}

function botTurn(e: Engine) {
  const b = e.b;
  const me = e.f(b.turn!);
  const foes = e.foes(me);
  const allies = e.friends(me);
  const opts: { i: number; t: string | null; v: number }[] = [];
  b.hand.forEach((dc, i) => {
    const d = defOf(dc);
    if (e.unusable(me.id, d)) return;
    const ts = e.targets(me.id, d);
    const tlist = ts.length ? ts : [null];
    for (const t of tlist) {
      let v = 0;
      if (d.kind === 'pact') {
        const f = e.f(t!);
        v = e.run.party.length + e.run.pending.length < 3 && f.hp / f.maxHp < 0.4 ? 60 : -1;
      } else if (d.power > 0) {
        const list = d.target === 'allEnemies' ? foes : t ? [e.f(t)] : [];
        for (const f of list) v += Math.min(f.hp, e.calcDamage(me, f, d, false).dmg) * (f.hp <= e.calcDamage(me, f, d, false).dmg ? 1.5 : 1);
      } else {
        for (const ef of d.effects) {
          if (ef.k === 'heal') {
            const list = d.target === 'allAllies' ? allies : t ? [e.f(t)] : [me];
            v += list.reduce((s, f) => s + Math.min(f.maxHp - f.hp, f.maxHp * ef.pct) * (f.hp / f.maxHp < 0.5 ? 1.5 : 0.6), 0);
          }
          if (ef.k === 'shield') v += 10;
          if (ef.k === 'stage') v += ef.d > 0 ? (b.round <= 2 ? 14 : 6) : 9;
          if (ef.k === 'status') v += t && !e.f(t).status ? 20 : 0;
          if (ef.k === 'draw') v += 12;
          if (ef.k === 'revive') v += 80;
          if (ef.k === 'cure') v += allies.some((a) => a.status) ? 15 : 0;
        }
      }
      opts.push({ i, t, v });
    }
  });
  const best = opts.sort((a, b2) => b2.v - a.v)[0];
  const basicV = Math.max(...foes.map((f) => e.calcDamage(me, f, BASIC_ATTACK, false).dmg));
  if (!best || best.v < basicV) {
    const t = foes.reduce((lo, f) => (f.hp < lo.hp ? f : lo), foes[0]);
    return e.basic(t.id);
  }
  return e.playCard(best.i, best.t);
}

function playRun(starter: string, diff: Difficulty, seed: string) {
  const run = newRun({ starter, difficulty: diff, seed, daily: false, ascension: 0 });
  for (let step = 0; step < 2000; step++) {
    const ph = run.phase;
    if (ph.t === 'over') return { run, victory: ph.victory };
    if (ph.t === 'doors') {
      const low = partyHpRatio(run) < 0.5 || run.party.some((m) => canEvolve(run, m) === 'cond');
      let idx = run.doors.findIndex((d) => (low ? d.kind === 'rest' : d.kind === 'elite' && partyHpRatio(run) > 0.8));
      if (idx < 0) idx = run.doors.findIndex((d) => d.kind === 'battle');
      if (idx < 0) idx = 0;
      enterDoor(run, idx);
      continue;
    }
    if (ph.t === 'battle') {
      const e = new Engine(run, run.battle!);
      if (run.battle!.round === 0) e.start();
      if (TRACE) console.log(`F${run.floor} ${run.room} party[${run.party.map((m) => `${species(m.sp).name}${m.hp}/${monMaxHp(m)}${m.held ? '*' : ''}`).join(' ')}] vs [${run.battle!.enemies.map((f) => `${species(f.sp).name}${f.hp}`).join(' ')}] deck${run.deck.length}`);
      let g = 0;
      while (!run.battle!.over && g++ < 300) botTurn(e);
      if (TRACE && run.room === 'boss') { const bb = run.battle!; console.log(`  -> ${bb.over} round ${bb.round} boss ${bb.enemies.map((f) => `${species(f.sp).name} ${f.hp}/${f.maxHp} rage:${f.rage}`).join(',')} pens ${bb.penalties}`); }
      if (!run.battle!.over) { const bb = run.battle!; throw new Error('battle stuck ' + JSON.stringify([...bb.allies, ...bb.enemies].map((f) => [f.sp, f.hp, f.maxHp, f.status, f.shield, f.stages])) + ' hand ' + bb.hand.map((c) => c.id).join(',') + ' draw ' + bb.draw.length + ' disc ' + bb.discard.length + ' round ' + bb.round); }
      finishBattle(run);
      continue;
    }
    if (ph.t === 'reward') {
      takeRewardCard(run, ph.cards.length ? 0 : null);
      takeRewardHeld(run, ph.held[0] ?? null);
      for (const p of [...run.pending]) resolvePending(run, p.uid, null);
      autoEquip(run);
      nextFloor(run);
      continue;
    }
    if (ph.t === 'rest') {
      for (const m of run.party) if (canEvolve(run, m) === 'cond' || (canEvolve(run, m) === 'stone')) evolve(run, m.uid);
      if (partyHpRatio(run) < 0.75) restHeal(run);
      else { const c = run.deck.find((d) => !d.plus); if (c) restUpgrade(run, c.uid); else restHeal(run); }
      nextFloor(run);
      continue;
    }
    if (ph.t === 'treasure') { takeTreasure(run, ph.held[0] ?? 'gold'); autoEquip(run); nextFloor(run); continue; }
    if (ph.t === 'shop') {
      ph.stock.forEach((it, i) => { if (it.k === 'heal' && partyHpRatio(run) < 0.6) buy(run, i); if (it.k === 'held') buy(run, i); });
      autoEquip(run); nextFloor(run); continue;
    }
    if (ph.t === 'event') {
      const ev = EVENTS.find((x) => x.id === ph.id)!;
      const i = ev.options.findIndex((o) => !o.can || o.can(run));
      resolveEvent(run, i);
      for (const p of [...run.pending]) resolvePending(run, p.uid, null);
      nextFloor(run); continue;
    }
    throw new Error('unknown phase ' + ph.t);
  }
  throw new Error('run stuck');
}

function autoEquip(run: Run) {
  for (const m of run.party) if (!m.held && run.heldBag.length) equip(run, m.uid, run.heldBag[0]);
}

const N = Number(process.argv[2] ?? 100);
const TRACE = process.argv[3] === 'trace';
if (TRACE) { for (let i = 0; i < 12; i++) { try { const r = playRun('pongdang', 'easy', 'T' + i); console.log('==> ', r.victory, r.run.floor, r.run.stats.turns); } catch (e) { console.log(e); } } process.exit(0); }
const starters = ['kongbul', 'pongdang', 'ssiatbuk', 'jeongu'];
const diffs: Difficulty[] = ['easy', 'normal', 'hard'];
for (const diff of diffs) {
  const row: string[] = [];
  for (const st of starters) {
    let wins = 0, floors = 0, party = 0, errors = 0; const deaths: Record<string, number> = {}; let evo = 0;
    for (let i = 0; i < N; i++) {
      try {
        const { run, victory } = playRun(st, diff, `${st}-${diff}-${i}`);
        if (victory) wins++;
        evo += run.stats.evolved.length;
        floors += run.floor;
        if (!victory && process.argv[3] === 'deaths') { const k = `${run.floor}${run.room?.[0]}`; deaths[k] = (deaths[k] ?? 0) + 1; }
        party += run.party.length;
      } catch (err) {
        errors++;
        if (errors === 1) console.error(st, diff, i, err);
      }
    }
    if (process.argv[3] === 'deaths') console.log(diff, st, JSON.stringify(deaths));
    row.push(`${species(st).name} 승률 ${((wins / N) * 100).toFixed(0)}% 평균층 ${(floors / N).toFixed(1)} 파티 ${(party / N).toFixed(1)} 진화 ${(evo / N).toFixed(1)}${errors ? ` 오류 ${errors}` : ''}`);
  }
  console.log(`[${diff}] ` + row.join(' | '));
}
