import { useState, useRef } from 'react';
import { useMutation, useQuery, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ChevronLeft, ChevronRight, Heart, ImagePlus, MessageCircle, Pin, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { createPost, addComment, toggleLike, pinPost, type getFeed } from '@/lib/community.functions';
import { feedOptions, commentsOptions } from '@/lib/community-queries';
import { useAuth, GoogleSignIn, PlayerAvatar, NameTag, displayName } from './auth-provider';
import { RemoveButton } from './leaderboard';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Input } from './ui/input';

type FeedPost = Awaited<ReturnType<typeof getFeed>>['posts'][number];
function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}
function Composer() {
  const { user, profile } = useAuth();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const publish = useServerFn(createPost);
  const mutation = useMutation({ mutationFn: async () => {
    if (!user) throw new Error('Sign in to post');
    const paths: string[] = [];
    try {
      for (const file of files) {
        const path = `${user.id}/${crypto.randomUUID()}.${file.type.split('/')[1] ?? 'jpg'}`;
        const result = await supabase.storage.from('post-images').upload(path, file);
        if (result.error) throw new Error('Could not upload photo');
        paths.push(path);
      }
      return await publish({ data: { body, imagePaths: paths } });
    } catch (error) { if (paths.length) await supabase.storage.from('post-images').remove(paths); throw error; }
  }, onSuccess: () => { setBody(''); setFiles([]); void queryClient.invalidateQueries({ queryKey: ['feed'] }); toast.success('Post published'); }, onError: () => toast.error('Could not publish your post. Try again.') });
  if (!user) return <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y py-6"><p className="font-display text-lg font-semibold">Sign in to post!</p><GoogleSignIn /></div>;
  return <form className="mb-8 border-y py-5" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    <div className="flex gap-3"><PlayerAvatar name={displayName(profile)} url={profile?.avatar_url} userId={user.id} /><Textarea aria-label="Post text" placeholder="What's happening?" maxLength={2000} value={body} onChange={e => setBody(e.target.value)} className="min-h-24 resize-y" /></div>
    {!!files.length && <ul className="mt-3 space-y-1">{files.map((file, index) => <li key={`${file.name}-${index}`} className="flex min-w-0 items-center gap-2 text-sm"><span className="min-w-0 flex-1 truncate">{file.name}</span><Button type="button" variant="ghost" size="icon" aria-label={`Remove photo ${index + 1}`} onClick={() => setFiles(files.filter((_, i) => i !== index))}><X /></Button></li>)}</ul>}
    <div className="mt-3 flex items-center justify-between gap-3"><input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={e => {
      const chosen = [...files, ...Array.from(e.target.files ?? [])];
      if (chosen.length > 4 || chosen.some(f => f.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(f.type))) toast.error('Choose up to 4 photos, each under 5 MB.');
      else setFiles(chosen);
      e.target.value = '';
    }} /><Button type="button" variant="ghost" size="icon" aria-label="Add photos" title="Add photos" disabled={mutation.isPending || files.length >= 4} onClick={() => input.current?.click()}><ImagePlus /></Button><span className="ml-auto text-xs text-muted-foreground">{body.length}/2000</span><Button disabled={mutation.isPending || (!body.trim() && !files.length)} type="submit"><Send />{mutation.isPending ? 'Posting…' : 'Post'}</Button></div>
  </form>;
}
function Comments({ postId }: { postId: string }) {
  const { user, isAdmin } = useAuth();
  const [body, setBody] = useState('');
  const queryClient = useQueryClient();
  const { data, isPending, error } = useQuery(commentsOptions(postId));
  const add = useServerFn(addComment);
  const mutation = useMutation({ mutationFn: add, onSuccess: () => { setBody(''); void queryClient.invalidateQueries({ queryKey: ['comments', postId] }); void queryClient.invalidateQueries({ queryKey: ['feed'] }); }, onError: () => toast.error('Could not add comment') });
  return <div className="mt-4 border-t pt-4">
    {isPending && <p className="text-sm text-muted-foreground">Loading comments…</p>}{error && <p className="text-sm text-destructive">Comments could not load.</p>}
    {data?.map(comment => <div key={comment.id} className="mb-4 flex items-start gap-3"><PlayerAvatar name={displayName(comment.profiles)} url={comment.profiles?.avatar_url} userId={comment.user_id} username={comment.profiles?.username} /><div className="min-w-0 flex-1"><p className="text-sm font-bold"><NameTag name={displayName(comment.profiles)} username={comment.profiles?.username} userId={comment.user_id} /></p><p className="whitespace-pre-wrap break-words text-sm">{comment.body}</p></div>{(isAdmin || comment.user_id === user?.id) && <RemoveButton table="comments" id={comment.id} />}</div>)}
    {user ? <form className="flex gap-2" onSubmit={e => { e.preventDefault(); mutation.mutate({ data: { postId, body } }); }}><Input aria-label="Comment text" placeholder="Write a comment…" maxLength={1000} value={body} onChange={e => setBody(e.target.value)} /><Button size="icon" aria-label="Send comment" disabled={!body.trim() || mutation.isPending}><Send /></Button></form> : <GoogleSignIn />}
  </div>;
}
function Post({ post, imageUrls, liked }: { post: FeedPost; imageUrls: Record<string, string>; liked: boolean }) {
  const { user, isAdmin } = useAuth();
  const [imageIndex, setImageIndex] = useState(0);
  const [comments, setComments] = useState(false);
  const queryClient = useQueryClient();
  const like = useServerFn(toggleLike);
  const mutation = useMutation({ mutationFn: like, onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['feed'] }); void queryClient.invalidateQueries({ queryKey: ['liked-posts'] }); }, onError: () => toast.error('Could not update like') });
  const imagePath = post.image_paths[imageIndex];
  const imageUrl = imagePath ? imageUrls[imagePath] : undefined;
  return <article className="rounded-lg border bg-card p-5">
    <div className="flex items-start gap-3"><PlayerAvatar name={displayName(post.profiles)} url={post.profiles?.avatar_url} userId={post.user_id} username={post.profiles?.username} /><div className="min-w-0 flex-1"><p className="font-semibold"><NameTag name={displayName(post.profiles)} username={post.profiles?.username} userId={post.user_id} /></p><time dateTime={post.created_at} className="text-xs text-muted-foreground" suppressHydrationWarning>{timeAgo(post.created_at)}</time>{post.pinned && <span className="ml-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"><Pin className="size-3 fill-primary" />Pinned</span>}</div>{isAdmin && <PinButton postId={post.id} pinned={post.pinned} />}{(isAdmin || post.user_id === user?.id) && <RemoveButton table="posts" id={post.id} />}</div>
    {post.body && <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed">{post.body}</p>}
    {imageUrl && <div className="relative mt-4"><img src={imageUrl} alt={`Photo ${imageIndex + 1} from ${displayName(post.profiles)}`} className="max-h-[560px] w-full rounded-md object-contain" />{post.image_paths.length > 1 && <div className="mt-2 flex items-center justify-center gap-4"><Button size="icon" variant="secondary" aria-label="Previous photo" onClick={() => setImageIndex((imageIndex + post.image_paths.length - 1) % post.image_paths.length)}><ChevronLeft /></Button><span className="text-xs text-muted-foreground">{imageIndex + 1}/{post.image_paths.length}</span><Button size="icon" variant="secondary" aria-label="Next photo" onClick={() => setImageIndex((imageIndex + 1) % post.image_paths.length)}><ChevronRight /></Button></div>}</div>}
    <div className="mt-4 flex gap-2 border-t pt-3"><Button variant="ghost" aria-label={liked ? 'Unlike post' : 'Like post'} aria-pressed={liked} disabled={mutation.isPending} className={liked ? 'text-primary' : 'text-muted-foreground'} onClick={() => user ? mutation.mutate({ data: { postId: post.id, liked } }) : toast('Sign in with Google to like posts')}><Heart className={liked ? 'fill-primary' : ''} />{post.post_likes[0]?.count ?? 0}</Button><Button variant="ghost" aria-label="Show comments" aria-expanded={comments} onClick={() => setComments(!comments)}><MessageCircle />{post.comments[0]?.count ?? 0}</Button></div>
    {comments && <Comments postId={post.id} />}
  </article>;
}
function PinButton({ postId, pinned }: { postId: string; pinned: boolean }) {
  const qc = useQueryClient();
  const pin = useServerFn(pinPost);
  const m = useMutation({ mutationFn: pin, onSuccess: () => { void qc.invalidateQueries({ queryKey: ['feed'] }); toast.success(pinned ? 'Post unpinned' : 'Post pinned'); }, onError: () => toast.error('Could not pin post') });
  return <Button size="icon" variant="ghost" aria-label={pinned ? 'Unpin post' : 'Pin post'} title={pinned ? 'Unpin post' : 'Pin post'} disabled={m.isPending} className={pinned ? 'text-primary' : ''} onClick={() => m.mutate({ data: { postId, pinned: !pinned } })}><Pin className={`size-4 ${pinned ? 'fill-primary' : ''}`} /></Button>;
}
export function CommunityFeed({ page, onPage }: { page: number; onPage: (page: number) => void }) {
  const { data } = useSuspenseQuery(feedOptions(page));
  return <><Composer /><PostList data={data} />
  {!data.posts.length && <div className="border-b py-14 text-center"><MessageCircle className="mx-auto size-8 text-primary" /><h2 className="mt-4 font-display text-xl font-bold">{page ? 'No more posts' : 'The Chat'}</h2></div>}
  <div className="mt-6 flex justify-between"><Button variant="outline" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft />Newer</Button><Button variant="outline" disabled={data.posts.length < 20} onClick={() => onPage(page + 1)}>Older<ChevronRight /></Button></div></>;
}
export function PostList({ data }: { data: Awaited<ReturnType<typeof getFeed>> }) {
  const { user } = useAuth();
  const ids = data.posts.map(post => post.id);
  const liked = useQuery({ queryKey: ['liked-posts', user?.id, ids], enabled: !!user && !!ids.length, queryFn: async () => {
    if (!user) return [];
    const result = await supabase.from('post_likes').select('post_id').eq('user_id', user.id).in('post_id', ids).limit(20);
    if (result.error) throw result.error;
    return result.data.map(row => row.post_id);
  } });
  return <div className="space-y-5">{data.posts.map(post => <Post key={post.id} post={post} imageUrls={data.imageUrls} liked={liked.data?.includes(post.id) ?? false} />)}</div>;
}
