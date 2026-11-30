'use client';

import { useSyncExternalStore } from 'react';
import { SITE_URL } from '@/lib/site';

const subscribe = () => () => {};

/** The origin the page is served from. Static HTML uses the public site; once hydrated it follows the real host (dev server, forks). */
export function useOrigin(): string {
  return useSyncExternalStore(subscribe, () => window.location.origin, () => SITE_URL);
}
