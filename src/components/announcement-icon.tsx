import { Gamepad2, PartyPopper, Wrench } from 'lucide-react';
export const announcementIcons = { wrench: { Icon: Wrench, label: 'Wrench' }, gamepad: { Icon: Gamepad2, label: 'Game controller' }, confetti: { Icon: PartyPopper, label: 'Confetti' } } as const;
export type AnnouncementIcon = keyof typeof announcementIcons;
export function AnnouncementIconView({ icon, className = 'size-4' }: { icon: string; className?: string }) {
  const { Icon } = announcementIcons[icon as AnnouncementIcon] ?? announcementIcons.wrench;
  return <Icon className={className} aria-hidden />;
}
