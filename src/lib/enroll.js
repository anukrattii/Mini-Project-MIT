// Turns any uploaded picture into a college photo: finds the one face in it,
// checks the face is usable, and crops around it with room for the shoulders.
import { findFaces, loadReference } from './engine.js'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const problem = (message) => Object.assign(new Error(message), { friendly: true })

function draw(image, x, y, w, h, outW, outH) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(outW)
  canvas.height = Math.round(outH)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height)
  return canvas
}

/** Where each face sits, in pixels. dx and dy say where `image` sits inside the full picture. */
const boxes = async (image, dx = 0, dy = 0) =>
  (await findFaces(image)).map((lm) => {
    const at = (i) => ({ x: lm[i].x * image.width + dx, y: lm[i].y * image.height + dy })
    const [top, chin, left, right, nose] = [10, 152, 234, 454, 1].map(at)
    return {
      tall: Math.hypot(chin.x - top.x, chin.y - top.y),
      cx: (left.x + right.x) / 2,
      cy: (top.y + chin.y) / 2,
      turn: (nose.x - left.x) / (right.x - left.x),
    }
  })

/** In a full-length photo the face is too small to spot at once, so look again in closer sections. */
async function searchCloser(image) {
  const [w, h] = [image.width / 2, image.height / 2]
  for (const fy of [0, 0.5, 1])
    for (const fx of [0.5, 0, 1]) {
      const found = await boxes(draw(image, fx * w, fy * h, w, h, w, h), fx * w, fy * h)
      if (found.length) return found
    }
  return []
}

export async function preparePhoto(file) {
  let source
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw problem('This file can’t be opened. Use a JPG or PNG photo.')
  }
  const k = Math.min(1, 2000 / Math.max(source.width, source.height))
  const image = draw(source, 0, 0, source.width, source.height, source.width * k, source.height * k)

  let faces = await boxes(image)
  if (!faces.length) faces = await searchCloser(image)
  if (!faces.length) throw problem('No face found. Use a clear photo that shows the whole face.')
  if (faces.length > 1) throw problem('More than one face found. Use a photo of this student alone.')
  const [face] = faces
  if (face.tall < 80) throw problem('The face is too small in this photo. Use a closer or larger one.')
  if (face.turn < 0.12 || face.turn > 0.88) throw problem('The face is turned away. Use a photo that looks at the camera.')

  // 4:5 like a passport photo, with the shoulders in view.
  const h = Math.min(face.tall * 3.4, image.height, image.width / 0.8)
  const w = h * 0.8
  const x = clamp(face.cx - w / 2, 0, image.width - w)
  const y = clamp(face.cy - h * 0.42, 0, image.height - h)
  const out = Math.min(600, h)
  const photo = draw(image, x, y, w, h, out * 0.8, out).toDataURL('image/jpeg', 0.88)

  await loadReference(photo) // proves the finished photo can be matched, and warms it up
  return photo
}
