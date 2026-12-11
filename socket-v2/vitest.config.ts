import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'

// Fixed before the test workers start, which inherit them: dates group by the display timezone and money formats by
// the locale, so the results don't depend on the machine running them.
process.env.TZ = 'UTC'
process.env.LANG = 'en-GB.UTF-8'

export default defineConfig({
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
