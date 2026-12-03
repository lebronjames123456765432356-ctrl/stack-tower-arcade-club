import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { updateAvatar, updateProfile } from '@/lib/community.functions';
export function ProfileEditor({ initial }: { initial: { username: string; bio: string } }) {
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio);
  const save = useServerFn(updateProfile);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const m = useMutation({ mutationFn: () => save({ data: { username, bio } }), onSuccess: r => { if (!r.ok) { toast.error(r.error); return; } toast.success('Profile saved'); void qc.invalidateQueries(); void navigate({ to: '/u/$username', params: { username } }); }, onError: () => toast.error('Username: 3–20 letters, numbers or _') });
  const saveAvatar = useServerFn(updateAvatar);
  const pic = useMutation({ mutationFn: async (file: File) => saveAvatar({ data: { avatar: await shrink(file) } }), onSuccess: () => { toast.success('Picture updated'); void qc.invalidateQueries(); }, onError: () => toast.error('Could not use that picture') });
  return <form className="mt-8 space-y-3 rounded-lg border p-5" onSubmit={e => { e.preventDefault(); m.mutate(); }}>
    <h2 className="font-display text-xl font-bold">Edit profile</h2>
    <label className="block text-sm">Profile picture<Input type="file" accept="image/*" disabled={pic.isPending} className="mt-1" onChange={e => { const f = e.target.files?.[0]; if (f) pic.mutate(f); e.target.value = ''; }} /></label>
    <label className="block text-sm">Username<Input value={username} onChange={e => setUsername(e.target.value)} maxLength={20} className="mt-1" /></label>
    <label className="block text-sm">Bio<Textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={300} className="mt-1" /></label>
    <Button type="submit" disabled={m.isPending}>Save</Button>
  </form>;
}

async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const size = 160, side = Math.min(img.width, img.height);
  const c = document.createElement('canvas'); c.width = c.height = size;
  c.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL('image/jpeg', 0.85);
}
