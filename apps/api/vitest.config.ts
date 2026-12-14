import { defineConfig } from 'vitest/config'

try {
  process.loadEnvFile('../../.env')
} catch {
  // CI ส่งค่าผ่าน environment อยู่แล้ว
}

export default defineConfig({ test: {} })
