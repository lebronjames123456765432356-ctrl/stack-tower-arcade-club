import { queryOptions } from '@tanstack/react-query';
import { getFeed, getBoard, getOverall, getComments, getPlayerBests, getAnnouncements } from './community.functions';
export const feedOptions = (page = 0) => queryOptions({ queryKey: ['feed', page], queryFn: () => getFeed({ data: { page } }), staleTime: 30000 });
export const boardOptions = (slug: string) => queryOptions({ queryKey: ['board', slug], queryFn: () => getBoard({ data: { slug } }) });
export const overallOptions = () => queryOptions({ queryKey: ['overall'], queryFn: () => getOverall() });
export const commentsOptions = (postId: string) => queryOptions({ queryKey: ['comments', postId], queryFn: () => getComments({ data: { postId } }) });
export const userPostsOptions = (userId: string) => queryOptions({ queryKey: ['feed', 'user', userId], queryFn: () => getFeed({ data: { page: 0, userId } }) });
export const bestsOptions = (userId: string) => queryOptions({ queryKey: ['bests', userId], queryFn: () => getPlayerBests({ data: { userId } }) });
export const announcementsOptions = () => queryOptions({ queryKey: ['announcements'], queryFn: () => getAnnouncements(), staleTime: 60000 });
