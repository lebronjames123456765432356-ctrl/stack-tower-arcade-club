import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { DevCrown, PlayerAvatar, displayName, useAuth } from './auth-provider';
import { PostList } from './community-feed';
import { ProfileEditor } from './profile-editor';
import { useAvatarColors } from '@/hooks/use-avatar-colors';
import { bestsOptions, userPostsOptions } from '@/lib/community-queries';
import { games } from '@/lib/games';
type Profile = { id: string; username: string | null; display_name: string; avatar_url: string | null; bio: string };
export function ProfileView({ p }: { p: Profile }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const colors = useAvatarColors(p.avatar_url);
  const devs = useQuery({ queryKey: ['developer-ids'], enabled: false, queryFn: () => [] as string[] });
  const posts = useQuery(userPostsOptions(p.id));
  const bests = useQuery(bestsOptions(p.id));
  const mine = user?.id === p.id;
  const name = displayName(p);
  const banner = colors ? `linear-gradient(120deg, ${colors[0]}, ${colors[1]} 50%, ${colors[2]}), var(--background)` : 'linear-gradient(120deg, var(--primary), var(--secondary))';
  return <>
    <div className="relative h-36 overflow-hidden rounded-xl sm:h-44" style={{ background: banner }}><div className="absolute inset-0 bg-linear-to-b from-transparent to-background/80" /></div>
    <div className="-mt-12 px-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="flex min-w-0 items-end gap-4"><span className="rounded-full ring-4 ring-background"><PlayerAvatar name={name} url={p.avatar_url} userId={p.id} username={p.username} size="size-24" /></span>
          <h1 className="flex min-w-0 items-center gap-2 pb-1 font-display text-2xl font-extrabold sm:text-3xl"><span className="truncate">{name}</span>{devs.data?.includes(p.id) && <DevCrown />}</h1></div>
        {mine && <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil />Edit</Button>}
      </div>
      <p className="mt-4 whitespace-pre-wrap text-muted-foreground">{p.bio || 'No bio yet.'}</p>
      {!p.username && mine && <p className="mt-2 text-sm text-primary">Pick a username so others can find you.</p>}
    </div>
    <section className="mt-8 grid grid-cols-3 gap-3">{games.filter(g => g.status === 'playable').map(g => { const s = bests.data?.find(b => b.game_slug === g.slug); return <div key={g.slug} className="min-w-0 rounded-lg border p-3"><p className="truncate text-xs text-muted-foreground">{g.title}</p><p className="font-display text-xl font-bold tabular-nums">{s ? s.score : '—'}</p></div>; })}</section>
    <h2 className="mb-4 mt-10 font-display text-xl font-bold">Posts</h2>
    {posts.isPending ? <p className="text-muted-foreground">Loading posts…</p> : posts.isError ? <p className="text-destructive">Posts could not load.</p> : posts.data.posts.length ? <PostList data={posts.data} /> : <p className="border-y py-10 text-center text-muted-foreground">No posts yet.</p>}
    <Dialog open={editing} onOpenChange={setEditing}><DialogContent><DialogHeader><DialogTitle>Edit profile</DialogTitle></DialogHeader><ProfileEditor initial={{ username: p.username ?? '', bio: p.bio }} onSaved={() => setEditing(false)} /></DialogContent></Dialog>
  </>;
}
