// Face engine. Everything here runs on the student's own device.
//   MediaPipe Face Landmarker -> 478-point mesh and blink score
//   SFace (OpenCV Zoo, ONNX)  -> 128 numbers that describe a face
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import * as ort from 'onnxruntime-web/wasm'
import { MATCH_PERCENT } from './score.js'

/** At or above this, it is the same person. OpenCV publishes 0.363 for SFace; this is that, in whole percent. */
export const MATCH_THRESHOLD = MATCH_PERCENT / 100

const MODELS = {
  mesh: { url: '/models/face_landmarker.task', bytes: 3758596 },
  face: { url: '/models/sface_int8.onnx', bytes: 9896933 },
}

async function download({ url }, onBytes) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`)
  const reader = res.body.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    onBytes(value.length)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const c of chunks) {
    out.set(c, at)
    at += c.length
  }
  return out
}

let loading = null
let engine = null
const watchers = new Set()

/** Loads both models once, however many times it is called. */
export function loadEngine(onProgress) {
  if (onProgress) watchers.add(onProgress)
  loading ??= start().catch((err) => {
    loading = null
    throw err
  })
  return loading.finally(() => watchers.delete(onProgress))
}

async function start() {
  const total = MODELS.mesh.bytes + MODELS.face.bytes
  let got = 0
  const tick = (n) => {
    got += n
    watchers.forEach((fn) => fn(Math.min(1, got / total)))
  }
  const [meshBytes, faceBytes] = await Promise.all([download(MODELS.mesh, tick), download(MODELS.face, tick)])

  ort.env.wasm.numThreads = 1 // no special server headers needed
  ort.env.logLevel = 'error'
  const [landmarker, session] = await Promise.all([
    FaceLandmarker.createFromOptions(
      { wasmLoaderPath: '/wasm/vision_wasm_internal.js', wasmBinaryPath: '/wasm/vision_wasm_internal.wasm' },
      {
        baseOptions: { modelAssetBuffer: meshBytes },
        runningMode: 'IMAGE',
        numFaces: 2,
        outputFaceBlendshapes: true,
      },
    ),
    ort.InferenceSession.create(faceBytes, { executionProviders: ['wasm'], logSeverityLevel: 3 }),
  ])
  engine = { landmarker, session, mode: 'IMAGE', references: new Map() }
  return engine
}

async function setMode(mode) {
  if (engine.mode === mode) return
  await engine.landmarker.setOptions({ runningMode: mode })
  engine.mode = mode
}

/* ---------- alignment: rotate and scale the face onto SFace's 112x112 template ---------- */

const TEMPLATE = [
  [38.2946, 51.6963], // eye on the left of the image
  [73.5318, 51.5014], // eye on the right
  [56.0252, 71.7366], // nose tip
  [41.5493, 92.3655], // mouth corner, left
  [70.7299, 92.2041], // mouth corner, right
]

const fivePoints = (lm, w, h) => {
  const at = (i) => [lm[i].x * w, lm[i].y * h]
  return [at(468), at(473), at(1), at(61), at(291)]
}

/** Least-squares similarity transform taking `src` points onto `dst`. */
function similarity(src, dst) {
  const mean = (p, k) => p.reduce((s, q) => s + q[k], 0) / p.length
  const [sx, sy, dx, dy] = [mean(src, 0), mean(src, 1), mean(dst, 0), mean(dst, 1)]
  let a = 0
  let b = 0
  let v = 0
  src.forEach(([x, y], i) => {
    const [px, py, qx, qy] = [x - sx, y - sy, dst[i][0] - dx, dst[i][1] - dy]
    a += px * qx + py * qy
    b += px * qy - py * qx
    v += px * px + py * py
  })
  a /= v
  b /= v
  return [a, b, -b, a, dx - a * sx + b * sy, dy - b * sx - a * sy]
}

/** 128-number description of the face in `image`, scaled to length 1. */
async function describe(image, w, h, landmarks) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 112
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingQuality = 'high'
  ctx.setTransform(...similarity(fivePoints(landmarks, w, h), TEMPLATE))
  ctx.drawImage(image, 0, 0, w, h)

  const { data } = ctx.getImageData(0, 0, 112, 112)
  const N = 112 * 112
  const input = new Float32Array(N * 3) // RGB planes, 0 to 255
  for (let i = 0; i < N; i++) {
    input[i] = data[i * 4]
    input[i + N] = data[i * 4 + 1]
    input[i + 2 * N] = data[i * 4 + 2]
  }
  const { session } = engine
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, 112, 112]) })
  const v = Float32Array.from(out[session.outputNames[0]].data)
  const len = Math.hypot(...v)
  return v.map((x) => x / len)
}

/** Every face in a still picture, as landmark lists. */
export async function findFaces(image) {
  await loadEngine()
  await setMode('IMAGE')
  return engine.landmarker.detect(image).faceLandmarks
}

/** Reads the college photo. The result is kept, so each photo is only read once. */
export async function loadReference(url) {
  await loadEngine()
  if (engine.references.has(url)) return engine.references.get(url)
  const img = new Image()
  img.src = url
  await img.decode()
  await setMode('IMAGE')
  const { faceLandmarks } = engine.landmarker.detect(img)
  if (!faceLandmarks.length) throw new Error('No face found in the college photo.')
  const v = await describe(img, img.naturalWidth, img.naturalHeight, faceLandmarks[0])
  engine.references.set(url, v)
  return v
}

export const startLive = () => setMode('VIDEO')

/** One camera frame in, every face out. */
export function readFrame(canvas, now) {
  const { faceLandmarks, faceBlendshapes } = engine.landmarker.detectForVideo(canvas, now)
  const shape = (name) => faceBlendshapes[0]?.categories.find((c) => c.categoryName === name)?.score ?? 0
  return {
    faces: faceLandmarks.length,
    landmarks: faceLandmarks[0],
    blinkLeft: shape('eyeBlinkLeft'),
    blinkRight: shape('eyeBlinkRight'),
  }
}

/** The face in a captured frame, ready to compare with a reference. */
export const describeFace = (canvas, landmarks) => describe(canvas, canvas.width, canvas.height, landmarks)

/** Cosine similarity between two faces, about 0 (strangers) to 1. */
export const similarityOf = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
