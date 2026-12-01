// 판이 끝나도 남는 것: 도감, 해금, 업적, 기록. 브라우저(localStorage)에 저장한다.
import { species } from '../data/species';
import { score } from '../engine/run';
import type { Difficulty, Run } from '../engine/state';
import { save, store } from '../ui/dom';

export interface RunRecord {
  date: number;
  seed: string;
  daily: boolean;
  difficulty: Difficulty;
  ascension: number;
  victory: boolean;
  floor: number;
  score: number;
  party: string[];
  turns: number;
}

export interface Profile {
  v: 1;
  nickname: string;
  seen: string[];
  caught: string[];
  starters: string[];
  clears: Record<Difficulty, number>;
  maxAscension: number;
  records: RunRecord[];
  achievements: string[];
  totalRuns: number;
  dailyPlayed: string[];
  muted: boolean;
  fast: boolean;
}

const KEY = 'pact-dungeon/profile';

export function loadProfile(): Profile {
  const p = store<Partial<Profile>>(KEY, {});
  return {
    v: 1,
    nickname: p.nickname ?? '',
    seen: p.seen ?? [],
    caught: p.caught ?? [],
    starters: p.starters ?? ['kongbul', 'pongdang', 'ssiatbuk'],
    clears: p.clears ?? { easy: 0, normal: 0, hard: 0 },
    maxAscension: p.maxAscension ?? 0,
    records: p.records ?? [],
    achievements: p.achievements ?? [],
    totalRuns: p.totalRuns ?? 0,
    dailyPlayed: p.dailyPlayed ?? [],
    muted: p.muted ?? false,
    fast: p.fast ?? false,
  };
}

export function saveProfile(p: Profile) { save(KEY, p); }

export function markSeen(p: Profile, ids: string[]) {
  let changed = false;
  for (const id of ids) if (!p.seen.includes(id)) { p.seen.push(id); changed = true; }
  if (changed) saveProfile(p);
}

export function markCaught(p: Profile, ids: string[]) {
  markSeen(p, ids);
  for (const id of ids) if (!p.caught.includes(id)) p.caught.push(id);
  saveProfile(p);
}

// ───────── 업적 ─────────

export interface AchDef { id: string; name: string; desc: string; check: (p: Profile, run: Run) => boolean }

export const ACHIEVEMENTS: AchDef[] = [
  { id: 'first_clear', name: '던전 정복자', desc: '보스를 처음으로 쓰러뜨렸다', check: (_p, r) => r.stats.bossBeaten },
  { id: 'hard_clear', name: '강철의 계약자', desc: '어려움 난이도로 클리어', check: (_p, r) => r.stats.bossBeaten && r.difficulty === 'hard' },
  { id: 'asc3', name: '승천의 길', desc: '승천 3 이상에서 클리어', check: (_p, r) => r.stats.bossBeaten && r.ascension >= 3 },
  { id: 'full_party', name: '셋이면 무섭지 않아', desc: '파티를 3마리로 채웠다', check: (_p, r) => r.party.length >= 3 },
  { id: 'final_evo', name: '최종 진화', desc: '스타터를 3단계까지 진화시켰다', check: (_p, r) => r.party.some((m) => species(m.sp).stage === 3) },
  { id: 'pact5', name: '계약 수집가', desc: '한 판에서 5번 계약에 성공', check: (_p, r) => r.stats.captured.length >= 5 },
  { id: 'solo', name: '외톨이 영웅', desc: '동료 없이 스타터 혼자 클리어', check: (_p, r) => r.stats.bossBeaten && r.stats.captured.length === 0 },
  { id: 'no_faint', name: '아무도 쓰러지지 않았다', desc: '한 번도 쓰러지지 않고 클리어', check: (_p, r) => r.stats.bossBeaten && r.stats.faints === 0 },
  { id: 'rich', name: '부자 계약자', desc: '골드를 300 이상 모았다', check: (_p, r) => r.gold >= 300 },
  { id: 'dex10', name: '꼬마 연구가', desc: '도감에 10종 이상 계약', check: (p) => p.caught.length >= 10 },
  { id: 'dex_all', name: '던전 박사', desc: '야생 몬스터를 모두 계약', check: (p) => SPECIES_WILD().every((id) => p.caught.includes(id)) },
  { id: 'speed', name: '번개 같은 진격', desc: '120라운드 안에 클리어', check: (_p, r) => r.stats.bossBeaten && r.stats.turns <= 120 },
  { id: 'daily', name: '오늘의 도전자', desc: '오늘의 던전을 완주', check: (_p, r) => r.daily && r.stats.bossBeaten },
];

import { SPECIES } from '../data/species';
const SPECIES_WILD = () => SPECIES.filter((s) => s.wild).map((s) => s.id);

/** 판이 끝났을 때 기록, 해금, 업적을 반영하고 새로 얻은 것을 알려 준다 */
export function finishRunMeta(p: Profile, run: Run): { record: RunRecord; newAch: AchDef[]; unlocks: string[] } {
  const victory = run.phase.t === 'over' && run.phase.victory;
  const record: RunRecord = {
    date: Date.now(), seed: run.seed, daily: run.daily, difficulty: run.difficulty, ascension: run.ascension,
    victory, floor: run.floor, score: score(run), party: run.party.map((m) => m.sp), turns: run.stats.turns,
  };
  p.totalRuns++;
  p.records = [...p.records, record].sort((a, b) => b.score - a.score).slice(0, 30);
  if (run.daily) {
    const day = run.seed.replace('DAILY-', '');
    if (!p.dailyPlayed.includes(day)) p.dailyPlayed.push(day);
  }
  const unlocks: string[] = [];
  if (victory) {
    p.clears[run.difficulty]++;
    if (run.difficulty !== 'easy' && run.ascension >= p.maxAscension && p.maxAscension < 5) {
      p.maxAscension = run.ascension + 1;
      unlocks.push(`승천 ${p.maxAscension} 해금`);
    }
  }
  if (!p.starters.includes('jeongu') && (victory || p.caught.includes('jeongu') || run.stats.captured.includes('jeongu'))) {
    p.starters.push('jeongu');
    unlocks.push('새 스타터: 전구벌레');
  }
  const newAch: AchDef[] = [];
  for (const a of ACHIEVEMENTS) {
    if (p.achievements.includes(a.id)) continue;
    if (a.check(p, run)) { p.achievements.push(a.id); newAch.push(a); }
  }
  saveProfile(p);
  return { record, newAch, unlocks };
}
