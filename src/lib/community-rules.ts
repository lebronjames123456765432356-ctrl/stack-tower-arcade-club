import { z } from 'zod';
export const scoreInput = z.object({ slug: z.enum(['stack-tower', 'hoop-streak', 'pullback-golf']), score: z.number().int().min(0).max(100000) }).refine(v => v.slug !== 'pullback-golf' || v.score >= 5, 'A golf round needs at least 5 shots');
export const postInput = z.object({ body: z.string().trim().max(2000), imagePaths: z.array(z.string().max(300)).max(4) }).refine(v => v.body.length > 0 || v.imagePaths.length > 0, 'Add text or a photo');
export const commentInput = z.object({ postId: z.string().uuid(), body: z.string().trim().min(1).max(1000) });
export function rankPoints(rank: number) { return Math.max(1, 101 - rank); }
export function isBetterScore(slug: string, next: number, previous: number) { return slug === 'pullback-golf' ? next < previous : next > previous; }
