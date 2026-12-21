import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  const offline = mode === 'standalone'
  return {
    plugins: [vue(), tailwind(), offline && viteSingleFile()],
    build: { outDir: offline ? 'offline' : 'dist', license: !offline },
    define: { __OFFLINE__: JSON.stringify(offline) },
  }
})
