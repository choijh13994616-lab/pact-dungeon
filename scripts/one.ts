import { species } from '../src/data/species';
import { defOf, Engine, type Ev } from '../src/engine/battle';
import { enterDoor, newRun } from '../src/engine/run';
const run = newRun({ starter: 'kongbul', difficulty: 'normal', seed: 'T2', daily: false, ascension: 0 });
const log = (evs: Ev[], e: Engine) => { for (const v of evs) console.log('  ', JSON.stringify(v)); void e; };
const e0 = enterDoor(run, 0);
const e = new Engine(run, run.battle!);
log(e0, e);
for (const f of [...e.b.allies, ...e.b.enemies]) console.log(f.id, species(f.sp).name, f.hp, f.mult.toFixed(2), ['atk','def','sat','sdf','spe'].map((s) => Math.round(e.stat(f, s as any))).join('/'));
let g = 0;
while (!e.b.over && g++ < 30) {
  console.log('hand', e.b.hand.map((c) => c.id).join(','));
  const me = e.b.turn!;
  const i = e.b.hand.findIndex((c) => defOf(c).power > 0 && !e.unusable(me, defOf(c)));
  const foe = e.foes(e.f(me))[0];
  const evs = i >= 0 ? e.playCard(i, defOf(e.b.hand[i]).target === 'enemy' ? foe.id : null) : e.basic(foe.id);
  log(evs, e);
}
