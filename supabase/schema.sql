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
