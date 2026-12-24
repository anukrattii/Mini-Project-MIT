// Copies MediaPipe's WebAssembly runtime out of node_modules into /public, so the
// site serves everything itself and never depends on a third-party CDN.
// (Vite bundles the ONNX runtime on its own.)
import { cpSync, mkdirSync } from 'node:fs'

mkdirSync('public/wasm', { recursive: true })
for (const file of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  cpSync(`node_modules/@mediapipe/tasks-vision/wasm/${file}`, `public/wasm/${file}`)
}
