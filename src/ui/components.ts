import { STAT_NAME, STATUS_INFO, type CardDef, type Stat } from '../data/cards';
import { HELD_MAP } from '../data/items';
import { species } from '../data/species';
import { ELEM_INFO } from '../data/types';
import { defOf } from '../engine/battle';
import { monLevel, monMaxHp, statOf, monMult, type DeckCard, type Fighter, type Mon } from '../engine/state';
import { clear, h } from './dom';
import { spriteEl } from './sprite';
import { cardLines, catText, elemChip, targetText, userText } from './text';

// ───────── 카드 ─────────

export function cardEl(dcOrDef: DeckCard | CardDef, o: { why?: string | null; sel?: boolean; onclick?: () => void; mini?: boolean; hint?: string } = {}) {
  const def = 'kind' in dcOrDef ? dcOrDef : defOf(dcOrDef);
  const plus = !('kind' in dcOrDef) && dcOrDef.plus;
  const color = def.kind === 'skill' ? ELEM_INFO[def.elem].color : undefined;
  return h('button', {
    class: `card kind-${def.kind}${o.why ? ' off' : ''}${o.sel ? ' sel' : ''}${o.mini ? ' mini' : ''}`,
    style: color ? `--ec:${color}` : undefined,
    onclick: o.onclick,
    title: o.why ?? undefined,
  },
    def.power > 0 ? h('span', { class: 'pw' }, def.power) : null,
    h('div', { class: `cname${plus ? ' plus' : ''}` }, def.name),
    h('div', { class: 'meta' },
      def.kind === 'skill' ? elemChip(def.elem, true) : null,
      h('span', { class: 'chip' }, catText(def)),
      targetText(def) ? h('span', { class: 'chip' }, targetText(def)) : null,
    ),
    h('div', { class: 'lines' }, cardLines(def).map((l) => h('div', null, l))),
    o.why ? h('div', { class: 'why' }, o.why) : o.hint ? h('div', { class: 'why', style: 'color:var(--gold)' }, o.hint) : null,
    h('div', { class: 'user' }, userText(def)),
  );
}

// ───────── 전투 몬스터 ─────────

export interface FighterRefs { root: HTMLElement; spr: HTMLElement; img: HTMLImageElement; info: HTMLElement; fill: HTMLElement; ghost: HTMLElement; shield: HTMLElement; hpText: HTMLElement; tags: HTMLElement; intent: HTMLElement | null }

export function spriteScale(sp: string, mobile: boolean) {
  const s = species(sp);
  const base = s.boss ? 5 : 4;
  return mobile ? base - 2 : base;
}

export function fighterEl(f: Fighter, mobile: boolean): FighterRefs {
  const img = spriteEl(f.sp, spriteScale(f.sp, mobile), { flip: f.side === 'enemy' });
  const spr = h('div', { class: 'spr' }, img);
  const fill = h('i');
  const ghost = h('b');
  const shield = h('s');
  const hpText = h('div', { class: 'hptext' });
  const tags = h('div', { class: 'tags' });
  const intent = f.side === 'enemy' ? h('div', { class: 'intent hidden' }) : null;
  const sp = species(f.sp);
  const info = h('div', { class: 'info' },
    h('div', { class: 'name' },
      f.boss ? h('span', { class: 'boss-crown' }, '♛') : f.elite ? h('span', { class: 'boss-crown', title: '강적' }, '★') : null,
      sp.name,
      sp.types.map((t) => elemChip(t, true)),
      f.held ? h('span', { class: 'held-ico', title: `${HELD_MAP[f.held].name}: ${HELD_MAP[f.held].desc}` }, HELD_MAP[f.held].icon) : null,
    ),
    h('div', { class: 'hpbar' }, ghost, fill, shield),
    hpText,
    tags,
    intent,
  );
  const root = h('div', { class: 'fighter', 'data-id': f.id }, spr, info);
  const refs: FighterRefs = { root, spr, img, info, fill, ghost, shield, hpText, tags, intent };
  updateFighter(refs, f);
  return refs;
}

export function hpColor(r: number) { return r > 0.5 ? 'var(--hp-hi)' : r > 0.2 ? 'var(--hp-mid)' : 'var(--hp-lo)'; }

export function updateFighter(r: FighterRefs, f: Fighter) {
  const ratio = Math.min(1, Math.max(0, f.hp / f.maxHp));
  r.fill.style.width = `${ratio * 100}%`;
  r.fill.style.background = hpColor(ratio);
  r.ghost.style.width = `${ratio * 100}%`;
  r.shield.style.width = `${Math.min(1, f.shield / f.maxHp) * 100}%`;
  r.hpText.textContent = '';
  r.hpText.append(h('span', null, `HP ${f.hp}/${f.maxHp}`), f.shield ? h('span', { style: 'color:var(--blue)' }, `🛡${f.shield}`) : '');
  clear(r.tags);
  if (f.status) r.tags.append(h('span', { class: 'chip', style: `color:${STATUS_INFO[f.status].color};border-color:${STATUS_INFO[f.status].color}`, title: STATUS_INFO[f.status].desc }, STATUS_INFO[f.status].short));
  if (f.rage) r.tags.append(h('span', { class: 'chip', style: 'color:#ff5d5d;border-color:#ff5d5d' }, '분노'));
  if (f.lock) r.tags.append(h('span', { class: 'chip', style: 'color:var(--gold)' }, '고정'));
  for (const [s, v] of Object.entries(f.stages) as [Stat, number][]) {
    if (!v) continue;
    r.tags.append(h('span', { class: `chip tag-stage${v < 0 ? ' neg' : ''}` }, `${STAT_NAME[s]}${v > 0 ? '▲' : '▼'}${Math.abs(v)}`));
  }
  r.root.classList.toggle('dead', f.hp <= 0 && !f.captured);
  r.root.classList.toggle('gone', f.captured);
}

// ───────── 파티 몬스터 패널 ─────────

export function monPanel(m: Mon, extra?: Node | null) {
  const sp = species(m.sp);
  const max = monMaxHp(m);
  const ratio = Math.min(1, Math.max(0, m.hp / max));
  const mult = monMult(m);
  const stats: Stat[] = ['atk', 'def', 'sat', 'sdf', 'spe'];
  return h('div', { class: 'panel mon-card' },
    h('div', { class: 'spr' }, spriteEl(m.sp, 3)),
    h('div', { class: 'col grow', style: 'gap:4px' },
      h('div', { class: 'row', style: 'gap:6px' }, h('b', null, sp.name), h('span', { class: 'dim small' }, `Lv.${monLevel(m)}`), sp.types.map((t) => elemChip(t, true))),
      h('div', { class: 'hpbar' }, h('i', { style: `width:${ratio * 100}%;background:${hpColor(ratio)}` })),
      h('div', { class: 'hptext' }, h('span', null, m.hp <= 0 ? '쓰러짐' : `HP ${m.hp}/${max}`), h('span', null, `승리 ${m.wins}`)),
      h('div', { class: 'small dim' }, stats.map((s) => `${STAT_NAME[s]} ${statOf(sp, s, mult * (s === 'atk' ? 1 : 1))}`).join(' · ')),
      h('div', { class: 'small' }, m.held ? h('span', { class: 'gold' }, `${HELD_MAP[m.held].icon} ${HELD_MAP[m.held].name}`) : h('span', { class: 'mute' }, '지닌 물건 없음')),
      sp.evo ? h('div', { class: 'small mute' }, `진화: ${species(sp.evo.to).name} (${sp.evo.floor}층 이상, 승리 ${sp.evo.wins}회)`) : null,
      extra ?? null,
    ),
  );
}

// ───────── 모달, 토스트 ─────────

export function modal(content: Node, o: { onClose?: () => void; closable?: boolean } = {}): () => void {
  const bg = h('div', { class: 'modal-bg' });
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); o.onClose?.(); };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && o.closable !== false) close(); };
  bg.addEventListener('click', (e) => { if (e.target === bg && o.closable !== false) close(); });
  document.addEventListener('keydown', onKey);
  bg.append(h('div', { class: 'panel modal' }, content));
  document.body.append(bg);
  return close;
}

let toastWrap: HTMLElement | null = null;
export function toast(text: string, ms = 2200) {
  if (!toastWrap) { toastWrap = h('div', { class: 'toast-wrap' }); document.body.append(toastWrap); }
  const t = h('div', { class: 'toast' }, text);
  toastWrap.append(t);
  setTimeout(() => t.remove(), ms);
}
