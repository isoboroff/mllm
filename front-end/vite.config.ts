import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('mui')) {
            return 'mui'
          } else if (id.includes('sentencex')) {
            return "sentencex"
          } else if (id.includes('node_modules')) {
            return "node_modules"
          } else {
            return "main"
          }
        },
      },
    },
    sourcemap: true,
  },
})
