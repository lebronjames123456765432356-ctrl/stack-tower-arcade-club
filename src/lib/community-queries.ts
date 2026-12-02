import { queryOptions } from '@tanstack/react-query';
import { getFeed, getBoard, getOverall, getComments } from './community.functions';
export const feedOptions = (page = 0) => queryOptions({ queryKey: ['feed', page], queryFn: () => getFeed({ data: { page } }), staleTime: 30000 });
export const boardOptions = (slug: string) => queryOptions({ queryKey: ['board', slug], queryFn: () => getBoard({ data: { slug } }) });
export const overallOptions = () => queryOptions({ queryKey: ['overall'], queryFn: () => getOverall() });
export const commentsOptions = (postId: string) => queryOptions({ queryKey: ['comments', postId], queryFn: () => getComments({ data: { postId } }) });
