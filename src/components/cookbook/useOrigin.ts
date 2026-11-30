'use client';

import { useEffect, useState } from 'react';
import { SITE_URL } from '@/lib/site';

/** The origin the page is served from. Static HTML uses the public site; once mounted it follows the real host (dev server, forks). */
export function useOrigin(): string {
  const [origin, setOrigin] = useState<string>(SITE_URL);
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}
