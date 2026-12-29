export const MAX_NAME = 20
export const MAX_SCORE = 99_999
export const TOP = 10

// Use the same rules in the form and the API. Reject control characters
// before trimming, so a line break is never silently accepted by the server.
export function playerName(value) {
  if (typeof value !== 'string' || /[\p{C}\p{Zl}\p{Zp}]/u.test(value)) return null
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ')
  if (name.length > MAX_NAME || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’-]*$/u.test(name)) return null
  return name
}

export function validScore(value) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_SCORE
}
