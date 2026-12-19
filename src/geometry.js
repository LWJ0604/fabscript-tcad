import { val } from './deck.js'
// A bounded raster in X/Z, independent of the VP solver mesh. Positive Z points into the wafer.
export const names = [
  '',
  'Si',
  'SiO₂',
  'Si₃N₄',
  'Poly-Si',
  'Al',
  'PR',
  'W',
  'Cu',
  '기타',
  'P형 주입',
  'N형 주입',
]
export const palette = [
  '',
  '#8096bc',
  '#31b6fa',
  '#f6aa45',
  '#2fbb98',
  '#c3ccd9',
  '#ad7bf2',
  '#59647f',
  '#db854d',
  '#9aabc3',
  '#ed79ae',
  '#49ceb9',
]
const ids = {
  silicon: 1,
  si: 1,
  oxide: 2,
  sio2: 2,
  nitride: 3,
  si3n4: 3,
  polysilicon: 4,
  poly: 4,
  aluminum: 5,
  resist: 6,
  photoresist: 6,
  tungsten: 7,
  copper: 8,
}
export const solidSi = (m) => m === 1 || m === 10 || m === 11
function init(get) {
  const left = +get('from', '0'),
    width = +get('to') - left,
    depth = +get('depth'),
    gas = +get('gasheight', '1')
  if (
    ![left, width, depth, gas].every(Number.isFinite) ||
    width <= 0 ||
    depth <= 0 ||
    gas <= 0 ||
    get('flow.dim').includes('3')
  )
    return null
  const pitch = Math.max(width / 400, (gas + depth) / 500, 1e-10)
  const w = Math.round(width / pitch),
    zero = Math.round(gas / pitch),
    h = zero + Math.round(depth / pitch)
  if (w < 2 || zero < 1 || h - zero < 1 || w > 401 || h > 502) return null
  const pixels = new Uint8Array(w * h)
  pixels.fill(ids[get('material', 'silicon').toLowerCase()] || 9, zero * w)
  return { w, h, left, width, depth, gas, pitch, zero, pixels }
}
function surface(b, x) {
  let y = 0
  while (y < b.h && !b.pixels[y * b.w + x]) y++
  return y
}
// Outside air is connected to the top. Enclosed voids do not nucleate films.
function airMask({ pixels: p, w, h }) {
  const a = new Uint8Array(p.length),
    q = new Int32Array(p.length)
  let head = 0,
    end = 0
  function push(k) {
    if (!p[k] && !a[k]) {
      a[k] = 1
      q[end++] = k
    }
  }
  for (let x = 0; x < w; x++) push(x)
  while (head < end) {
    const i = q[head++]
    if (i >= w) push(i - w)
    if (i + w < p.length) push(i + w)
    if (i % w) push(i - 1)
    if (i % w < w - 1) push(i + 1)
  }
  return a
}
// Chamfer distance through the removable material (or accessible gas for deposition).
function isotropic(b, mat, r, deposit, match, inside) {
  const { w, h, pixels: p } = b,
    a = airMask(b),
    d = new Float32Array(p.length)
  d.fill(1e6)
  const seed = (i) => (deposit ? p[i] !== 0 : a[i] && inside(i % w))
  for (let i = 0; i < p.length; i++) {
    if (deposit ? !a[i] : !match(p[i])) continue
    const x = i % w
    if (
      (i >= w && seed(i - w)) ||
      (i < p.length - w && seed(i + w)) ||
      (x && seed(i - 1)) ||
      (x < w - 1 && seed(i + 1))
    )
      d[i] = 1
  }
  for (const sign of [1, -1, 1, -1]) {
    for (let i = sign > 0 ? 0 : p.length - 1; i >= 0 && i < p.length; i += sign) {
      if (deposit ? !a[i] : !match(p[i])) continue
      const x = i % w,
        j = i - sign * w
      if (sign > 0 ? x : x < w - 1) d[i] = Math.min(d[i], d[i - sign] + 1)
      if (j >= 0 && j < p.length) {
        d[i] = Math.min(d[i], d[j] + 1)
        if (x) d[i] = Math.min(d[i], d[j - 1] + Math.SQRT2)
        if (x < w - 1) d[i] = Math.min(d[i], d[j + 1] + Math.SQRT2)
      }
    }
  }
  let n = 0
  for (let i = 0; i < d.length; i++)
    if (d[i] <= r && d[i] < 1e6) {
      p[i] = deposit ? mat : 0
      n++
    }
  return n
}
function process(b, s, get, masks, warn) {
  const { w, h, pixels: p, pitch, zero, left } = b,
    cmd = s.cmd,
    mode = get('mode').toLowerCase()
  const material = get(
    'material',
    cmd === 'epitaxy' ? 'silicon' : cmd === 'mask' ? 'resist' : ''
  ).toLowerCase()
  const mat = ids[material] || 9,
    match = (m) => (mat === 1 ? solidSi(m) : m === mat)
  const range = get('between.x').split(',').map(Number)
  let lo = get('between.x') ? range[0] : Number(get('right.to', '-Infinity'))
  let hi = get('between.x') ? range[1] : Number(get('left.to', 'Infinity'))
  if (get('mask')) {
    const rect = masks.get(get('mask'))
    if (!rect) return warn('마스크 정의가 없어 이 단계를 생략했습니다.')
    ;[lo, hi] = rect
  }
  const inside = (x) => left + (x + 0.5) * pitch >= lo && left + (x + 0.5) * pitch <= hi
  if (['line', 'save', 'export', 'method', 'note', 'material'].includes(cmd)) return
  if (s.icon === 'plane') {
    const level = Number(get('above', '0'))
    if (Number.isFinite(level))
      p.fill(0, 0, Math.max(0, Math.min(h, zero + Math.round(level / pitch))) * w)
    else warn('평탄화 높이를 읽을 수 없습니다.')
    return
  }
  if (cmd === 'strip') {
    if (mat === 9) return warn('제거 재료를 해석할 수 없습니다.')
    for (let i = 0; i < p.length; i++) if (match(p[i])) p[i] = 0
    return
  }
  const seconds = s.flags.includes('seconds') || s.flags.includes('sec')
  const time = +get('time') / (seconds ? 60 : 1),
    temp = +get('temperature')
  if (cmd === 'implant' || cmd === 'diffuse') {
    const oxidize = ['heat', 'steam'].includes(s.icon)
    // Qualitative heat/implant visualization, not calibrated concentration or oxide kinetics.
    const thermal = Math.sqrt(Math.max(0, time) / 30) * Math.exp(Math.min(4, (temp - 1000) / 300))
    const oxide = Math.min(
      h,
      Math.max(1, Math.round((thermal * (s.icon === 'steam' ? 0.18 : 0.045)) / pitch))
    )
    const spread = Math.min(h, Math.round((thermal * 0.045) / pitch))
    let changed = false
    for (let x = 0; x < w; x++) {
      if (!inside(x)) continue
      const top = surface(b, x)
      let y = top
      while (y < h && p[y * w + x] === 2) y++
      if (y >= h || !solidSi(p[y * w + x])) continue
      if (cmd === 'implant') {
        const depth = Math.min(
          h,
          Math.max(
            1,
            Math.round((+get('energy') * 0.002 * Math.cos((+get('tilt') * Math.PI) / 180)) / pitch)
          )
        )
        if (y - top >= depth) continue
        const ion = /bor/i.test(get('dopants')) ? 10 : 11
        for (let k = y; k < Math.min(h, top + depth); k++)
          if (solidSi(p[k * w + x])) {
            p[k * w + x] = ion
            changed = true
          }
      } else if (oxidize) {
        const consumed = Math.round(oxide * 0.44)
        for (let k = Math.max(0, top - oxide + consumed); k < Math.min(h, y + consumed); k++)
          p[k * w + x] = 2
      } else {
        const ion = p[y * w + x]
        if (ion === 10 || ion === 11) {
          while (y < h && p[y * w + x] === ion) y++
          for (let k = y; k < Math.min(h, y + spread); k++) if (p[k * w + x] === 1) p[k * w + x] = ion
        }
      }
    }
    if (cmd === 'implant' && !changed) warn('주입층이 보이지 않습니다. 표면 재료와 에너지를 확인하세요.')
    return
  }
  if (!['deposit', 'mask', 'epitaxy', 'etch'].includes(cmd))
    return warn('이 명령은 단면 계산을 지원하지 않습니다.')
  if (mat === 9 && cmd === 'etch') return warn('식각 재료를 해석할 수 없습니다.')
  const thick = +get('thickness')
  if (!(thick > 0) || !Number.isFinite(thick)) return warn('두께 또는 깊이를 확인하세요.')
  const r = Math.min(w + h, Math.max(1, Math.round(thick / pitch)))
  const deposit = cmd !== 'etch'
  let changed = 0
  if (
    (cmd === 'deposit' && mode === 'conformal' && !get('mask')) ||
    (!deposit && ['wet', 'isotropic'].includes(mode))
  ) {
    changed = isotropic(b, mat, r, deposit, match, inside)
  } else {
    const tops = Array.from({ length: w }, (_, x) => surface(b, x))
    if (deposit) {
      for (let x = 0; x < w; x++)
        if (inside(x) && tops[x] < h) {
          for (let y = Math.max(0, tops[x] - r); y < tops[x]; y++) p[y * w + x] = mat
        }
    } else {
      const angle = (Math.min(90, Math.max(0, Number(get('angle', '90')))) * Math.PI) / 180
      const opening = tops.map((top, x) => inside(x) && top < h && match(p[top * w + x]))
      let last = -w - h
      const edge = opening.map((yes, x) => (yes ? x - last : ((last = x), 0)))
      last = 2 * w + h
      for (let x = w - 1; x >= 0; x--) {
        if (!opening[x]) {
          last = x
          continue
        }
        const reach = Math.min(r, Math.max(1, Math.round(Math.min(edge[x], last - x) * Math.tan(angle))))
        for (let y = tops[x]; y < Math.min(h, tops[x] + reach) && match(p[y * w + x]); y++) {
          p[y * w + x] = 0
          changed++
        }
      }
    }
  }
  if (!deposit && !changed) warn('노출된 식각 대상이 없습니다. 증착·개구 순서를 확인하세요.')
  if (p.subarray(0, w).some(Boolean)) warn('막이 기체 영역 상단에 닿았습니다.')
}
export function section(steps, end = steps.length - 1) {
  let b = null
  const defs = new Map(),
    masks = new Map(),
    warnings = []
  for (let i = 0; i <= end && i < steps.length; i++) {
    const s = steps[i]
    if (s.disabled) continue
    const resolve = (t) => defs.get(t.match(/^\$['"]?(\w+)['"]?$/)?.[1]?.toLowerCase()) ?? t
    const get = (key, fallback = '') => resolve(val(s, key, fallback))
    const warn = (msg) => warnings.push({ line: s.first, msg })
    if (s.cmd === 'set') {
      for (const f of s.fields) defs.set(f.key, resolve(f.value))
    } else if (s.cmd === 'init') {
      b = init(get)
      if (!b) warn('2D 기판 영역과 깊이를 확인하세요.')
    } else if (s.cmd === 'specifymaskpoly') {
      const x = +get('lb').split(',')[0],
        width = +get('size').split(',')[0]
      if (Number.isFinite(x) && width > 0) masks.set(get('mask'), [x, x + width])
    } else if (b) process(b, s, get, masks, warn)
  }
  return { board: b, warnings }
}
