import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return
          }

          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/react-router-dom/')
          ) {
            return 'react-core'
          }

          if (id.includes('/node_modules/echarts/') || id.includes('/node_modules/echarts-for-react/')) {
            return 'charts'
          }

          if (id.includes('/node_modules/xlsx/')) {
            return 'excel'
          }

          if (id.includes('/node_modules/framer-motion/')) {
            return 'motion'
          }

          if (id.includes('/node_modules/@supabase/')) {
            return 'supabase'
          }

          return 'vendor'
        },
      },
    },
  },
})
