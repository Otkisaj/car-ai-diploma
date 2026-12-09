import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // self-contained server.js для Docker-образа
  output: 'standalone',
  // не засорять консоль логами входящих запросов (GET /path 200 in Xms); ошибки логируются отдельно
  logging: {
    incomingRequests: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  turbopack: {
    root: path.resolve(dirname, '..', '..'),
  },
  outputFileTracingRoot: path.resolve(dirname, '..', '..'),
}

export default nextConfig
