create type public.app_role as enum ('admin', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Player',
  avatar_url text,
  created_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles are public" on public.profiles for select to anon, authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users read own roles" on public.user_roles for select to authenticated
  using ((select auth.uid()) = user_id);

-- Emails that get the admin role on sign-up (or immediately, via trigger below).
create table public.admin_emails (email text primary key);
grant all on public.admin_emails to service_role;
alter table public.admin_emails enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'Player'),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture')
  ) on conflict (id) do nothing;
  if exists (select 1 from public.admin_emails where lower(email) = lower(new.email)) then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.grant_admin_for_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_roles (user_id, role)
  select id, 'admin' from auth.users where lower(email) = lower(new.email)
  on conflict do nothing;
  return new;
end $$;
create trigger on_admin_email_added after insert on public.admin_emails
  for each row execute function public.grant_admin_for_email();

-- Scores: best per user per game
create table public.scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_slug text not null,
  score integer not null,
  updated_at timestamptz not null default now(),
  unique (user_id, game_slug)
);
create index scores_game_idx on public.scores (game_slug, score);
grant select on public.scores to anon, authenticated;
grant delete on public.scores to authenticated;
grant all on public.scores to service_role;
alter table public.scores enable row level security;
create policy "Scores are public" on public.scores for select to anon, authenticated using (true);
create policy "Owner or admin deletes score" on public.scores for delete to authenticated
  using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.submit_score(_slug text, _score integer)
returns void language plpgsql security definer set search_path = public as $$
declare lower_better boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if _slug not in ('stack-tower', 'hoop-streak', 'pullback-golf') then raise exception 'Unknown game'; end if;
  if _score < 0 or _score > 100000 then raise exception 'Bad score'; end if;
  lower_better := _slug = 'pullback-golf';
  if lower_better and _score < 5 then raise exception 'Bad score'; end if;
  insert into public.scores (user_id, game_slug, score) values (auth.uid(), _slug, _score)
  on conflict (user_id, game_slug) do update set score = excluded.score, updated_at = now()
  where (lower_better and excluded.score < scores.score) or (not lower_better and excluded.score > scores.score);
end $$;
revoke execute on function public.submit_score(text, integer) from public, anon;
grant execute on function public.submit_score(text, integer) to authenticated;

-- Overall: per game, rank 1 = 100 points, rank n = 101 - n (min 1); summed per user.
create or replace view public.overall_leaderboard with (security_invoker = true) as
select s.user_id, p.display_name, p.avatar_url,
  sum(greatest(1, 101 - s.rnk))::int as points, count(*)::int as games_played
from (
  select user_id, game_slug,
    rank() over (partition by game_slug order by case when game_slug = 'pullback-golf' then score else -score end) as rnk
  from public.scores
) s join public.profiles p on p.id = s.user_id
group by s.user_id, p.display_name, p.avatar_url;
grant select on public.overall_leaderboard to anon, authenticated;

-- Posts feed
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  image_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint body_len check (char_length(body) <= 2000),
  constraint img_count check (cardinality(image_paths) <= 4)
);
create index posts_created_idx on public.posts (created_at desc);
create index posts_user_idx on public.posts (user_id);
grant select on public.posts to anon, authenticated;
grant insert, delete on public.posts to authenticated;
grant all on public.posts to service_role;
alter table public.posts enable row level security;
create policy "Posts are public" on public.posts for select to anon, authenticated using (true);
create policy "Users create own posts" on public.posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner or admin deletes post" on public.posts for delete to authenticated
  using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), 'admin')));

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);
grant select on public.post_likes to anon, authenticated;
grant insert, delete on public.post_likes to authenticated;
grant all on public.post_likes to service_role;
alter table public.post_likes enable row level security;
create policy "Likes are public" on public.post_likes for select to anon, authenticated using (true);
create policy "Users like as themselves" on public.post_likes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users unlike own" on public.post_likes for delete to authenticated
  using ((select auth.uid()) = user_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint comment_len check (char_length(body) between 1 and 1000)
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_user_idx on public.comments (user_id);
grant select on public.comments to anon, authenticated;
grant insert, delete on public.comments to authenticated;
grant all on public.comments to service_role;
alter table public.comments enable row level security;
create policy "Comments are public" on public.comments for select to anon, authenticated using (true);
create policy "Users comment as themselves" on public.comments for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owner or admin deletes comment" on public.comments for delete to authenticated
  using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), 'admin')));
