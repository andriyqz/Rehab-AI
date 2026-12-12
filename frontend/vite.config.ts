import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/**
 * Gives every build its own version, in the code and in /version.json. An open page compares
 * the two to learn that a newer version was deployed (src/lib/appVersion.ts).
 */
function appVersion(): Plugin {
  const version = Date.now().toString(36)
  return {
    name: 'app-version',
    apply: 'build',
    config: () => ({ define: { __APP_VERSION__: JSON.stringify(version) } }),
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version }),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appVersion()],
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
})
