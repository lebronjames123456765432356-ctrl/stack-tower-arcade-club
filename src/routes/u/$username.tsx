import { createFileRoute, notFound } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { ProfileView } from '@/components/profile-view';
import { SiteHeader } from '@/components/site-header';
import { getProfile } from '@/lib/community.functions';
const profileOptions = (username: string) => ({ queryKey: ['profile', username.toLowerCase()], queryFn: () => getProfile({ data: { username } }) });
export const Route = createFileRoute('/u/$username')({
  loader: async ({ context, params }) => { const p = await context.queryClient.ensureQueryData(profileOptions(params.username)); if (!p) throw notFound(); return p; },
  head: ({ loaderData }) => ({ meta: loaderData ? [{ title: `${loaderData.username} — MG Post` }, { name: 'description', content: loaderData.bio || `${loaderData.display_name} on MG Post` }] : [{ title: 'Player not found — MG Post' }, { name: 'robots', content: 'noindex' }] }),
  errorComponent: () => <div className="min-h-screen"><SiteHeader /><p className="p-10 text-center">Could not load this profile.</p></div>,
  notFoundComponent: () => <div className="min-h-screen"><SiteHeader /><p className="p-10 text-center">Player not found.</p></div>,
  component: ProfilePage,
});
function ProfilePage() {
  const { username } = Route.useParams();
  const { data: p } = useQuery(profileOptions(username));
  if (!p) return null;
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-2xl px-5 pb-16 pt-4"><ProfileView p={p} /></main></div>;
}
