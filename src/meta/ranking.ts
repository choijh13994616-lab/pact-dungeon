// 온라인 랭킹: Supabase REST(PostgREST)를 fetch 로 직접 부른다.
// 빌드할 때 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 가 없으면 랭킹은 꺼진다.
import type { Run } from '../engine/state';
import type { RunRecord } from './profile';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export interface BoardRow {
  nickname: string;
  score: number;
  victory: boolean;
  floor: number;
  difficulty: string;
  ascension: number;
  party: string[];
  created_at: string;
}

export function rankingEnabled() { return !!URL && !!KEY; }

// 키는 apikey 헤더에만 넣는다 (새 형식 sb_publishable_ 키는 Authorization 에 넣으면 거절된다)
function headers(extra: Record<string, string> = {}) {
  return { apikey: KEY!, 'Content-Type': 'application/json', ...extra };
}

export async function submitScore(nickname: string, run: Run, rec: RunRecord) {
  const res = await fetch(`${URL}/rest/v1/scores`, {
    method: 'POST',
    headers: headers({ Prefer: 'return=minimal' }),
    body: JSON.stringify({
      nickname, score: rec.score, victory: rec.victory, floor: rec.floor, difficulty: rec.difficulty,
      ascension: rec.ascension, seed: run.seed, daily: run.daily, party: rec.party, turns: rec.turns,
    }),
  });
  if (!res.ok) throw new Error(`${res.status}`);
}

export async function fetchBoard(dailySeed: string | null): Promise<BoardRow[]> {
  const q = new URLSearchParams({ select: 'nickname,score,victory,floor,difficulty,ascension,party,created_at', order: 'score.desc', limit: '50' });
  if (dailySeed) q.set('seed', `eq.${dailySeed}`);
  const res = await fetch(`${URL}/rest/v1/scores?${q}`, { headers: headers() });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}
