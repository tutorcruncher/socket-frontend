import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import tailwindcss from '@tailwindcss/vite'
import cssInjectedByJs from 'vite-plugin-css-injected-by-js'
import { resolve } from 'node:path'

// The widget editor's preview page, built beside socket.js: TutorCruncher frames
// `<published files>/preview.html`. Asset paths are relative so the page works
// wherever the files are published. `npm run dev` serves it at /preview.html.
export default defineConfig({
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  plugins: [preact(), tailwindcss(), cssInjectedByJs()],
  base: './',
  build: {
    outDir: 'dist',
    // socket.js is built first into the same folder.
    emptyOutDir: false,
    rollupOptions: { input: resolve(__dirname, 'preview.html') },
    target: 'es2019',
  },
})
