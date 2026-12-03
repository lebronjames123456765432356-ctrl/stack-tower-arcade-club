import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { SiteHeader } from '@/components/site-header';
import { GoogleSignIn, useAuth } from '@/components/auth-provider';
import { ProfileEditor } from '@/components/profile-editor';
import { getMyProfile } from '@/lib/community.functions';
export const Route = createFileRoute('/profile')({
  head: () => ({ meta: [{ title: 'Your profile — UG Games' }, { name: 'robots', content: 'noindex' }] }),
  component: MyProfile,
});
function MyProfile() {
  const { user, ready } = useAuth();
  const load = useServerFn(getMyProfile);
  const q = useQuery({ queryKey: ['my-profile', user?.id], enabled: !!user, queryFn: () => load() });
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-2xl px-5 py-10">
    <h1 className="font-display text-3xl font-extrabold">Your profile</h1>
    {!ready ? null : !user ? <div className="mt-6 space-y-3"><p>Sign in to set up your profile.</p><GoogleSignIn /></div>
      : q.data ? <>{q.data.username ? <p className="mt-2 text-sm">Public page: <Link to="/u/$username" params={{ username: q.data.username }} className="text-primary">@{q.data.username}</Link></p> : <p className="mt-2 text-sm text-muted-foreground">Pick a username so others can find you.</p>}<ProfileEditor initial={{ username: q.data.username ?? '', bio: q.data.bio }} /></>
      : q.isError ? <p className="mt-6">Could not load your profile.</p> : null}
  </main></div>;
}
