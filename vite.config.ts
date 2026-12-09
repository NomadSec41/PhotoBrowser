import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs so the build works from any subpath
  // (e.g. https://<user>.github.io/PhotoBrowser/) or a custom domain.
  base: './',
  server: {
    host: '0.0.0.0',
  },
})
