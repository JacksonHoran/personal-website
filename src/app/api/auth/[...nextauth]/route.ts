import type { NextRequest } from 'next/server';
import { handlers } from '@/server/auth';
import { signInSettings } from '@/server/settings';

const whenSetUp = (handle: (request: NextRequest) => Promise<Response>) => async (request: NextRequest) =>
  signInSettings() ? handle(request) : new Response('Not found', { status: 404 });

export const GET = whenSetUp(handlers.GET);
export const POST = whenSetUp(handlers.POST);
