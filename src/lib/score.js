// Face similarity runs from about 0 (strangers) to 1 (same photo). People read it as a percentage.
// OpenCV suggests 36 for this model. Two different people here reached 35, so this leaves a margin.
export const MATCH_PERCENT = 40
export const percentOf = (score) => Math.max(0, Math.min(100, Math.floor(score * 100)))
