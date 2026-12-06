import { useState, type ComponentProps } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchUsers } from '@/lib/community.functions';
import { Textarea } from './ui/textarea';
import { Input } from './ui/input';
// Suggests usernames while typing. Free text completes "@name" tokens; plain mode completes the whole value.
export function useUserSearch(q: string) {
  return useQuery({ queryKey: ['user-search', q], enabled: q.length > 0, staleTime: 30000, queryFn: () => searchUsers({ data: { q } }) });
}
type Props = { value: string; onValueChange: (v: string) => void; multiline?: boolean; plain?: boolean } & Omit<ComponentProps<'textarea'> & ComponentProps<'input'>, 'value' | 'onChange'>;
export function MentionField({ value, onValueChange, multiline, plain, className, ...rest }: Props) {
  const [caret, setCaret] = useState(0);
  const [open, setOpen] = useState(false);
  const before = value.slice(0, caret);
  const token = plain ? value.replace(/^@/, '') : (/@([A-Za-z0-9_]{1,20})$/.exec(before)?.[1] ?? '');
  const { data } = useUserSearch(open ? token : '');
  const pick = (name: string) => {
    if (plain) { onValueChange(name); setOpen(false); return; }
    const start = before.length - token.length;
    const next = `${value.slice(0, start)}${name} ${value.slice(caret)}`;
    onValueChange(next); setCaret(start + name.length + 1); setOpen(false);
  };
  const handlers = { value, onChange: (e: { target: HTMLTextAreaElement | HTMLInputElement }) => { onValueChange(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); setOpen(true); }, onBlur: () => setTimeout(() => setOpen(false), 150), onKeyUp: (e: { currentTarget: HTMLTextAreaElement | HTMLInputElement }) => setCaret(e.currentTarget.selectionStart ?? 0) };
  const list = open && token && data?.length ? data.filter(u => u.username) : [];
  return <div className="relative min-w-0 flex-1">
    {multiline ? <Textarea {...(rest as ComponentProps<'textarea'>)} {...handlers} className={className} /> : <Input {...(rest as ComponentProps<'input'>)} {...handlers} className={className} />}
    {!!list.length && <ul role="listbox" aria-label="Username suggestions" className="absolute left-0 top-full z-30 mt-1 w-64 overflow-hidden rounded-md border bg-popover shadow-lg">{list.map(u => <li key={u.id}><button type="button" role="option" aria-selected="false" onMouseDown={e => { e.preventDefault(); pick(u.username ?? ''); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-secondary">{u.avatar_url ? <img src={u.avatar_url} alt="" className="size-6 rounded-full object-cover" /> : <span className="grid size-6 place-items-center rounded-full bg-secondary text-xs text-primary">{(u.username ?? '?').slice(0, 1).toUpperCase()}</span>}@{u.username}</button></li>)}</ul>}
  </div>;
}
// Renders post/comment text with @username links.
export function RichText({ text }: { text: string }) {
  return <>{text.split(/(@[A-Za-z0-9_]{3,20})/g).map((part, i) => part.startsWith('@') && i % 2 === 1 ? <a key={i} href={`/u/${part.slice(1)}`} className="font-semibold text-primary hover:underline">{part}</a> : part)}</>;
}
