import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Gamepad2, LogOut, ShieldCheck } from 'lucide-react';
import { AnnouncementBar } from './announcement-bar';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth, GoogleSignIn, PlayerAvatar, NameTag, displayName } from './auth-provider';
import { Button } from './ui/button';
export function SiteHeader() {
  const { user, isAdmin, profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return <><AnnouncementBar /><header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5">
    <Link to="/" className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><Gamepad2 className="size-5" /></span><span className="font-display text-xl font-extrabold">MG Games</span></Link>
    <nav className="flex items-center gap-5 text-sm font-medium"><Link to="/" activeOptions={{ exact: true }} activeProps={{ className: 'text-primary' }} className="text-muted-foreground">Homepage</Link><Link to="/minigames" activeProps={{ className: 'text-primary' }} className="text-muted-foreground">Mini Games</Link>{isAdmin && <Link to="/moderation" activeProps={{ className: 'text-primary' }} className="text-muted-foreground">Moderation</Link>}</nav>
    {user ? <div className="flex min-w-0 items-center gap-2"><PlayerAvatar name={displayName(profile)} url={profile?.avatar_url} userId={user.id} /><NameTag name={displayName(profile)} userId={user.id} className="max-w-36 text-sm" />{isAdmin && <ShieldCheck className="size-4 text-primary" aria-label="Developer" />}<Button variant="ghost" size="icon" aria-label="Sign out" title="Sign out" onClick={async () => { await queryClient.cancelQueries(); queryClient.clear(); const { error } = await supabase.auth.signOut(); if (error) { toast.error('Could not sign out'); return; } void navigate({ to: '/', replace: true }); }}><LogOut /></Button></div> : <GoogleSignIn />}
  </header></>;
}
