/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server-rendered on Vercel. The newsletter needs route handlers and server
  // actions, so this is no longer a static `output: 'export'` build.
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.sanity.io' }],
  },
  // /day reads its encrypted month files from disk at request time (lib/crown.js),
  // so they must ship inside that route's serverless function.
  outputFileTracingIncludes: {
    '/day': ['./data/crown/*.bin'],
  },
};

export default nextConfig;
