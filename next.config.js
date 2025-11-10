/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server Actions configuration for Next.js 15
  // In Next.js 15, serverActions should be an object, not a boolean
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  
  // Configure webpack to handle Supabase Edge Runtime warnings
  webpack: (config, { isServer }) => {
    // Suppress Node.js API warnings for client-side builds
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        crypto: false,
      }
    }
    
    return config
  },
  
  // Suppress specific webpack warnings about Supabase and Edge Runtime
  // These are just warnings and don't affect functionality since API routes use Node.js runtime
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
}

module.exports = nextConfig
