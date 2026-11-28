/** @type {import('next').NextConfig} */
// The office build goes to its own folder so it never overwrites the demo build.
const nextConfig = { distDir: process.env.NEXT_DIST_DIR || '.next' };
export default nextConfig;
