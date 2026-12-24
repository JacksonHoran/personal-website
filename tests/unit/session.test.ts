import { expect, test } from 'vitest';
import { SESSION_SECONDS, continueSession, startSession } from '@/server/session';

const HOUR = 60 * 60 * 1000;

test('a session ends twelve hours after signing in, however often it is used', () => {
  expect(SESSION_SECONDS).toBe(12 * 60 * 60);
  let token: ReturnType<typeof startSession> | null = startSession('1001', 0);
  for (let hour = 1; hour < 12; hour++) token = token && continueSession(token, hour * HOUR);
  expect(token).toEqual({ githubId: '1001', signedInAt: 0 });
  expect(continueSession(token!, 12 * HOUR)).toBeNull();
});

test('a session from before sign-in times were kept has to start again', () => {
  expect(continueSession({ githubId: '1001' })).toBeNull();
  expect(continueSession({ githubId: '1001', signedInAt: 'yesterday' })).toBeNull();
});
