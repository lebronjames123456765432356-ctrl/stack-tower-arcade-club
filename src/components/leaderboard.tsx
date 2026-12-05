import { useSuspenseQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Trophy, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { boardOptions, overallOptions } from '@/lib/community-queries';
import { removeEntry } from '@/lib/community.functions';
import { Button } from './ui/button';
import { useAuth, PlayerAvatar, NameTag, displayName } from './auth-provider';
export function RemoveButton({ table, id }: { table: 'posts' | 'comments' | 'scores' | 'announcements' | 'bans'; id: string }) {
  const queryClient = useQueryClient();
  const remove = useServerFn(removeEntry);
  const mutation = useMutation({ mutationFn: remove, onSuccess: () => { void queryClient.invalidateQueries(); toast.success('Entry removed'); }, onError: () => toast.error('Could not remove this entry') });
  return <Button size="icon" variant="ghost" aria-label={`Remove ${{ scores: 'score', comments: 'comment', posts: 'post', announcements: 'announcement', bans: 'ban' }[table]}`} title="Remove entry" disabled={mutation.isPending} onClick={() => { if (window.confirm('Remove this entry? This cannot be undone.')) mutation.mutate({ data: { table, id } }); }}><Trash2 className="size-4" /></Button>;
}
export function Leaderboard({ slug }: { slug: string }) {
  const { data } = useSuspenseQuery(boardOptions(slug));
  const { isAdmin, user } = useAuth();
  return <section className="mt-9 border-t pt-7"><div className="mb-5 flex items-center gap-3"><Trophy className="size-5 text-primary" /><h2 className="font-display text-2xl font-bold">Leaderboard</h2><span className="ml-auto text-sm text-muted-foreground">Top 10 · {slug === 'pullback-golf' ? 'fewest shots' : 'highest score'}</span></div>
    {data.length ? <ol className="divide-y">{data.map((row, index) => <li key={row.id} className="flex min-w-0 items-center gap-3 py-3"><span className="w-7 shrink-0 text-primary">{index + 1}</span><PlayerAvatar name={displayName(row.profiles)} url={row.profiles?.avatar_url} userId={row.user_id} username={row.profiles?.username} /><span className="flex min-w-0 flex-1 items-center"><NameTag name={displayName(row.profiles)} username={row.profiles?.username} userId={row.user_id} />{row.user_id === user?.id && <span className="ml-2 text-xs text-primary">You</span>}</span><span className="font-bold tabular-nums">{row.score}</span>{isAdmin && <RemoveButton table="scores" id={row.id} />}</li>)}</ol> : <p className="py-6 text-muted-foreground">No scores yet.</p>}
  </section>;
}
export function OverallLeaderboard() {
  const { data } = useSuspenseQuery(overallOptions());
  const { user } = useAuth();
  return <section className="border-t pt-7"><div className="mb-5 flex items-center gap-3"><Trophy className="size-5 text-primary" /><h2 className="font-display text-2xl font-bold">Overall leaderboard</h2></div>
  {data.length ? <ol className="divide-y">{data.map((row, index) => <li key={row.user_id} className="flex min-w-0 items-center gap-3 py-3"><span className="w-7 shrink-0 text-primary">{index + 1}</span><PlayerAvatar name={displayName(row)} url={row.avatar_url} userId={row.user_id} username={row.username} /><div className="min-w-0 flex-1"><p className="flex min-w-0 items-center"><NameTag name={displayName(row)} username={row.username} userId={row.user_id} />{row.user_id === user?.id && <span className="ml-2 text-xs text-primary">You</span>}</p><p className="text-xs text-muted-foreground">{row.games_played} games</p></div><span className="font-bold tabular-nums">{row.points} <span className="text-xs text-muted-foreground">pts</span></span></li>)}</ol> : <p className="py-6 text-muted-foreground">No rankings yet.</p>}
  </section>;
}
