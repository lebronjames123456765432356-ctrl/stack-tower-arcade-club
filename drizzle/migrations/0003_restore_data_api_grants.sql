grant select on public.posts, public.comments, public.post_likes, public.scores, public.profiles to anon;
grant select, insert, delete on public.posts, public.comments, public.post_likes to authenticated;
grant select, delete on public.scores to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant all on public.posts, public.comments, public.post_likes, public.scores, public.profiles, public.user_roles, public.admin_emails to service_role;
grant execute on function public.submit_score(text, integer) to authenticated;