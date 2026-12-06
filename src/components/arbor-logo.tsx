import { useId } from 'react';
// Arbor tree mark: three lime-to-emerald chevron tiers on a tapered trunk.
export function ArborMark({ className = 'size-8' }: { className?: string }) {
  const id = useId();
  return <svg viewBox="0 0 100 100" className={className} aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand-lime)" /><stop offset="1" stopColor="var(--brand-emerald)" /></linearGradient></defs>
    <g fill={`url(#${id})`}><path d="M50 4 86 34H72L54 21v13h-8V21L28 34H14Z" /><path d="M46 36 54 36 54 42 92 62H76L54 47v15h-8V47L24 62H8L46 42Z" /><path d="M46 64h8l40 22H78L54 70v12l6 14H40l6-14V70L22 86H6Z" /></g></svg>;
}
export function ArborLogo() {
  return <span className="flex items-center gap-2"><ArborMark /><span className="font-display text-2xl font-extrabold tracking-tight">Arbor</span></span>;
}
