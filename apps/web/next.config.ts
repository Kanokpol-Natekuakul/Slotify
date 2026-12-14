import type { NextConfig } from 'next'

// rewrites ถูกอ่านตอน build ดังนั้น API_URL ต้องมีค่าตั้งแต่ตอนนั้น
const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001'

const config: NextConfig = {
  transpilePackages: ['@slotify/shared'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }]
  },
}

export default config
