import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { loadContent } from '@/server/content';

/** The picture shown when someone shares the site: the planet with the current name and tagline on it. */
export const dynamic = 'force-static';

const read = (file: string) => readFile(path.join(process.cwd(), 'src', file));

export async function GET() {
  const { person } = await loadContent();
  const [planet, font] = await Promise.all([
    read('app/share-image/planet.jpg'),
    read('fonts/gabarito-latin-800-normal.woff'),
  ]);
  const longestWord = Math.max(...person.name.split(/\s+/).map((word) => word.length));
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        backgroundImage: `url(data:image/jpeg;base64,${planet.toString('base64')})`,
        color: '#fff',
        fontFamily: 'Gabarito',
        textAlign: 'center',
        textShadow: '0 3px 0 #0b5b84',
      }}
    >
      <div
        style={{
          maxWidth: 400,
          fontSize: Math.min(92, 660 / longestWord),
          lineHeight: 0.9,
          letterSpacing: '-0.03em',
          justifyContent: 'center',
        }}
      >
        {person.name}
      </div>
      <div
        style={{
          maxWidth: 330,
          marginTop: 18,
          fontSize: 23,
          lineHeight: 1.2,
          justifyContent: 'center',
          textWrap: 'balance',
        }}
      >
        {person.tagline}
      </div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'Gabarito', data: font, weight: 800 }] },
  );
}
