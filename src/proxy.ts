import { NextResponse, type NextRequest } from 'next/server';
import { githubStandIn } from './server/settings';

/** Gives every page a content security policy. Only scripts carrying this request's nonce can run. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const development = process.env.NODE_ENV === 'development';
  // The editor shows the real site inside its own page. Nothing else may be framed, by anyone.
  const framed = request.nextUrl.pathname === '/edit/preview';
  const policy = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${development ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    `style-src-attr 'unsafe-inline'`,
    `img-src 'self' blob: data:`,
    `font-src 'self'`,
    `connect-src 'self'${development ? ' ws:' : ''}`,
    `frame-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self' ${githubStandIn() ?? 'https://github.com'}`,
    `frame-ancestors ${framed ? "'self'" : "'none'"}`,
  ].join('; ');

  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set('content-security-policy', policy);
  response.headers.set('x-frame-options', framed ? 'SAMEORIGIN' : 'DENY');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|uploads/|favicon.ico|icon.svg|apple-icon.png|share-image|resume.pdf).*)',
  ],
};
