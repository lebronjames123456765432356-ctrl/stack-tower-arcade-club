import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { updateProfile } from '@/lib/community.functions';
export function ProfileEditor({ initial }: { initial: { username: string; bio: string } }) {
  const [username, setUsername] = useState(initial.username);
  const [bio, setBio] = useState(initial.bio);
  const save = useServerFn(updateProfile);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const m = useMutation({ mutationFn: () => save({ data: { username, bio } }), onSuccess: r => { if (!r.ok) { toast.error(r.error); return; } toast.success('Profile saved'); void qc.invalidateQueries(); void navigate({ to: '/u/$username', params: { username } }); }, onError: () => toast.error('Username: 3–20 letters, numbers or _') });
  return <form className="mt-8 space-y-3 rounded-lg border p-5" onSubmit={e => { e.preventDefault(); m.mutate(); }}>
    <h2 className="font-display text-xl font-bold">Edit profile</h2>
    <label className="block text-sm">Username<Input value={username} onChange={e => setUsername(e.target.value)} maxLength={20} className="mt-1" /></label>
    <label className="block text-sm">Bio<Textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={300} className="mt-1" /></label>
    <Button type="submit" disabled={m.isPending}>Save</Button>
  </form>;
}
