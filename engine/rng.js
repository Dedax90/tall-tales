export function createRng(seed) {
  let state = seed >>> 0

  function next() {
    state = (state + 0x6d2b79f5) >>> 0
    let value = Math.imul(state ^ (state >>> 15), state | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }

  function int(a, b) {
    return a + Math.floor(next() * (b - a + 1))
  }

  function pick(arr) {
    return arr[int(0, arr.length - 1)]
  }

  function shuffle(arr) {
    const shuffled = [...arr]
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = int(0, i)
      const item = shuffled[i]
      shuffled[i] = shuffled[j]
      shuffled[j] = item
    }
    return shuffled
  }

  return { next, int, pick, shuffle }
}
