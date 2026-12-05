// Uploads a profile picture to ImageKit under a fixed per-user name, so a new upload replaces the old file.
export async function uploadAvatar(userId: string, dataUrl: string): Promise<string | null> {
  const key = process.env['IMAGEKIT_PRIVATE_KEY'];
  if (!key) return null;
  const form = new FormData();
  form.set('file', dataUrl);
  form.set('fileName', `${userId}.jpg`);
  form.set('folder', '/avatars');
  form.set('useUniqueFileName', 'false');
  form.set('overwriteFile', 'true');
  const res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', headers: { Authorization: `Basic ${btoa(`${key}:`)}` }, body: form });
  if (!res.ok) { console.error('ImageKit upload failed', res.status); return null; }
  const json = (await res.json()) as { url?: string };
  // Version query busts CDN and browser caches so the old picture never reappears.
  return json.url ? `${json.url}?v=${Date.now()}` : null;
}
