import { SPRITES } from '../data/sprites';

const OUTLINE = '#140c1c';
const cache = new Map<string, { url: string; w: number; h: number }>();

/** 도트 그림을 그려서 data URL 로 돌려준다. 테두리는 자동으로 붙인다. */
export function spriteImage(id: string, opts: { flip?: boolean; silhouette?: boolean } = {}) {
  const key = `${id}|${opts.flip ? 1 : 0}|${opts.silhouette ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const def = SPRITES[id];
  if (!def) throw new Error(`no sprite ${id}`);
  const rows = def.rows;
  const w0 = Math.max(...rows.map((r) => r.length));
  const h0 = rows.length;
  const w = w0 + 2, h = h0 + 2;
  const grid: (string | null)[][] = Array.from({ length: h }, () => Array(w).fill(null));
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const ch = r[x];
      if (ch === '.' || ch === ' ') continue;
      const col = def.palette[ch];
      if (!col) continue;
      const gx = opts.flip ? w0 - 1 - x : x;
      grid[y + 1][gx + 1] = opts.silhouette ? '#2a2238' : col;
    }
  });
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = grid[y][x];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); continue; }
      const n = (yy: number, xx: number) => yy >= 0 && yy < h && xx >= 0 && xx < w && grid[yy][xx];
      if (n(y - 1, x) || n(y + 1, x) || n(y, x - 1) || n(y, x + 1)) {
        ctx.fillStyle = OUTLINE; ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  const out = { url: canvas.toDataURL(), w, h };
  cache.set(key, out);
  return out;
}

/** <img> 로 만든다. scale 은 도트 하나의 화면 픽셀 크기 */
export function spriteEl(id: string, scale: number, opts: { flip?: boolean; silhouette?: boolean } = {}): HTMLImageElement {
  const s = spriteImage(id, opts);
  const img = document.createElement('img');
  img.src = s.url;
  img.width = s.w * scale;
  img.height = s.h * scale;
  img.className = 'sprite';
  img.draggable = false;
  img.alt = '';
  return img;
}
