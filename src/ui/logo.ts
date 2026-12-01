// 타이틀 로고 '펫 던전'.
// '펫'은 고양이 귀가 달린 말랑한 분홍 글자, '던전'은 피가 흘러내리는 뼛빛 석조 글자.
// 뒤에는 돌 아치와 횃불 두 개, 아치 위로 몬스터 한 마리가 빼꼼 내다본다.
import { h } from './dom';
import { spriteEl } from './sprite';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(markup: string, cls: string, viewBox: string): SVGSVGElement {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('class', cls);
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('shape-rendering', 'crispEdges');
  el.innerHTML = markup;
  return el;
}

/** 돌 아치: 벽돌 줄눈과 금 간 쐐기돌, 안쪽은 핏빛으로 어둡게 빛난다 */
function arch(): SVGSVGElement {
  const bricks: string[] = [];
  // 아치를 따라 벽돌을 반원으로 늘어놓는다
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    const x = 160 + Math.cos(a) * 128;
    const y = 150 - Math.sin(a) * 118;
    const deg = (-a * 180) / Math.PI + 90;
    const key = i === 6;
    bricks.push(`<rect x="${(x - (key ? 15 : 12)).toFixed(1)}" y="${(y - 10).toFixed(1)}" width="${key ? 30 : 24}" height="20" rx="2" transform="rotate(${deg.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${key ? '#4a3f45' : i % 2 ? '#352d33' : '#3d343b'}" stroke="#0b080c" stroke-width="2"/>`);
  }
  return svg(`
    <defs>
      <radialGradient id="pd-gate" cx="50%" cy="85%" r="70%">
        <stop offset="0" stop-color="#5a1420" stop-opacity=".9"/>
        <stop offset=".55" stop-color="#1c0a10" stop-opacity=".95"/>
        <stop offset="1" stop-color="#07050a"/>
      </radialGradient>
    </defs>
    <path d="M44 190 V150 A116 106 0 0 1 276 150 V190 Z" fill="url(#pd-gate)"/>
    ${bricks.join('')}
    <path d="M154 30 l4 8 -3 6 5 7" stroke="#0b080c" stroke-width="2" fill="none"/>
    <rect x="18" y="150" width="34" height="40" fill="#3a3238" stroke="#0b080c" stroke-width="2"/>
    <rect x="268" y="150" width="34" height="40" fill="#3a3238" stroke="#0b080c" stroke-width="2"/>
    <path d="M18 166 h34 M268 172 h34 M35 150 v16 M285 150 v22" stroke="#0b080c" stroke-width="2"/>
  `, 'logo-arch', '0 0 320 190');
}

/** 도트 횃불: 받침과 일렁이는 불꽃 */
function torch(side: 'l' | 'r'): HTMLElement {
  return h('div', { class: `logo-torch ${side}` },
    h('div', { class: 'glow' }),
    h('div', { class: 'flame' }, h('i'), h('i'), h('i')),
    h('div', { class: 'cup' }),
    h('div', { class: 'stick' }),
  );
}

export function logoEl(): HTMLElement {
  const peek = h('div', { class: 'logo-peek' }, spriteEl('kongbul', 3));
  return h('div', { class: 'logo', role: 'img', 'aria-label': '펫 던전' },
    arch(),
    torch('l'),
    torch('r'),
    peek,
    h('h1', { class: 'logo-title' },
      h('span', { class: 'pet' }, h('i', { class: 'ear l' }), h('i', { class: 'ear r' }), '펫', h('b', { class: 'heart' }, '♥')),
      h('span', { class: 'dungeon' }, '던전', h('i', { class: 'drip d1' }), h('i', { class: 'drip d2' }), h('i', { class: 'drip d3' })),
    ),
    h('div', { class: 'logo-ribbon' }, h('span', null, 'PET DUNGEON')),
  );
}
