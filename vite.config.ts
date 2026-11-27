import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// No GitHub Pages o app mora em /quadro-kanban/. Localmente fica na raiz.
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/quadro-kanban/' : '/',
  plugins: [vue()],
  server: { port: 5192, strictPort: true },
  build: { target: 'es2022' },
})
