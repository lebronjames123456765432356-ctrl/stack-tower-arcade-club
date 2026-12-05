import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { announcementsOptions } from '@/lib/community-queries';
import { AnnouncementIconView } from './announcement-icon';
// Shows the newest developer announcement to everyone; dismissing hides only that one on this device.
export function AnnouncementBar() {
  const { data } = useQuery(announcementsOptions());
  const [hidden, setHidden] = useState<string | null>(null);
  useEffect(() => { setHidden(localStorage.getItem('mg-dismissed-announcement')); }, []);
  const latest = data?.[0];
  if (!latest || hidden === latest.id) return null;
  return <div role="status" className="border-b border-primary/30 bg-primary/10"><div className="mx-auto grid max-w-6xl grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-2.5 text-sm">
    <span className="grid size-7 place-items-center rounded-md bg-primary text-primary-foreground"><AnnouncementIconView icon={latest.icon} /></span>
    <p className="min-w-0 break-words">{latest.body}</p>
    <button type="button" aria-label="Dismiss announcement" className="text-muted-foreground hover:text-foreground" onClick={() => { localStorage.setItem('mg-dismissed-announcement', latest.id); setHidden(latest.id); }}><X className="size-4" /></button>
  </div></div>;
}
