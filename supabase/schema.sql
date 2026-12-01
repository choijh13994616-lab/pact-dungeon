-- 온라인 랭킹 테이블. 누구나 읽고 쓸 수 있지만, 수정과 삭제는 막는다.
create table if not exists public.scores (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  nickname text not null check (char_length(nickname) between 2 and 12),
  score integer not null check (score between 0 and 20000),
  victory boolean not null,
  floor smallint not null check (floor between 1 and 10),
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard')),
  ascension smallint not null default 0 check (ascension between 0 and 5),
  seed text not null check (char_length(seed) <= 32),
  daily boolean not null default false,
  party text[] not null default '{}' check (cardinality(party) <= 3),
  turns integer not null default 0 check (turns between 0 and 5000)
);

create index if not exists scores_score_idx on public.scores (score desc);
create index if not exists scores_seed_idx on public.scores (seed, score desc);

alter table public.scores enable row level security;

drop policy if exists "scores are public" on public.scores;
create policy "scores are public" on public.scores for select to anon, authenticated using (true);

drop policy if exists "anyone can submit" on public.scores;
create policy "anyone can submit" on public.scores for insert to anon, authenticated with check (true);

-- ───────── 계정별 플레이타임 ─────────
-- 회원(Supabase Auth)마다 한 줄. 클라이언트는 직접 쓰지 못하고 add_playtime() 으로만 더한다.
create table if not exists public.player_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default '' check (char_length(nickname) <= 12),
  playtime_seconds bigint not null default 0 check (playtime_seconds >= 0),
  last_played_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.player_stats enable row level security;

drop policy if exists "read own stats" on public.player_stats;
create policy "read own stats" on public.player_stats for select to authenticated using ((select auth.uid()) = user_id);

-- 플레이타임을 더하고 누적값을 돌려준다.
-- 한 번에 최대 10분, 그리고 지난 기록 이후 실제로 흐른 시간(+30초)보다 많이 더할 수 없다.
create or replace function public.add_playtime(p_seconds integer, p_nickname text default null)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  last_at timestamptz;
  total bigint;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  p_seconds := greatest(0, least(coalesce(p_seconds, 0), 600));
  select s.last_played_at into last_at from public.player_stats s where s.user_id = uid;
  if last_at is not null then
    p_seconds := least(p_seconds, greatest(0, floor(extract(epoch from now() - last_at))::integer + 30));
  end if;
  insert into public.player_stats as s (user_id, nickname, playtime_seconds, last_played_at)
  values (uid, coalesce(left(p_nickname, 12), ''), p_seconds, now())
  on conflict (user_id) do update
    set playtime_seconds = s.playtime_seconds + excluded.playtime_seconds,
        nickname = coalesce(nullif(left(p_nickname, 12), ''), s.nickname),
        last_played_at = now()
  returning s.playtime_seconds into total;
  return total;
end;
$$;

revoke all on function public.add_playtime(integer, text) from public, anon;
grant execute on function public.add_playtime(integer, text) to authenticated;
