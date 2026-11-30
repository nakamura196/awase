'use client';

// A card preview on the top page. The still image shows by default; the short muted clip plays
// only while the pointer is over the card or the card has keyboard focus, so several clips never
// move at once. Touch screens (no hover) and prefers-reduced-motion users see only the still.
import { useEffect, useRef } from 'react';

export default function UseCaseClip({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    // The whole card (the link around the clip) is the hover / focus target.
    const card = video.closest('a, li') ?? video;
    const play = () => {
      video.play().catch(() => {});
    };
    // load() drops the played frames, so the still image comes back.
    const stop = () => {
      video.pause();
      video.load();
    };
    card.addEventListener('pointerenter', play);
    card.addEventListener('pointerleave', stop);
    card.addEventListener('focusin', play);
    card.addEventListener('focusout', stop);
    return () => {
      card.removeEventListener('pointerenter', play);
      card.removeEventListener('pointerleave', stop);
      card.removeEventListener('focusin', play);
      card.removeEventListener('focusout', stop);
    };
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      width={640}
      height={400}
      className="w-full aspect-[16/10] object-cover bg-[var(--ds-surface-2)]"
    />
  );
}
