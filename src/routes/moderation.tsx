import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { SiteHeader } from '@/components/site-header';
import { useAuth, displayName } from '@/components/auth-provider';
import { RemoveButton } from '@/components/leaderboard';
import { AnnouncementIconView, announcementIcons, type AnnouncementIcon } from '@/components/announcement-icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { banUser, getBans, postAnnouncement } from '@/lib/community.functions';
import { announcementsOptions } from '@/lib/community-queries';
export const Route = createFileRoute('/moderation')({
  head: () => ({ meta: [{ title: 'Moderation — MG Post' }, { name: 'robots', content: 'noindex' }] }),
  component: Moderation,
});
const lengths = [{ label: '1 hour', hours: 1 }, { label: '1 day', hours: 24 }, { label: '1 week', hours: 168 }, { label: '30 days', hours: 720 }, { label: 'Permanent', hours: 24 * 3650 }];
function Moderation() {
  const { isAdmin, ready } = useAuth();
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-3xl px-5 pb-16 pt-4">
    <h1 className="font-display text-3xl font-extrabold">Moderation</h1>
    {!ready ? null : !isAdmin ? <p className="mt-4 text-muted-foreground">This page is only for the developer.</p> : <div className="mt-8 space-y-12"><Broadcaster /><Bans /></div>}
  </main></div>;
}
function Broadcaster() {
  const [icon, setIcon] = useState<AnnouncementIcon>('wrench');
  const [body, setBody] = useState('');
  const qc = useQueryClient();
  const post = useServerFn(postAnnouncement);
  const list = useQuery(announcementsOptions());
  const m = useMutation({ mutationFn: post, onSuccess: () => { setBody(''); toast.success('Announcement sent to everyone'); void qc.invalidateQueries({ queryKey: ['announcements'] }); }, onError: () => toast.error('Could not post announcement') });
  return <section><h2 className="font-display text-xl font-bold">Announcement</h2>
    <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); m.mutate({ data: { icon, body } }); }}>
      <div className="flex gap-2" role="radiogroup" aria-label="Icon">{(Object.keys(announcementIcons) as AnnouncementIcon[]).map(k => <Button key={k} type="button" role="radio" aria-checked={icon === k} aria-label={announcementIcons[k].label} variant={icon === k ? 'default' : 'outline'} size="icon" onClick={() => setIcon(k)}><AnnouncementIconView icon={k} /></Button>)}</div>
      <Textarea aria-label="Announcement text" placeholder="What should everyone know?" maxLength={280} value={body} onChange={e => setBody(e.target.value)} />
      <Button type="submit" disabled={m.isPending || !body.trim()}>Send to everyone</Button>
    </form>
    {!!list.data?.length && <ul className="mt-6 divide-y border-y">{list.data.map(a => <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm"><AnnouncementIconView icon={a.icon} className="size-4 text-primary" /><span className="break-words">{a.body}</span><RemoveButton table="announcements" id={a.id} /></li>)}</ul>}
  </section>;
}
function Bans() {
  const [username, setUsername] = useState('');
  const [hours, setHours] = useState(24);
  const [reason, setReason] = useState('');
  const qc = useQueryClient();
  const load = useServerFn(getBans);
  const ban = useServerFn(banUser);
  const bans = useQuery({ queryKey: ['bans'], queryFn: () => load() });
  const m = useMutation({ mutationFn: ban, onSuccess: r => { if (!r.ok) { toast.error(r.error); return; } setUsername(''); setReason(''); toast.success('Player banned'); void qc.invalidateQueries({ queryKey: ['bans'] }); }, onError: () => toast.error('Could not ban that player') });
  return <section><h2 className="font-display text-xl font-bold">Ban a player</h2>
    <form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); m.mutate({ data: { username, hours, reason } }); }}>
      <label className="block text-sm">Username<Input value={username} onChange={e => setUsername(e.target.value)} maxLength={40} className="mt-1" /></label>
      <label className="block text-sm">Length<select value={hours} onChange={e => setHours(Number(e.target.value))} className="mt-1 block h-9 w-full rounded-md border bg-background px-3">{lengths.map(l => <option key={l.hours} value={l.hours}>{l.label}</option>)}</select></label>
      <label className="block text-sm">Reason<Textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={300} className="mt-1" /></label>
      <Button type="submit" variant="destructive" disabled={m.isPending || !username.trim() || !reason.trim()}>Ban player</Button>
    </form>
    <h3 className="mt-8 font-semibold">Active bans</h3>
    {bans.data?.length ? <ul className="mt-2 divide-y border-y">{bans.data.map(b => <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm"><div className="min-w-0"><p className="truncate font-semibold">{displayName(b.profiles)}</p><p className="break-words text-muted-foreground">{b.reason} · until {new Date(b.expires_at).toLocaleString()}</p></div><RemoveButton table="bans" id={b.id} /></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No active bans.</p>}
  </section>;
}
