import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
const AuthContext = createContext<{ user: User | null; isAdmin: boolean; ready: boolean }>({ user: null, isAdmin: false, ready: false });
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => { if (active) { setUser(data.user); setReady(true); } });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      setUser(session?.user ?? null); setReady(true);
      void router.invalidate();
      if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries();
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [router, queryClient]);
  const role = useQuery({ queryKey: ['role', user?.id], enabled: !!user, queryFn: async () => {
    if (!user) return false;
    const result = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
    if (result.error) return false;
    return result.data;
  } });
  return <AuthContext.Provider value={{ user, ready, isAdmin: !!user && role.data === true }}>{children}</AuthContext.Provider>;
}
export function GoogleSignIn() {
  const [busy, setBusy] = useState(false);
  return <Button variant="outline" className="google-sign-in" disabled={busy} onClick={async () => {
    setBusy(true);
    try { const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin }); if (result.error) toast.error('Google sign-in failed. Please try again.'); }
    catch { toast.error('Google sign-in failed. Please try again.'); }
    finally { setBusy(false); }
  }}><svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>Continue with Google</Button>;
}
export function PlayerAvatar({ name, url, userId }: { name: string; url?: string | null; userId?: string | null }) {
  const devs = useQuery({ queryKey: ['developer-ids'], staleTime: 600000, queryFn: async () => { const r = await supabase.rpc('developer_ids'); return (r.data ?? []) as string[]; } });
  const isDev = !!userId && !!devs.data?.includes(userId);
  return <span className="relative shrink-0">{isDev && <span title="Developer" aria-label="Developer" className="absolute -top-3 left-1/2 z-10 -translate-x-1/2 text-sm leading-none">👑</span>}{url ? <img src={url} alt="" referrerPolicy="no-referrer" className="size-9 shrink-0 rounded-full object-cover" /> : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary font-bold text-primary">{name.slice(0, 1).toUpperCase()}</span>}</span>;
}
