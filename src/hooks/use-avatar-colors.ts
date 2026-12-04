import { useEffect, useState } from 'react';
// Samples a few colors from a profile picture for the profile banner; falls back when the image can't be read.
export function useAvatarColors(url?: string | null) {
  const [colors, setColors] = useState<string[] | null>(null);
  useEffect(() => {
    setColors(null);
    if (!url) return;
    const img = new Image();
    if (!url.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 3;
        const ctx = c.getContext('2d'); if (!ctx) return;
        ctx.drawImage(img, 0, 0, 3, 3);
        const d = ctx.getImageData(0, 0, 3, 3).data;
        setColors([0, 4, 8].map(i => `rgb(${d[i * 4]} ${d[i * 4 + 1]} ${d[i * 4 + 2]})`));
      } catch { setColors(null); }
    };
    img.src = url;
  }, [url]);
  return colors;
}
