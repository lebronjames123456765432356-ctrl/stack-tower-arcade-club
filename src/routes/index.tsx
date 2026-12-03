import { createFileRoute } from '@tanstack/react-router';
import { CommunityFeed } from '@/components/community-feed';
import { SiteHeader } from '@/components/site-header';
import { OverallLeaderboard } from '@/components/leaderboard';
import { feedOptions, overallOptions } from '@/lib/community-queries';
const description = 'The UG Games community: posts, photos, conversations and arcade champions.';
export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { page?: number } => ({ page: Math.max(0, Math.floor(Number(search['page']) || 0)) }),
  loaderDeps: ({ search }) => ({ page: search.page ?? 0 }),
  loader: async ({ context, deps }) => { await Promise.all([context.queryClient.ensureQueryData(feedOptions(deps.page)), context.queryClient.ensureQueryData(overallOptions())]); },
  head: () => ({ meta: [{ title: 'Homepage — UG Games' }, { name: 'description', content: description }, { property: 'og:title', content: 'Homepage — UG Games' }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: Homepage,
});
function Homepage() {
  const { page = 0 } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-6xl px-5 pb-16"><div className="py-8"><p className="text-xs font-semibold uppercase text-primary">MG COMMUNITY</p><h1 className="mt-2 font-display text-4xl font-extrabold">Homepage</h1></div><div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px]"><section className="min-w-0"><CommunityFeed page={page} onPage={next => void navigate({ search: { page: next } })} /></section><aside className="min-w-0"><OverallLeaderboard /></aside></div></main></div>;
}
