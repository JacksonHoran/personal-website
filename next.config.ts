import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];
const hidden = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];

const pdfFonts = ['./src/fonts/*.woff', './src/fonts/dejavu-sans.ttf'];

const config: NextConfig = {
  // Tests build and run several copies side by side.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  devIndicators: false,
  // Without these, the development server adds files for AI tools to this folder.
  agentRules: false,
  // The editor makes PDFs on request, and reads the fonts for them from disk.
  outputFileTracingIncludes: { '/api/edit/resume-pdf': pdfFonts, '/api/edit/letter-pdf': pdfFonts },
  experimental: { authInterrupts: true, agentUpgrade: false },
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    { source: '/edit/:path*', headers: hidden },
    { source: '/api/:path*', headers: hidden },
  ],
};

export default config;
