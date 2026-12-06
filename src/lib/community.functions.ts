import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { scoreInput, postInput, commentInput } from './community-rules';

export const getFeed = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ page: z.number().int().min(0).default(0), userId: z.string().uuid().optional() }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const db = publicClient();
  let query = db.from('posts').select('*, profiles!posts_user_id_fkey(display_name, avatar_url, username), post_likes(count), comments(count), reaction_slots(emoji, created_by), reaction_votes(emoji, user_id)');
  if (data.userId) query = query.eq('user_id', data.userId);
  const result = await query.order('pinned', { ascending: false }).order('created_at', { ascending: false }).order('id').range(data.page * 20, data.page * 20 + 19);
  if (result.error) throw new Error('Could not load posts');
  const paths = [...new Set((result.data ?? []).flatMap(p => p.image_paths))];
  // Photos are private; only paths already stored on published posts are signed, with the server client.
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const signed = paths.length ? await supabaseAdmin.storage.from('post-images').createSignedUrls(paths, 3600) : null;
  if (signed?.error) throw new Error('Could not load photos');
  const imageUrls: Record<string, string> = {};
  for (const image of signed?.data ?? []) {
    if (image.path && image.signedUrl) {
      const signedUrl = new URL(image.signedUrl);
      imageUrls[image.path] = `${import.meta.env['VITE_SUPABASE_URL']}${signedUrl.pathname}${signedUrl.search}`;
    }
  }
  return { posts: result.data ?? [], imageUrls };
});
export const getBoard = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ slug: z.string() }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const db = publicClient();
  const result = await db.from('scores').select('*, profiles(display_name, avatar_url, username)').eq('game_slug', data.slug).order('score', { ascending: data.slug === 'pullback-golf' }).order('updated_at').limit(10);
  if (result.error) throw new Error('Could not load leaderboard');
  return result.data ?? [];
});
export const getOverall = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicClient } = await import('./community.server');
  const result = await publicClient().from('overall_leaderboard').select('*').order('points', { ascending: false }).order('user_id').limit(10);
  if (result.error) throw new Error('Could not load rankings');
  return result.data ?? [];
});
export const getComments = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ postId: z.string().uuid() }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const result = await publicClient().from('comments').select('*, profiles(display_name, avatar_url, username)').eq('post_id', data.postId).order('created_at', { ascending: false }).limit(50);
  if (result.error) throw new Error('Could not load comments');
  return (result.data ?? []).reverse().sort((a, b) => Number(b.pinned) - Number(a.pinned));
});
export const saveScore = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => scoreInput.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.rpc('submit_score', { _slug: data.slug, _score: data.score });
  if (result.error) throw new Error('Could not save score');
  return { saved: true };
});
export const createPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => postInput.parse(input)).handler(async ({ data, context }) => {
  if (data.imagePaths.some(path => !path.startsWith(`${context.userId}/`) || path.includes('..'))) throw new Error('Invalid photo');
  const result = await context.supabase.from('posts').insert({ user_id: context.userId, body: data.body, image_paths: data.imagePaths }).select('id').single();
  if (result.error) throw new Error('Could not publish post');
  return result.data;
});
export const addComment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => commentInput.parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.from('comments').insert({ user_id: context.userId, post_id: data.postId, body: data.body });
  if (result.error) throw new Error('Could not add comment');
  return { saved: true };
});
export const toggleLike = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ postId: z.string().uuid(), liked: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  const result = data.liked
    ? await context.supabase.from('post_likes').delete().eq('post_id', data.postId).eq('user_id', context.userId)
    : await context.supabase.from('post_likes').insert({ post_id: data.postId, user_id: context.userId });
  if (result.error) throw new Error('Could not update like');
  return { saved: true };
});
export const removeEntry = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ table: z.enum(['posts', 'comments', 'scores', 'announcements', 'bans']), id: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
  // RLS permits the owner or an admin only; matching rows must be returned so denied removal is not a false success.
  const result = await context.supabase.from(data.table).delete().eq('id', data.id).select('id');
  if (result.error || !result.data?.length) throw new Error('You cannot remove this entry');
  return { removed: true };
});
export const getProfile = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ username: z.string().max(40) }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const result = await publicClient().from('profiles').select('id, username, display_name, avatar_url, bio, created_at').ilike('username', data.username.replace(/[%_\\]/g, '\\$&')).maybeSingle();
  if (result.error) throw new Error('Could not load profile');
  return result.data;
});
export const getMyProfile = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const result = await context.supabase.from('profiles').select('id, username, display_name, avatar_url, bio').eq('id', context.userId).single();
  if (result.error) throw new Error('Could not load profile');
  return result.data;
});
export const updateProfile = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ username: z.string().regex(/^[A-Za-z0-9_]{3,20}$/, 'Username: 3–20 letters, numbers or _'), bio: z.string().trim().max(300) }).parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.from('profiles').update({ username: data.username, bio: data.bio }).eq('id', context.userId);
  if (result.error) return { ok: false, error: result.error.code === '23505' ? 'That username is taken' : 'Could not save profile' };
  return { ok: true, error: null };
});
export const updateAvatar = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ avatar: z.string().max(80000).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/, 'Invalid picture') }).parse(input)).handler(async ({ data, context }) => {
  // Stored on ImageKit's CDN; falls back to the small inline JPEG if ImageKit is unavailable.
  const { uploadAvatar } = await import('./imagekit.server');
  const url = await uploadAvatar(context.userId, data.avatar).catch(() => null);
  const result = await context.supabase.from('profiles').update({ avatar_url: url ?? data.avatar }).eq('id', context.userId);
  if (result.error) throw new Error('Could not save picture');
  return { ok: true };
});
export const getPlayerBests = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const result = await publicClient().from('scores').select('game_slug, score').eq('user_id', data.userId);
  if (result.error) throw new Error('Could not load scores');
  return result.data ?? [];
});

export const getAnnouncements = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicClient } = await import('./community.server');
  const result = await publicClient().from('announcements').select('id, icon, body, created_at, author_id, profiles!announcements_author_id_fkey(username, display_name)').order('created_at', { ascending: false }).limit(5);
  if (result.error) throw new Error('Could not load announcements');
  return result.data ?? [];
});
// Admin-only actions below are enforced by RLS (has_role admin); a non-admin call affects no rows or fails.
export const postAnnouncement = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ icon: z.enum(['wrench', 'gamepad', 'confetti']), body: z.string().trim().min(1).max(280) }).parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.from('announcements').insert(data);
  if (result.error) throw new Error('Could not post announcement');
  return { saved: true };
});
export const pinPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ postId: z.string().uuid(), pinned: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  const result = await context.supabase.from('posts').update({ pinned: data.pinned }).eq('id', data.postId).select('id');
  if (result.error || !result.data?.length) throw new Error('Could not pin post');
  return { saved: true };
});
export const getBans = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const result = await context.supabase.from('bans').select('id, reason, expires_at, created_at, user_id, profiles(username, display_name)').gt('expires_at', new Date().toISOString()).order('expires_at');
  if (result.error) throw new Error('Could not load bans');
  return result.data ?? [];
});
export const banUser = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ username: z.string().trim().min(1).max(40), hours: z.number().int().min(1).max(24 * 3650), reason: z.string().trim().min(1).max(300) }).parse(input)).handler(async ({ data, context }) => {
  const target = await context.supabase.from('profiles').select('id').ilike('username', data.username.replace(/^@/, '').replace(/[%_\\]/g, '\\$&')).maybeSingle();
  if (target.error || !target.data) return { ok: false, error: 'No player with that username' };
  if (target.data.id === context.userId) return { ok: false, error: 'You cannot ban yourself' };
  const result = await context.supabase.from('bans').insert({ user_id: target.data.id, reason: data.reason, expires_at: new Date(Date.now() + data.hours * 3600000).toISOString() });
  if (result.error) return { ok: false, error: 'Could not ban that player' };
  return { ok: true, error: null };
});

const REACTIONS = ['🔥', '👍', '👎', '🙂', '😂', '😭', '😢', '🥲', '🌲', '🥖', '✨', '⭐', '🤔'] as const;
// Votes and slots are checked again by database triggers (allowed emoji, 3 extra slots, first reactor picks).
export const reactToPost = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ postId: z.string().uuid(), emoji: z.enum(REACTIONS), voted: z.boolean(), newSlot: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  if (data.voted) {
    const r = await context.supabase.from('reaction_votes').delete().eq('post_id', data.postId).eq('user_id', context.userId).eq('emoji', data.emoji);
    if (r.error) throw new Error('Could not update reaction');
    return { ok: true, error: null };
  }
  if (data.newSlot) {
    const slot = await context.supabase.from('reaction_slots').insert({ post_id: data.postId, emoji: data.emoji, created_by: context.userId });
    if (slot.error) return { ok: false, error: slot.error.message.includes('already chosen') ? 'Reactions for this post were already chosen' : 'No more reaction slots on this post' };
  }
  const r = await context.supabase.from('reaction_votes').insert({ post_id: data.postId, user_id: context.userId, emoji: data.emoji });
  if (r.error && r.error.code !== '23505') return { ok: false, error: 'Could not react' };
  return { ok: true, error: null };
});
export const toggleFollow = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), following: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  const r = data.following
    ? await context.supabase.from('follows').delete().eq('follower_id', context.userId).eq('followee_id', data.userId)
    : await context.supabase.from('follows').insert({ follower_id: context.userId, followee_id: data.userId });
  if (r.error) throw new Error('Could not update follow');
  return { ok: true };
});
export const getFollowInfo = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input)).handler(async ({ data }) => {
  const { publicClient } = await import('./community.server');
  const db = publicClient();
  const [followers, following] = await Promise.all([db.from('follows').select('follower_id', { count: 'exact' }).eq('followee_id', data.userId).limit(1000), db.from('follows').select('followee_id', { count: 'exact', head: true }).eq('follower_id', data.userId)]);
  if (followers.error || following.error) throw new Error('Could not load follows');
  return { followers: followers.count ?? 0, following: following.count ?? 0, followerIds: (followers.data ?? []).map(f => f.follower_id) };
});
export const searchUsers = createServerFn({ method: 'GET' }).inputValidator((input: unknown) => z.object({ q: z.string().max(20) }).parse(input)).handler(async ({ data }) => {
  const q = data.q.replace(/[^A-Za-z0-9_]/g, '');
  if (!q) return [];
  const { publicClient } = await import('./community.server');
  const r = await publicClient().from('profiles').select('id, username, avatar_url, display_name').ilike('username', `${q}%`).order('username').limit(6);
  if (r.error) return [];
  return r.data ?? [];
});
export const pinComment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => z.object({ commentId: z.string().uuid(), pinned: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
  const r = await context.supabase.rpc('pin_comment', { _comment: data.commentId, _pinned: data.pinned });
  if (r.error) throw new Error('Could not pin comment');
  return { ok: true };
});
export const getNotifications = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const r = await context.supabase.from('notifications').select('id, kind, detail, read, created_at, post_id, actor_id, profiles!notifications_actor_id_fkey(username, display_name, avatar_url)').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(50);
  if (r.error) throw new Error('Could not load notifications');
  return r.data ?? [];
});
export const markNotificationsRead = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const r = await context.supabase.from('notifications').update({ read: true }).eq('user_id', context.userId).eq('read', false);
  if (r.error) throw new Error('Could not update notifications');
  return { ok: true };
});
export const getMyBan = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const r = await context.supabase.from('bans').select('reason, expires_at').eq('user_id', context.userId).gt('expires_at', new Date().toISOString()).order('expires_at', { ascending: false }).limit(1).maybeSingle();
  return r.data ?? null;
});
