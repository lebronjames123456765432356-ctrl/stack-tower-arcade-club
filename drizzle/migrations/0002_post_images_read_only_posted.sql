drop policy if exists "Post images readable" on storage.objects;
create policy "Posted images readable" on storage.objects for select to anon, authenticated
using (bucket_id = 'post-images' and exists (select 1 from public.posts p where storage.objects.name = any(p.image_paths)));
create policy "Owners read own post images" on storage.objects for select to authenticated
using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);