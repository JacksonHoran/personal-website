import Link from 'next/link';
import { headers } from 'next/headers';
import { loadContent } from '@/server/content';

export default async function NotFound() {
  await headers();
  const { ui } = await loadContent();
  return (
    <main className="notice">
      <h1>{ui.notFoundTitle}</h1>
      <p>{ui.notFoundBody}</p>
      <p className="notice-actions">
        <Link className="btn go" href="/" prefetch={false}>
          {ui.backToRide}
        </Link>
        <Link className="btn" href="/resume" prefetch={false}>
          {ui.readResume}
        </Link>
      </p>
    </main>
  );
}
