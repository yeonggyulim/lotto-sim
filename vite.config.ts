import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 배포 경로: https://yeonggyulim.github.io/lotto-sim/
export default defineConfig({
  base: '/lotto-sim/',
  plugins: [react()],
})
