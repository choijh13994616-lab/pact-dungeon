import { STAT_NAME, STATUS_INFO, card as cardDef } from '../data/cards';
import { species } from '../data/species';
import { ELEM_INFO } from '../data/types';
import { BASIC_ATTACK, defOf, Engine, type Ev } from '../engine/battle';
import { PENALTY_INFO, type BattleState, type Fighter, type Run } from '../engine/state';
import { cardEl, fighterEl, toast, updateFighter, type FighterRefs } from './components';
import { clear, flash, h, sleep } from './dom';
import { sfx } from './sfx';
import { spriteEl } from './sprite';
import { josa } from './text';

interface Ctx {
  run: Run;
  save: () => void;
  onSeen: (ids: string[]) => void;
  onEnd: () => void;
  openDeck: () => void;
}

const isMobile = () => window.matchMedia('(max-width: 720px)').matches;

export function mountBattle(root: HTMLElement, ctx: Ctx) {
  const run = ctx.run;
  const b = run.battle!;
  const engine = new Engine(run, b);
  let busy = false;
  let sel: number | 'basic' | null = null;
  let refs = new Map<string, FighterRefs>();
  let mirror: BattleState = structuredClone(b);

  const top = h('div', { class: 'battle-top' });
  const field = h('div', { class: 'field' });
  const msg = h('div', { class: 'panel msgbar' });
  const handzone = h('div', { class: 'handzone' });
  const wrap = h('div', { class: 'battle' }, top, field, msg, handzone);
  clear(root);
  root.append(wrap);

  ctx.onSeen(b.enemies.map((e) => e.sp));

  const name = (id: string) => species(findM(id).sp).name;
  function findM(id: string): Fighter { return [...mirror.allies, ...mirror.enemies].find((f) => f.id === id)!; }
  function say(html: string | Node) { clear(msg); msg.append(typeof html === 'string' ? html : html); }

  // ───────── 그리기 ─────────

  function drawField(state: BattleState) {
    clear(field);
    refs = new Map();
    const mobile = isMobile();
    const allies = h('div', { class: 'side allies' });
    const enemies = h('div', { class: 'side enemies' });
    for (const f of state.allies) { const r = fighterEl(f, mobile); refs.set(f.id, r); allies.append(r.root); }
    for (const f of state.enemies) { const r = fighterEl(f, mobile); refs.set(f.id, r); enemies.append(r.root); }
    field.append(allies, enemies);
    drawIntents(state);
    markTurn(state.turn);
  }

  function drawIntents(state: BattleState) {
    for (const e of state.enemies) {
      const r = refs.get(e.id);
      if (!r?.intent) continue;
      clear(r.intent);
      if (!e.intent || e.hp <= 0 || e.captured) { r.intent.classList.add('hidden'); continue; }
      const def = cardDef(e.intent.card);
      const tgt = e.intent.target === '*' ? (def.target === 'allEnemies' ? '아군 전체' : '') : e.intent.target === e.id ? '자신' : species([...state.allies, ...state.enemies].find((f) => f.id === e.intent!.target)?.sp ?? e.sp).name;
      r.intent.classList.remove('hidden');
      r.intent.append(h('span', { style: `color:${ELEM_INFO[def.elem].color}` }, def.power > 0 ? '⚔' : '✦'), `${def.name}${def.power ? ` ${def.power}` : ''}`, tgt ? ` → ${tgt}` : '');
    }
  }

  function markTurn(id: string | null) {
    for (const [fid, r] of refs) r.root.classList.toggle('turn', fid === id);
  }

  function drawTop(state: BattleState) {
    clear(top);
    top.append(h('span', { class: 'chip' }, `${run.floor}층 · ${state.kind === 'boss' ? '보스' : state.kind === 'elite' ? '강적' : '전투'}`), h('span', { class: 'chip' }, `라운드 ${state.round}`));
    for (const p of state.penalties) top.append(h('span', { class: 'penalty', title: PENALTY_INFO[p].desc }, `☠ ${PENALTY_INFO[p].name}`));
    const order = h('div', { class: 'order', title: '행동 순서' }, h('span', { class: 'small dim' }, '순서'));
    const ids = [state.turn, ...state.queue].filter(Boolean) as string[];
    for (const id of ids.slice(0, 8)) {
      const f = [...state.allies, ...state.enemies].find((x) => x.id === id);
      if (!f || f.hp <= 0 || f.captured) continue;
      order.append(h('div', { class: `o ${f.side}` }, spriteEl(f.sp, 1, { flip: f.side === 'enemy' })));
    }
    top.append(order);
  }

  function drawHand() {
    clear(handzone);
    const turnId = b.turn;
    const playable = !busy && !b.over && !!turnId;
    const hand = h('div', { class: 'hand' });
    b.hand.forEach((dc, i) => {
      const def = defOf(dc);
      const why = turnId ? engine.unusable(turnId, def) : null;
      hand.append(cardEl(dc, {
        why: playable ? why : null,
        sel: sel === i,
        hint: sel === i && !engine.targets(turnId!, def).length ? '한 번 더 누르면 사용' : undefined,
        onclick: () => { if (playable && !why) pick(i); },
      }));
    });
    const basic = h('button', { class: `btn basic-btn${sel === 'basic' ? ' primary' : ''}`, disabled: !playable, onclick: () => pick('basic'), title: '카드 없이 약하게 공격' },
      h('b', null, '기본 공격'), h('span', { class: 'small dim' }, `위력 ${BASIC_ATTACK.power}`));
    const pile = h('div', { class: 'pile' },
      h('button', { class: 'btn sm ghost', onclick: () => ctx.openDeck() }, `덱 ${b.draw.length}`),
      h('span', { class: 'dim' }, `버림 ${b.discard.length}`),
      b.exhausted.length ? h('span', { class: 'mute' }, `소멸 ${b.exhausted.length}`) : null,
    );
    handzone.append(hand, h('div', { class: 'actions' }, basic, pile));
    drawTargets();
  }

  function drawTargets() {
    for (const r of refs.values()) r.root.classList.remove('targetable', 'friend');
    if (sel === null || !b.turn) return;
    const list = sel === 'basic' ? engine.targets(b.turn, BASIC_ATTACK) : engine.targets(b.turn, defOf(b.hand[sel]));
    for (const id of list) {
      const r = refs.get(id);
      if (!r) continue;
      r.root.classList.add('targetable');
      if (id.startsWith('a')) r.root.classList.add('friend');
    }
  }

  function prompt() {
    if (b.over || !b.turn) return;
    const f = b.allies.find((a) => a.id === b.turn);
    if (f) say(h('span', null, h('b', { class: 'gold' }, species(f.sp).name), `${josa(species(f.sp).name, '은', '는')} 무엇을 할까? `, h('span', { class: 'dim small' }, '카드를 고르세요')));
  }

  function full() {
    mirror = structuredClone(b);
    drawTop(b);
    drawField(b);
    drawHand();
    prompt();
  }

  // ───────── 입력 ─────────

  field.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest('.fighter') as HTMLElement | null;
    if (!el || busy || sel === null || !b.turn) return;
    const id = el.dataset.id!;
    if (!el.classList.contains('targetable')) return;
    if (sel === 'basic') act(() => engine.basic(id));
    else { const i = sel; act(() => engine.playCard(i, id)); }
  });

  function pick(i: number | 'basic') {
    sfx.click();
    if (!b.turn) return;
    if (sel === i) {
      if (i !== 'basic' && !engine.targets(b.turn, defOf(b.hand[i])).length) { act(() => engine.playCard(i, null)); return; }
      sel = null;
    } else sel = i;
    drawHand();
    if (sel !== null) {
      const def = sel === 'basic' ? BASIC_ATTACK : defOf(b.hand[sel]);
      const ts = engine.targets(b.turn, def);
      if (ts.length === 1 && def.target !== 'enemy') { /* 대상이 하나뿐이어도 직접 고르게 둔다 */ }
      say(ts.length ? `${def.name}: 대상을 고르세요` : `${def.name}: 한 번 더 누르면 사용`);
    } else prompt();
  }

  const onKey = (e: KeyboardEvent) => {
    if (busy || !document.body.contains(wrap)) { if (!document.body.contains(wrap)) document.removeEventListener('keydown', onKey); return; }
    if (e.key === 'Escape') { sel = null; drawHand(); prompt(); }
    const n = Number(e.key);
    if (n >= 1 && n <= b.hand.length) {
      const def = defOf(b.hand[n - 1]);
      if (b.turn && !engine.unusable(b.turn, def)) pick(n - 1);
    }
  };
  document.addEventListener('keydown', onKey);

  async function act(fn: () => Ev[]) {
    if (busy) return;
    mirror = structuredClone(b);
    let evs: Ev[];
    try { evs = fn(); } catch (err) { toast(String((err as Error).message)); return; }
    sel = null;
    busy = true;
    drawHand();
    ctx.save();
    await play(evs);
    busy = false;
    after();
  }

  function after() {
    if (b.over) {
      document.removeEventListener('keydown', onKey);
      ctx.onEnd();
      return;
    }
    full();
  }

  // ───────── 연출 ─────────

  function floatText(id: string, text: string, cls: string) {
    const r = refs.get(id);
    if (!r) return;
    const t = h('div', { class: `float ${cls}` }, text);
    r.spr.append(t);
    setTimeout(() => t.remove(), 1000);
  }

  function burst(id: string, color: string) {
    const r = refs.get(id);
    if (!r) return;
    const fx = h('div', { class: 'fx' }, h('div', { class: 'burst', style: `--fxc:${color}` }));
    r.spr.append(fx);
    setTimeout(() => fx.remove(), 450);
  }

  function apply(id: string, fn: (f: Fighter) => void) {
    const f = findM(id);
    if (!f) return;
    fn(f);
    const r = refs.get(id);
    if (r) updateFighter(r, f);
  }

  async function play(evs: Ev[]) {
    let lastElem = '#fff';
    for (const e of evs) {
      switch (e.t) {
        case 'msg': say(e.text); await sleep(650); break;
        case 'round':
          mirror.round = e.n;
          for (const f of [...mirror.allies, ...mirror.enemies]) f.intent = null;
          drawTop({ ...mirror, queue: [] , turn: null });
          break;
        case 'draw': break;
        case 'turn': {
          markTurn(e.who);
          const f = findM(e.who);
          if (f.side === 'enemy') {
            const real = b.enemies.find((x) => x.id === e.who);
            if (real) { /* 의도는 이미 실행 중 */ }
            await sleep(220);
          }
          break;
        }
        case 'use': {
          const f = findM(e.who);
          lastElem = ELEM_INFO[e.elem].color;
          const who = species(f.sp).name;
          say(h('span', null, h('b', null, who), `의 `, h('b', { style: `color:${lastElem}` }, e.name), '!'));
          const r = refs.get(e.who);
          if (r) flash(r.spr, f.side === 'ally' ? 'lunge-r' : 'lunge-l', 360);
          if (e.kind === 'skill' && e.cat !== 'status') sfx.card(); else sfx.card();
          await sleep(380);
          break;
        }
        case 'dmg': {
          const r = refs.get(e.who);
          apply(e.who, (f) => { f.hp = e.hp; f.shield = e.shield; });
          if (e.src) {
            const why = { burn: '화상 피해', poison: '독 피해', recoil: '반동', fog: '독 안개', thorn: '가시 피해', charm: '부적의 대가' }[e.src];
            floatText(e.who, `-${e.amount}`, 'small');
            if (r) flash(r.spr, 'hit', 400);
            say(`${name(e.who)}${josa(name(e.who), '은', '는')} ${why}를 입었다!`);
            sfx.weak();
            await sleep(520);
            break;
          }
          burst(e.who, lastElem);
          if (r) flash(r.spr, 'hit', 400);
          const big = e.eff > 1 || e.crit;
          floatText(e.who, `-${e.amount}`, big ? 'big' : e.eff < 1 ? 'small' : 'dmg');
          if (big) { sfx.bigHit(); flash(field, 'screen-shake', 300); } else if (e.eff < 1) sfx.weak(); else sfx.hit();
          const notes: string[] = [];
          if (e.crit) notes.push('급소에 맞았다!');
          if (e.eff > 1) notes.push('효과가 굉장했다!');
          if (e.eff < 1) notes.push('효과가 별로인 듯하다...');
          if (notes.length) say(h('span', { class: e.eff > 1 || e.crit ? 'eff-good' : 'eff-bad' }, notes.join(' ')));
          await sleep(notes.length ? 650 : 420);
          break;
        }
        case 'block':
          apply(e.who, (f) => { f.shield = e.shield; });
          floatText(e.who, `막음 ${e.amount}`, 'block');
          sfx.shield();
          await sleep(300);
          break;
        case 'heal': {
          apply(e.who, (f) => { f.hp = e.hp; });
          const r = refs.get(e.who);
          if (r) flash(r.spr, 'heal-glow', 600);
          floatText(e.who, `+${e.amount}`, 'heal');
          sfx.heal();
          await sleep(450);
          break;
        }
        case 'shield':
          apply(e.who, (f) => { f.shield = e.shield; });
          if (e.amount > 0) { floatText(e.who, `보호막 ${e.amount}`, 'block'); sfx.shield(); await sleep(380); }
          break;
        case 'status': {
          apply(e.who, (f) => { f.status = e.s; });
          if (e.s) {
            const r = refs.get(e.who);
            if (r) flash(r.spr, 'hit', 400);
            floatText(e.who, STATUS_INFO[e.s].name, 'info');
            say(`${name(e.who)}${josa(name(e.who), '은', '는')} ${STATUS_INFO[e.s].name} 상태가 되었다!`);
            sfx.status();
            await sleep(600);
          }
          break;
        }
        case 'stage': {
          apply(e.who, (f) => { f.stages[e.stat] += e.d; });
          const r = refs.get(e.who);
          if (e.d === 0) { say(`${name(e.who)}의 ${STAT_NAME[e.stat]}${josa(STAT_NAME[e.stat], '은', '는')} 더 변하지 않는다!`); await sleep(500); break; }
          if (r) flash(r.spr, e.d > 0 ? 'buff-glow' : 'hit', 500);
          floatText(e.who, `${STAT_NAME[e.stat]}${e.d > 0 ? '▲' : '▼'}${Math.abs(e.d) > 1 ? Math.abs(e.d) : ''}`, 'info');
          (e.d > 0 ? sfx.buff : sfx.debuff)();
          await sleep(420);
          break;
        }
        case 'faint': {
          const r = refs.get(e.who);
          say(`${name(e.who)}${josa(name(e.who), '은', '는')} 쓰러졌다!`);
          sfx.faint();
          if (r) flash(r.img, 'faint-anim', 700);
          await sleep(750);
          apply(e.who, (f) => { f.hp = 0; f.status = null; f.shield = 0; });
          break;
        }
        case 'revive':
          apply(e.who, (f) => { f.hp = e.hp; });
          say(`${name(e.who)}${josa(name(e.who), '이', '가')} 다시 일어났다!`);
          sfx.heal();
          await sleep(600);
          break;
        case 'skip':
          say(e.reason === 'sleep' ? `${name(e.who)}${josa(name(e.who), '은', '는')} 쿨쿨 잠들어 있다.` : `${name(e.who)}${josa(name(e.who), '은', '는')} 몸이 저려서 움직일 수 없다!`);
          await sleep(600);
          break;
        case 'pact': await playPact(e.who, e.ok, e.shakes); break;
        case 'rage': {
          const r = refs.get(e.who);
          apply(e.who, (f) => { f.rage = true; });
          sfx.rage();
          if (r) flash(r.spr, 'rage-anim', 800);
          flash(field, 'screen-shake', 300);
          say(h('b', { style: 'color:#ff5d5d' }, `${name(e.who)}${josa(name(e.who), '이', '가')} 분노했다! 이제 한 라운드에 두 번 움직인다!`));
          await sleep(1000);
          break;
        }
        case 'item':
          floatText(e.who, e.text, 'info');
          say(`${name(e.who)}: ${e.text}`);
          await sleep(550);
          break;
        case 'end':
          if (e.result === 'win') { sfx.win(); say(h('b', { class: 'gold' }, '전투에서 이겼다!')); }
          else { sfx.lose(); say(h('b', { style: 'color:#ff5d5d' }, '파티가 전멸했다...')); }
          await sleep(1400);
          break;
      }
    }
  }

  async function playPact(id: string, ok: boolean, shakes: number) {
    const r = refs.get(id);
    say(`${name(id)}에게 계약서를 내밀었다...`);
    if (!r) return;
    const seal = h('div', { class: 'pact-seal' }, '📜');
    r.spr.append(seal);
    await sleep(500);
    r.img.style.opacity = '0.25';
    for (let i = 0; i < shakes; i++) {
      flash(seal, 'shake', 350);
      sfx.pactShake();
      await sleep(550);
    }
    if (ok) {
      sfx.pactOk();
      seal.textContent = '✨';
      say(h('b', { class: 'gold' }, `${name(id)}${josa(name(id), '과', '와')} 계약에 성공했다! 전투가 끝나면 동료가 된다.`));
      apply(id, (f) => { f.captured = true; });
      await sleep(1100);
    } else {
      sfx.pactFail();
      r.img.style.opacity = '';
      say(`${name(id)}${josa(name(id), '은', '는')} 계약서를 찢어 버렸다!`);
      await sleep(800);
    }
    seal.remove();
  }

  // ───────── 시작 ─────────

  if (b.round === 0) {
    mirror = structuredClone(b);
    drawTop(b);
    drawField(b);
    drawHand();
    busy = true;
    const evs = engine.start();
    ctx.save();
    void play(evs).then(() => { busy = false; after(); });
  } else {
    full();
  }
}
