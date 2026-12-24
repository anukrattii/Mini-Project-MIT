// One camera session: find the face, lock onto its features, take a photo on a blink,
// then compare that photo once the teacher chooses to use it.
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { createBlinkDetector } from './blink.js'
import { describeFace, loadEngine, loadReference, MATCH_THRESHOLD, readFrame, similarityOf, startLive } from './engine.js'

const HOLD_MS = 1900 // how long the face must sit in the frame while features lock in
const GRACE_MS = 600
const SAME_PERSON = 0.6 // two college photos this close show one person enrolled twice
const TICKS = 90
const INK = '11,74,148'
const GREEN = '24,138,82' // on the white page
const GLOW = '74,222,140' // over the camera picture
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))

const L = FaceLandmarker
const PARTS = [
  { at: 0.12, lines: L.FACE_LANDMARKS_FACE_OVAL, name: 'Face', point: 323 },
  { at: 0.32, lines: [...L.FACE_LANDMARKS_LEFT_EYE, ...L.FACE_LANDMARKS_RIGHT_EYE, ...L.FACE_LANDMARKS_LEFT_IRIS, ...L.FACE_LANDMARKS_RIGHT_IRIS], name: 'Eyes', point: 33 },
  { at: 0.52, lines: [...L.FACE_LANDMARKS_LEFT_EYEBROW, ...L.FACE_LANDMARKS_RIGHT_EYEBROW], name: 'Brows', point: 300 },
  { at: 0.7, lines: path([168, 6, 197, 195, 5, 4, 1], [98, 97, 2, 326, 327]), name: 'Nose', point: 98 },
  { at: 0.86, lines: L.FACE_LANDMARKS_LIPS, name: 'Mouth', point: 291 },
]

function path(...runs) {
  return runs.flatMap((r) => r.slice(1).map((end, i) => ({ start: r[i], end })))
}

const SAY = {
  none: ['Look into the camera', 'Put your face inside the oval.'],
  many: ['One person at a time', 'Ask anyone beside you to step out of the picture.'],
  far: ['Come closer', 'Your face should fill most of the oval.'],
  near: ['Move back a little', 'Your whole face should fit in the oval.'],
  centre: ['Move to the middle', 'Centre your face in the oval.'],
  turn: ['Face the camera straight on', 'Look directly at the lens, head upright.'],
  dark: ['Find more light', 'Turn toward a window or a lamp.'],
  hold: ['Hold still', 'Reading your face.'],
  blink: ['Blink to capture', 'The face is in the frame. One normal blink takes the photo.'],
  slow: ['Blink to capture', 'Close both eyes fully, then open them and look at the camera.'],
  captured: ['Use this photo?', 'Check that the face is clear. Only photos you use count as a try.'],
}

export function createCamera({ video, overlay, oval, photo, others, facing, onView, onCapture, onError }) {
  const mirror = facing === 'user' ? -1 : 1 // a selfie view reads like a mirror, the rear camera does not
  let dead = false
  let raf = 0
  let stream
  let reference
  let phase = 'loading'
  let said = ''
  let lastFrame = -1
  let lastTime = 0
  let lastStamp = 0
  let held = 0
  let blinkFrom = 0
  let blinkedAt = 0
  let goodAt = 0 // last moment the face sat well; a blink may jolt the mesh for a frame or two
  let face = null
  let shown = 0 // eased ring progress
  const blink = createBlinkDetector()
  const grab = document.createElement('canvas')
  const gctx = grab.getContext('2d', { willReadFrequently: true })
  const ctx = overlay.getContext('2d')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  const say = (key) => {
    if (said === key) return
    said = key
    onView({ phase, title: SAY[key][0], hint: SAY[key][1] })
  }

  /* ---------- geometry: camera pixels to the mirrored oval on screen ---------- */

  function view() {
    const box = overlay.getBoundingClientRect()
    const o = oval.getBoundingClientRect()
    const [w, h] = [o.width, o.height]
    // Laptop cameras are wide, so zoom in a little: nobody has to press up to the screen.
    const zoom = video.videoWidth > video.videoHeight ? 1.3 : 1.05
    const s = Math.max(w / video.videoWidth, h / video.videoHeight) * zoom
    const cx = o.left - box.left + w / 2
    const cy = o.top - box.top + h / 2
    video.style.transform = `scale(${mirror * zoom},${zoom})`
    return { w, h, cx, cy, box, x: (p) => cx + mirror * (p.x - 0.5) * video.videoWidth * s, y: (p) => cy + (p.y - 0.5) * video.videoHeight * s }
  }

  /** What is wrong with how the face sits right now, or null when it is good. */
  function fault(read, v) {
    if (!read.faces) return 'none'
    if (read.faces > 1) return 'many'
    const lm = read.landmarks
    const [top, chin, l, r, nose, e1, e2] = [10, 152, 234, 454, 1, 33, 263].map((i) => ({ x: v.x(lm[i]), y: v.y(lm[i]) }))
    const tall = Math.hypot(chin.x - top.x, chin.y - top.y) / v.h
    if (tall < 0.46) return 'far'
    if (tall > 0.95) return 'near'
    if (Math.abs((l.x + r.x) / 2 - v.cx) > v.w * 0.16 || Math.abs((top.y + chin.y) / 2 - v.cy) > v.h * 0.15) return 'centre'
    const yaw = (nose.x - l.x) / (r.x - l.x)
    if (yaw < 0.3 || yaw > 0.7 || Math.abs((e2.y - e1.y) / (e2.x - e1.x)) > 0.28) return 'turn'
    return brightness(lm) < 45 ? 'dark' : null
  }

  function brightness(lm) {
    const [x0, x1] = [lm[234].x, lm[454].x].sort((a, b) => a - b).map((x) => clamp(x) * grab.width)
    const [y0, y1] = [lm[10].y, lm[152].y].map((y) => clamp(y) * grab.height)
    const { data } = gctx.getImageData(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0))
    let sum = 0
    let n = 0
    for (let i = 0; i < data.length; i += 4 * 97, n++) sum += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11
    return sum / n
  }

  /* ---------- drawing ---------- */

  function paint(now, dt, v) {
    const dpr = Math.min(2, devicePixelRatio || 1)
    const [W, H] = [Math.round(v.box.width * dpr), Math.round(v.box.height * dpr)]
    if (overlay.width !== W || overlay.height !== H) [overlay.width, overlay.height] = [W, H]
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, v.box.width, v.box.height)
    ctx.lineCap = 'round'

    const goal = phase === 'align' ? clamp(held / HOLD_MS) : phase === 'loading' ? 0 : 1
    shown += (goal - shown) * (1 - Math.exp(-dt * 12))

    const good = phase !== 'loading' && (phase !== 'align' || held > 0)
    const tone = good ? GREEN : INK
    const beat = phase === 'blink' && !still ? (Math.sin(now / 300) + 1) * 1.5 : 0
    for (let i = 0; i < TICKS; i++) {
      const t = i / TICKS
      const a = t * Math.PI * 2 - Math.PI / 2
      const on = t < shown - 0.002
      const gap = 9
      const len = 6 + (on ? 5 : 0) + beat
      ctx.strokeStyle = `rgba(${on ? tone : INK},${on ? 1 : 0.18})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(v.cx + Math.cos(a) * (v.w / 2 + gap), v.cy + Math.sin(a) * (v.h / 2 + gap))
      ctx.lineTo(v.cx + Math.cos(a) * (v.w / 2 + gap + len), v.cy + Math.sin(a) * (v.h / 2 + gap + len))
      ctx.stroke()
    }

    if (phase === 'captured' || phase === 'loading') return
    if (!face) return guide(v)
    const line = phase === 'blink' ? GLOW : '255,255,255'
    const trace = (lines, alpha, width) => {
      ctx.strokeStyle = `rgba(${line},${alpha})`
      ctx.lineWidth = width
      ctx.beginPath()
      for (const { start, end } of lines) {
        ctx.moveTo(v.x(face[start]), v.y(face[start]))
        ctx.lineTo(v.x(face[end]), v.y(face[end]))
      }
      ctx.stroke()
    }

    ctx.save()
    ctx.beginPath()
    ctx.ellipse(v.cx, v.cy, v.w / 2, v.h / 2, 0, 0, 7)
    ctx.clip()
    trace(L.FACE_LANDMARKS_TESSELATION, 0.28, 0.7)
    for (const p of PARTS) trace(p.lines, clamp((shown - p.at) / 0.08) * 0.95, 2)
    ctx.restore()

    // Name each feature beside the oval as it locks in.
    const tight = v.box.width < 500
    ctx.font = `500 ${tight ? 14 : 16}px "Anek Latin Variable", sans-serif`
    ctx.textBaseline = 'middle'
    for (const p of PARTS) {
      const f = clamp((shown - p.at) / 0.08)
      if (!f) continue
      const [px, py] = [v.x(face[p.point]), v.y(face[p.point])]
      const dir = px < v.cx ? -1 : 1
      const ex = v.cx + dir * (v.w / 2 + (tight ? 18 : 34))
      ctx.strokeStyle = ctx.fillStyle = `rgba(${tone},${f})`
      ctx.lineWidth = 1
      if (tight) {
        ctx.textAlign = dir < 0 ? 'right' : 'left'
        ctx.fillStyle = `rgba(${tone},${f})`
        ctx.fillText(p.name, ex + dir * 6, py + 1)
        continue
      }
      const rim = (v.w / 2) * Math.sqrt(Math.max(0, 1 - ((py - v.cy) / (v.h / 2)) ** 2)) + 24
      ctx.beginPath()
      ctx.moveTo(v.cx + dir * rim, py)
      ctx.lineTo(v.cx + dir * rim + (ex - v.cx - dir * rim) * f, py)
      ctx.stroke()
      ctx.textAlign = dir < 0 ? 'right' : 'left'
      ctx.fillText(p.name, ex + dir * 6, py + 1)
    }
  }

  /** With nobody in view, a faint face shows where to stand: outline, brows, eyes, nose, mouth. */
  function guide({ cx, cy, w, h }) {
    const X = (n) => cx + n * w
    const Y = (n) => cy + n * h
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(cx, cy, w * 0.34, h * 0.36, 0, 0, 7)
    for (const side of [-1, 1]) {
      const e = side * 0.145
      ctx.moveTo(X(e - 0.075), Y(-0.06))
      ctx.quadraticCurveTo(X(e), Y(-0.1), X(e + 0.075), Y(-0.06))
      ctx.quadraticCurveTo(X(e), Y(-0.025), X(e - 0.075), Y(-0.06))
      ctx.moveTo(X(e - 0.085), Y(-0.125))
      ctx.quadraticCurveTo(X(e), Y(-0.165), X(e + 0.085), Y(-0.125))
    }
    ctx.moveTo(X(0), Y(-0.05))
    ctx.lineTo(X(0), Y(0.07))
    ctx.moveTo(X(-0.05), Y(0.085))
    ctx.quadraticCurveTo(X(0), Y(0.12), X(0.05), Y(0.085))
    ctx.moveTo(X(-0.1), Y(0.185))
    ctx.quadraticCurveTo(X(0), Y(0.235), X(0.1), Y(0.185))
    ctx.stroke()
  }

  /* ---------- the loop ---------- */

  function tick(now) {
    if (dead) return
    raf = requestAnimationFrame(tick)
    if (!video.videoWidth) return
    const dt = Math.min(0.1, (now - lastTime) / 1000)
    lastTime = now
    const v = view()

    if ((phase === 'align' || phase === 'blink') && video.currentTime !== lastFrame) {
      lastFrame = video.currentTime
      gctx.drawImage(video, 0, 0, grab.width, grab.height)
      lastStamp = Math.max(lastStamp + 1, now) // MediaPipe needs strictly rising times
      const read = readFrame(grab, lastStamp)
      face = read.landmarks ?? null
      const bad = fault(read, v)

      if (phase === 'align') {
        held = bad ? Math.max(0, held - dt * 2200) : held + dt * 1000
        say(bad ?? 'hold')
        if (held >= HOLD_MS && shown > 0.97) {
          phase = 'blink'
          blink.reset()
          blinkFrom = goodAt = now
          blinkedAt = 0
          say('blink')
        }
      } else {
        if (!bad) goodAt = now
        if (read.faces && blink.push(read.blinkLeft, read.blinkRight, now)) blinkedAt = now
        if (blinkedAt && now - blinkedAt > GRACE_MS) blinkedAt = 0
        if (now - goodAt > GRACE_MS) {
          phase = 'align'
          held = HOLD_MS * 0.3
          say(bad)
        } else {
          say(now - blinkFrom > 7000 ? 'slow' : 'blink')
          if (blinkedAt && !bad) capture()
        }
      }
    }
    paint(now, dt, v)
  }

  function capture() {
    phase = 'captured'
    video.pause() // the preview freezes on the photo that was taken
    say('captured')
    oval.classList.remove('snap')
    void oval.offsetWidth
    oval.classList.add('snap')
    onCapture(portrait(face))
  }

  /** Compares the captured photo with the college photo. It must also be closer to this student
      than to anyone else in the college, so nobody can be marked in someone else's place. */
  async function check() {
    const pause = new Promise((r) => setTimeout(r, still ? 300 : 1500))
    const live = await describeFace(grab, face)
    const score = similarityOf(live, reference)
    let closer
    if (score >= MATCH_THRESHOLD) {
      let best = score
      for (const other of others) {
        const photo = await loadReference(other.photo).catch(() => null)
        if (!photo || similarityOf(reference, photo) >= SAME_PERSON) continue
        const theirs = similarityOf(live, photo)
        if (theirs > best) [best, closer] = [theirs, other.name]
      }
      await startLive() // reading college photos leaves the face finder in still-picture mode
    }
    await pause
    return { score, closer, matched: score >= MATCH_THRESHOLD && !closer }
  }

  /** A 4:5 passport-style crop around the face, small enough to store. */
  function portrait(lm) {
    const [cx, top, chin] = [((lm[234].x + lm[454].x) / 2) * grab.width, lm[10].y * grab.height, lm[152].y * grab.height]
    const h = Math.min(grab.height, (chin - top) * 2)
    const w = Math.min(grab.width, h * 0.8)
    const out = document.createElement('canvas')
    out.width = 320
    out.height = 400
    const x = clamp(cx - w / 2, 0, grab.width - w)
    const y = clamp((top + chin) / 2 - h * 0.48, 0, grab.height - h)
    out.getContext('2d').drawImage(grab, x, y, w, h, 0, 0, 320, 400)
    return out.toDataURL('image/jpeg', 0.8)
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('insecure')
    const opening = navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then((s) => {
        if (dead) return s.getTracks().forEach((t) => t.stop())
        stream = s
        video.srcObject = s
        return video.play()
      })
    const loading = loadEngine((progress) => dead || onView({ progress })).then(() => loadReference(photo))
    ;[, reference] = await Promise.all([opening, loading])
    if (dead) return
    await startLive()
    if (dead) return
    // 720 px on the long side is plenty for a 112 px face crop.
    const k = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight))
    grab.width = Math.round(video.videoWidth * k)
    grab.height = Math.round(video.videoHeight * k)
    phase = 'align'
    say('none')
    raf = requestAnimationFrame(tick)
  }

  start().catch((err) => {
    if (!dead && err.name !== 'AbortError') onError(err)
  })

  return {
    check,
    restart() {
      cancelAnimationFrame(raf)
      phase = 'align'
      held = 0
      shown = 0
      face = null
      lastFrame = -1
      blink.reset()
      said = ''
      say('none')
      video.play().then(() => {
        if (!dead) raf = requestAnimationFrame(tick)
      }, onError)
    },
    stop() {
      dead = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    },
  }
}
