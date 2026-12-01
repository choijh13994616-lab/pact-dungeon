// 효과음: 파일 없이 WebAudio 로 바로 만든다.

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(v: boolean) { muted = v; }
export function isMuted() { return muted; }

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.06, slide = 0, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.08, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = a.createBufferSource();
  const g = a.createGain();
  s.buffer = buf;
  g.gain.setValueAtTime(vol, t);
  s.connect(g).connect(a.destination);
  s.start(t);
}

export const sfx = {
  click: () => tone(660, 0.05, 'square', 0.03),
  card: () => { tone(520, 0.06, 'triangle', 0.05); tone(780, 0.08, 'triangle', 0.04, 0, 0.04); },
  hit: () => { noise(0.12, 0.1); tone(180, 0.12, 'square', 0.05, -100); },
  bigHit: () => { noise(0.25, 0.14); tone(140, 0.25, 'sawtooth', 0.07, -90); },
  weak: () => { noise(0.08, 0.05); tone(260, 0.08, 'square', 0.03, -60); },
  heal: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.05, 0, i * 0.07)); },
  shield: () => tone(330, 0.2, 'triangle', 0.06, 200),
  buff: () => { tone(440, 0.08, 'square', 0.04, 300); tone(660, 0.1, 'square', 0.04, 300, 0.08); },
  debuff: () => { tone(500, 0.1, 'square', 0.04, -250); tone(330, 0.12, 'square', 0.04, -150, 0.08); },
  status: () => tone(220, 0.25, 'sawtooth', 0.04, 120),
  faint: () => tone(400, 0.5, 'square', 0.05, -340),
  pactShake: () => tone(300, 0.07, 'square', 0.04),
  pactOk: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.05, 0, i * 0.09)); },
  pactFail: () => { tone(300, 0.15, 'square', 0.05, -120); },
  evolve: () => { for (let i = 0; i < 8; i++) tone(300 + i * 80, 0.12, 'triangle', 0.05, 0, i * 0.11); },
  win: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.16, 'square', 0.05, 0, i * 0.12)); },
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.06, 0, i * 0.22)); },
  coin: () => { tone(988, 0.06, 'square', 0.04); tone(1319, 0.12, 'square', 0.04, 0, 0.06); },
  door: () => { noise(0.3, 0.05); tone(110, 0.3, 'triangle', 0.06, -40); },
  rage: () => { tone(90, 0.6, 'sawtooth', 0.08, 60); noise(0.4, 0.08, 0.1); },
};
