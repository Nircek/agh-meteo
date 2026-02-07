import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: {
    proxy: {
      '/charts': {
        target: 'http://meteo.ftj.agh.edu.pl',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
