/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Card art is loaded from publisher-sanctioned CDNs (Scryfall, pokemontcg.io,
  // etc.). We use plain <img> tags rather than next/image so no per-host image
  // config is required and any sanctioned CDN works out of the box.
  eslint: {
    // Lint is available via `npm run lint`; don't fail production builds on it.
    ignoreDuringBuilds: true,
  },
  experimental: {
    // Native binaries and __dirname-relative binary lookups webpack must not
    // inline: Remotion's renderer stack (decklist route), resvg + the media
    // toolchain (TES Tools job pipelines), and the AWS SDK (R2 store).
    serverComponentsExternalPackages: [
      "@remotion/bundler",
      "@remotion/renderer",
      "@remotion/install-whisper-cpp",
      "@resvg/resvg-js",
      "ffmpeg-static",
      "ffprobe-static",
      "7zip-min",
      "@aws-sdk/client-s3",
      "@aws-sdk/s3-request-presigner",
    ],
  },
};

export default nextConfig;
