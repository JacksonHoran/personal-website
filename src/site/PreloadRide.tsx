'use client';

import dynamic from 'next/dynamic';

const Nothing = () => null;

/**
 * Draws nothing. Next.js adds a preload for whatever a dynamic component imports to the page it sends, so the
 * browser fetches the scene along with the page's own scripts and not after them. The import itself must not
 * run here. The server has no use for the scene, and the page would wait for it before it reacts to anything.
 */
export const PreloadRide = dynamic(async () => {
  if (typeof window === 'undefined') return Nothing;
  void (() => import('@/scene/ride'));
  return Nothing;
});
