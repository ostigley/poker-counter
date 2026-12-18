import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/poker-counter/',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        stacks: 'stacks/index.html',
      },
    },
  },
})
