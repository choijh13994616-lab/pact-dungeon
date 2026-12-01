// 모험가 게시판의 글: Supabase 의 posts 테이블을 REST(PostgREST)로 읽고 쓴다.
// - 읽기: 누구나 (게스트 포함)
// - 쓰기: 로그인한 사람만. 수정·삭제는 자기 글만 (DB 의 RLS 정책이 막는다)
// - 작성자(user_id)와 닉네임은 DB 트리거가 로그인 정보로 채우므로 클라이언트가 속일 수 없다.
import { accountsEnabled, apiHeaders, authToken } from './account';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;

export const TITLE_MAX = 60;
export const BODY_MAX = 2000;
export const PAGE_SIZE = 20;

export interface Post {
  id: string;
  user_id: string;
  nickname: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

const COLS = 'id,user_id,nickname,title,body,created_at,updated_at';

export function postsEnabled() { return accountsEnabled(); }

async function call<T>(path: string, init: RequestInit & { needAuth?: boolean } = {}): Promise<T> {
  const token = await authToken();
  if (init.needAuth && !token) throw new Error('로그인이 필요해요.');
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    headers: apiHeaders(token, (init.headers as Record<string, string>) ?? {}),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new Error(postErrorText(res.status, String(d.message ?? '')));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function postErrorText(status: number, msg: string): string {
  if (status === 401 || /JWT/i.test(msg)) return '로그인이 만료됐어요. 다시 로그인해 주세요.';
  if (status === 403 || /row-level security/i.test(msg)) return '이 글을 바꿀 권한이 없어요.';
  if (/check constraint/i.test(msg)) return `제목은 1~${TITLE_MAX}자, 내용은 1~${BODY_MAX}자로 써 주세요.`;
  if (status === 404 || /does not exist|schema cache/i.test(msg)) return '게시판 테이블이 아직 없어요. Supabase 에서 schema.sql 을 실행해 주세요.';
  return msg || `서버 오류 (${status})`;
}

/** 최신 글부터. offset 으로 더 불러온다 */
export function listPosts(offset = 0): Promise<Post[]> {
  const q = new URLSearchParams({ select: COLS, order: 'created_at.desc', limit: String(PAGE_SIZE), offset: String(offset) });
  return call<Post[]>(`posts?${q}`);
}

export async function createPost(title: string, body: string): Promise<Post> {
  const rows = await call<Post[]>(`posts?select=${COLS}`, {
    method: 'POST', needAuth: true,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ title, body }),
  });
  return rows[0];
}

export async function updatePost(id: string, title: string, body: string): Promise<Post> {
  const rows = await call<Post[]>(`posts?id=eq.${encodeURIComponent(id)}&select=${COLS}`, {
    method: 'PATCH', needAuth: true,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ title, body }),
  });
  // RLS 때문에 남의 글이면 오류 없이 0줄이 바뀐다
  if (!rows.length) throw new Error('이 글을 바꿀 권한이 없어요.');
  return rows[0];
}

export async function deletePost(id: string): Promise<void> {
  const rows = await call<Post[]>(`posts?id=eq.${encodeURIComponent(id)}&select=id`, {
    method: 'DELETE', needAuth: true,
    headers: { Prefer: 'return=representation' },
  });
  if (!rows.length) throw new Error('이 글을 지울 권한이 없어요.');
}
