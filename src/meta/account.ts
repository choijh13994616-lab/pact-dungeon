// 계정과 플레이타임.
// - 회원: Supabase Auth(이메일+비밀번호)로 로그인하고, 플레이타임을 서버(player_stats)에 쌓는다.
// - 게스트: 로그인 없이 바로 플레이. 플레이타임은 이 브라우저(localStorage)에만 남는다.
// 빌드할 때 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 가 없으면 회원 기능만 꺼지고 게스트는 그대로 된다.
import { remove, save, store } from '../ui/dom';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const SESSION_KEY = 'pact-dungeon/session';
const GUEST_TIME_KEY = 'pact-dungeon/guest-playtime';
const PENDING_KEY = 'pact-dungeon/pending-playtime';

export interface UserSession {
  kind: 'user';
  userId: string;
  email: string;
  nickname: string;
  accessToken: string;
  refreshToken: string;
  /** 액세스 토큰 만료 시각 (ms) */
  expiresAt: number;
  /** 서버에 마지막으로 확인된 누적 플레이타임 (초) */
  serverSeconds: number;
}
export interface GuestSession { kind: 'guest' }
export type Session = UserSession | GuestSession;

export function accountsEnabled() { return !!URL && !!KEY; }

let session: Session | null = store<Session | null>(SESSION_KEY, null);
if (session?.kind === 'user' && !accountsEnabled()) session = null;

export function currentSession(): Session | null { return session; }

function setSession(s: Session | null) {
  session = s;
  if (s) save(SESSION_KEY, s); else remove(SESSION_KEY);
}

// ───────── Supabase Auth (GoTrue REST) ─────────

interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id: string; email?: string; user_metadata?: { nickname?: string } };
  id?: string;
}

async function authCall(path: string, body: unknown, token?: string): Promise<AuthResponse> {
  const res = await fetch(`${URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: KEY!, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(authErrorText(res.status, data));
  return data as AuthResponse;
}

function authErrorText(status: number, d: Record<string, unknown>): string {
  const code = String(d.error_code ?? d.code ?? d.error ?? '');
  const msg = String(d.msg ?? d.error_description ?? d.message ?? '');
  if (code === 'invalid_credentials' || /invalid login/i.test(msg)) return '이메일이나 비밀번호가 맞지 않아요.';
  if (code === 'email_not_confirmed') return '메일함에서 가입 확인 메일을 먼저 눌러 주세요.';
  if (code === 'user_already_exists' || /already registered/i.test(msg)) return '이미 가입된 이메일이에요.';
  if (code === 'weak_password' || /password/i.test(msg)) return '비밀번호는 6자 이상이어야 해요.';
  if (code === 'over_email_send_rate_limit' || status === 429) return '요청이 너무 많아요. 잠시 뒤에 다시 해 주세요.';
  if (/email/i.test(msg)) return '이메일 형식을 확인해 주세요.';
  return msg || `서버 오류 (${status})`;
}

function toUserSession(d: AuthResponse, fallbackNick = ''): UserSession {
  const u = d.user!;
  const prev = session?.kind === 'user' && session.userId === u.id ? session : null;
  return {
    kind: 'user',
    userId: u.id,
    email: u.email ?? '',
    nickname: u.user_metadata?.nickname || fallbackNick || prev?.nickname || (u.email ?? '').split('@')[0].slice(0, 12),
    accessToken: d.access_token!,
    refreshToken: d.refresh_token!,
    expiresAt: Date.now() + (d.expires_in ?? 3600) * 1000,
    serverSeconds: prev?.serverSeconds ?? 0,
  };
}

/** 가입. 메일 확인이 켜져 있으면 세션 없이 끝나고 'confirm' 을 돌려준다. */
export async function signUp(email: string, password: string, nickname: string): Promise<'ok' | 'confirm'> {
  const d = await authCall('signup', { email, password, data: { nickname } });
  if (!d.access_token) return 'confirm';
  setSession(toUserSession(d, nickname));
  await syncPlaytime();
  return 'ok';
}

export async function signIn(email: string, password: string) {
  const d = await authCall('token?grant_type=password', { email, password });
  setSession(toUserSession(d));
  await syncPlaytime();
}

export function playAsGuest() { setSession({ kind: 'guest' }); }

export async function signOut() {
  await flushPlaytime();
  const s = session;
  // 보내지 못한 시간이 다음 계정에 붙지 않게 비운다
  pending = 0;
  save(PENDING_KEY, 0);
  setSession(null);
  if (s?.kind === 'user') authCall('logout', {}, s.accessToken).catch(() => { /* 토큰이 이미 만료돼도 괜찮다 */ });
}

/** 만료가 가까우면 토큰을 새로 받는다. 실패하면(다른 기기에서 로그아웃 등) 로그인 화면으로 돌아간다. */
async function freshToken(): Promise<string | null> {
  if (session?.kind !== 'user') return null;
  if (Date.now() < session.expiresAt - 60_000) return session.accessToken;
  try {
    const d = await authCall('token?grant_type=refresh_token', { refresh_token: session.refreshToken });
    setSession(toUserSession(d));
    return (session as UserSession).accessToken;
  } catch {
    setSession(null);
    onSignedOut?.();
    return null;
  }
}

let onSignedOut: (() => void) | null = null;
export function onSessionLost(fn: () => void) { onSignedOut = fn; }

// ───────── 플레이타임 ─────────
// 모험 화면에 있고, 탭이 보이고, 최근 3분 안에 조작이 있었을 때만 1초씩 센다.

const IDLE_MS = 3 * 60_000;
let active = false;
let lastInput = Date.now();
let pending = store<number>(PENDING_KEY, 0);
let guestSeconds = store<number>(GUEST_TIME_KEY, 0);
let flushing = false;

export function setPlaying(on: boolean) { active = on; if (on) lastInput = Date.now(); }

/** 지금까지의 누적 플레이타임 (초) */
export function playtimeSeconds(): number {
  if (session?.kind === 'user') return session.serverSeconds + pending;
  return guestSeconds;
}

function tick() {
  if (!active || !session || document.hidden || Date.now() - lastInput > IDLE_MS) return;
  if (session.kind === 'guest') {
    guestSeconds++;
    if (guestSeconds % 10 === 0) save(GUEST_TIME_KEY, guestSeconds);
  } else {
    pending++;
    if (pending % 10 === 0) save(PENDING_KEY, pending);
    if (pending >= 60) void flushPlaytime();
  }
}

async function rpc(fn: string, args: unknown, token: string, keepalive = false) {
  const res = await fetch(`${URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', keepalive,
    headers: { apikey: KEY!, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

/** 쌓인 시간을 서버에 더하고, 서버 누적값을 받아 온다. */
export async function flushPlaytime(keepalive = false) {
  if (session?.kind !== 'user' || flushing) return;
  const sending = pending;
  flushing = true;
  try {
    const token = await freshToken();
    if (!token || session?.kind !== 'user') return;
    const total = Number(await rpc('add_playtime', { p_seconds: sending, p_nickname: session.nickname }, token, keepalive));
    pending -= sending;
    save(PENDING_KEY, pending);
    session.serverSeconds = Math.max(0, total);
    save(SESSION_KEY, session);
  } catch {
    // 네트워크가 끊겨도 pending 에 남아 있다가 다음에 다시 보낸다
  } finally {
    flushing = false;
  }
}

/** 로그인 직후: 서버 누적값을 받아 온다 (0초를 더해서 행을 만들고 값을 읽는다). */
async function syncPlaytime() { await flushPlaytime(); }

export function startPlaytimeClock() {
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true });
  setInterval(tick, 1000);
  setInterval(() => { void flushPlaytime(); }, 5 * 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    save(GUEST_TIME_KEY, guestSeconds);
    save(PENDING_KEY, pending);
    if (pending > 0) void flushPlaytime(true);
  });
  if (session?.kind === 'user') void syncPlaytime();
}

export function formatPlaytime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분`;
  return `${sec}초`;
}
