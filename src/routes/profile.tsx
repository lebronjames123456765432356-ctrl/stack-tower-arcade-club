import { createFileRoute } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { SiteHeader } from '@/components/site-header';
import { GoogleSignIn, useAuth } from '@/components/auth-provider';
import { ProfileView } from '@/components/profile-view';
import { getMyProfile } from '@/lib/community.functions';
export const Route = createFileRoute('/profile')({
  head: () => ({ meta: [{ title: 'Your profile — MG Post' }, { name: 'robots', content: 'noindex' }] }),
  component: MyProfile,
});
function MyProfile() {
  const { user, ready } = useAuth();
  const load = useServerFn(getMyProfile);
  const q = useQuery({ queryKey: ['my-profile', user?.id], enabled: !!user, queryFn: () => load() });
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-2xl px-5 pb-16 pt-4">
    {!ready ? null : !user ? <div className="mt-6 space-y-3"><h1 className="font-display text-3xl font-extrabold">Your profile</h1><p>Sign in to set up your profile.</p><GoogleSignIn /></div>
      : q.data ? <ProfileView p={q.data} /> : q.isError ? <p className="mt-6">Could not load your profile.</p> : null}
  </main></div>;
}
