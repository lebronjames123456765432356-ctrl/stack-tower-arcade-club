create table public.bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 300),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.bans to authenticated;
grant all on public.bans to service_role;
alter table public.bans enable row level security;
create index bans_user_id_idx on public.bans (user_id, expires_at);
create policy "Own or admin reads bans" on public.bans for select to authenticated using ((select auth.uid()) = user_id or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admin creates bans" on public.bans for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin lifts bans" on public.bans for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.is_banned(_user_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.bans where user_id = _user_id and expires_at > now())
$$;
revoke execute on function public.is_banned(uuid) from public, anon;
grant execute on function public.is_banned(uuid) to authenticated, service_role;

create policy "Banned users cannot post" on public.posts as restrictive for insert to authenticated with check (not (select public.is_banned((select auth.uid()))));
create policy "Banned users cannot comment" on public.comments as restrictive for insert to authenticated with check (not (select public.is_banned((select auth.uid()))));
create policy "Banned users cannot like" on public.post_likes as restrictive for insert to authenticated with check (not (select public.is_banned((select auth.uid()))));

create or replace function public.submit_score(_slug text, _score integer) returns void language plpgsql security definer set search_path to 'public' as $function$
declare lower_better boolean;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if public.is_banned(auth.uid()) then raise exception 'Banned'; end if;
  if _slug not in ('stack-tower', 'hoop-streak', 'pullback-golf') then raise exception 'Unknown game'; end if;
  if _score < 0 or _score > 100000 then raise exception 'Bad score'; end if;
  lower_better := _slug = 'pullback-golf';
  if lower_better and _score < 5 then raise exception 'Bad score'; end if;
  insert into public.scores (user_id, game_slug, score) values (auth.uid(), _slug, _score)
  on conflict (user_id, game_slug) do update set score = excluded.score, updated_at = now()
  where (lower_better and excluded.score < scores.score) or (not lower_better and excluded.score > scores.score);
end $function$;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  icon text not null check (icon in ('wrench', 'gamepad', 'confetti')),
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);
grant select on public.announcements to anon, authenticated;
grant insert, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "Announcements are public" on public.announcements for select to anon, authenticated using (true);
create policy "Admin posts announcements" on public.announcements for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admin removes announcements" on public.announcements for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

alter table public.posts add column pinned boolean not null default false;
grant update (pinned) on public.posts to authenticated;
create policy "Admin pins posts" on public.posts for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));