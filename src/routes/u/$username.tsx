import { createFileRoute, notFound } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ProfileEditor } from '@/components/profile-editor';
import { SiteHeader } from '@/components/site-header';
import { PlayerAvatar, useAuth } from '@/components/auth-provider';
import { getProfile } from '@/lib/community.functions';
const profileOptions = (username: string) => ({ queryKey: ['profile', username.toLowerCase()], queryFn: () => getProfile({ data: { username } }) });
export const Route = createFileRoute('/u/$username')({
  loader: async ({ context, params }) => { const p = await context.queryClient.ensureQueryData(profileOptions(params.username)); if (!p) throw notFound(); return p; },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `@${loaderData.username} — UG Games` }, { name: 'description', content: loaderData.bio || `${loaderData.display_name} on UG Games` }] : [{ title: 'Player not found — UG Games' }, { name: 'robots', content: 'noindex' }] }),
  errorComponent: () => <div className="min-h-screen"><SiteHeader /><p className="p-10 text-center">Could not load this profile.</p></div>,
  notFoundComponent: () => <div className="min-h-screen"><SiteHeader /><p className="p-10 text-center">Player not found.</p></div>,
  component: ProfilePage,
});
function ProfilePage() {
  const { username } = Route.useParams();
  const { data: p } = useQuery(profileOptions(username));
  const { user } = useAuth();
  if (!p) return null;
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-2xl px-5 py-10">
    <div className="flex items-center gap-4"><PlayerAvatar name={p.display_name} url={p.avatar_url} userId={p.id} /><div className="min-w-0"><h1 className="truncate font-display text-3xl font-extrabold">{p.display_name}</h1><p className="text-primary">@{p.username}</p></div></div>
    <p className="mt-6 whitespace-pre-wrap text-muted-foreground">{p.bio || 'No bio yet.'}</p>
    {user?.id === p.id && <ProfileEditor initial={{ username: p.username ?? '', bio: p.bio }} />}
  </main></div>;
}
