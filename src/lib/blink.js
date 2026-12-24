// Turns MediaPipe's per-frame eye-closure score (0 open, 1 shut) into one event:
// "both eyes shut, then opened again". A printed photo never produces it.
export function createBlinkDetector() {
  let open = null // this person's normal open-eye score
  let shutAt = 0

  return {
    /** @returns {boolean} true on the frame where the eyes have reopened */
    push(left, right, now) {
      const score = (left + right) / 2
      if (open === null) {
        if (score < 0.4) open = score
        return false
      }
      if (!shutAt) {
        if (score > Math.max(0.32, open + 0.22)) shutAt = now
        else open += (score - open) * 0.1
        return false
      }
      if (score > open + 0.12) return false
      const held = now - shutAt
      shutAt = 0
      return held >= 30 && held <= 1200
    },
    reset() {
      open = null
      shutAt = 0
    },
  }
}
