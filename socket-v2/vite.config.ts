import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import tailwindcss from '@tailwindcss/vite'
import cssInjectedByJs from 'vite-plugin-css-injected-by-js'
import { resolve } from 'node:path'

// The widget is shipped as a single self-contained `socket.js` IIFE bundle that
// customers drop onto their own pages. CSS is injected into the JS so there is
// only ever one file to include. `npm run dev` serves the demo page in index.html.
export default defineConfig(({ command }) => ({
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
  plugins: [
    // @preact/preset-vite aliases react/react-dom -> preact/compat (incl. the jsx
    // dev/prod runtimes), cutting ~40 kB gzip from the embed bundle.
    preact(),
    tailwindcss(),
    // Inline the compiled CSS into the JS bundle so embeds need one <script> only.
    cssInjectedByJs(),
  ],
  // The demo runs on 127.0.0.1: TutorCruncher treats localhost:5173 as its widget
  // editor's read-only preview page, which can't send enquiries or sign in.
  server: { host: '127.0.0.1' },
  // Library build only applies to `vite build`; `vite dev` uses index.html.
  build:
    command === 'build'
      ? {
          lib: {
            entry: resolve(__dirname, 'src/embed.tsx'),
            name: 'TutorCruncherSocket',
            formats: ['iife'],
            fileName: () => 'socket.js',
          },
          rollupOptions: {
            output: {
              // No external deps: everything is bundled for a drop-in widget.
              extend: true,
            },
          },
          target: 'es2019',
        }
      : undefined,
}))
