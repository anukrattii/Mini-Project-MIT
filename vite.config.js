import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Let onnxruntime load its .wasm from /public/wasm instead of bundling a second copy.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
