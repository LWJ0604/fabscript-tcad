import { field, parseDeck, val, inspect, numeric } from './deck.js'
import { patch } from './checks.js'
export const targets = { 250: '절약', 350: '균형', 450: '정밀' }
export function calibration(samples) {
  const ratios = samples
    .map((r) => r.actual / r.base)
    .filter((x) => Number.isFinite(x) && x > 0)
    .sort((a, b) => a - b)
  return ratios.length ? Math.max(1, ratios[Math.floor(0.75 * ratios.length)]) : 1
}
export function calibrated(deck, ratio = 1) {
  const r = inspect(deck)
  const base = r.mb
  if (base === null) return { ...r, base }
  r.mb = Math.ceil(base * ratio)
  if (ratio > 1) r.suggestion = null
  if (base < 500 && r.mb >= 500) r.warnings.unshift('실측 보정 시 500 MB를 초과할 위험이 큽니다.')
  else if (base < 400 && r.mb >= 400) r.warnings.unshift('실측 보정 시 400 MB 이상입니다.')
  return { ...r, base }
}
const gridMarker = '# @fab-grid'
export function optimize(code, target, ratio, shrink, local) {
  const src = code
    .split('\n')
    .filter((l) => !/^\s*line [zx] .*# @fab-grid\s*$/.test(l))
    .join('\n')
  const deck = parseDeck(src),
    r = calibrated(deck, ratio),
    steps = deck.steps.filter((s) => !s.disabled)
  const init = steps.find((s) => s.cmd === 'init')
  const grid = field(init, 'resolution'),
    depth = field(init, 'depth')
  if (!r.mb || r.dim !== 2 || !grid || !numeric.test(grid.value))
    return {
      error:
        '숫자형 resolution을 쓰는 단일 2D 기판에서 지원합니다. 3D 또는 몬테카를로 모델은 먼저 검토하세요.',
    }
  const edits = []
  const go = deck.statements.find((s) => s.cmd === 'go')
  const flags = field(go, 'simflags')
  if (flags && r.threads > 1) edits.push({ ...flags, insert: flags.value.replace(/-P\s*\d+/i, '-P 1') })
  const plain = steps.every((s) =>
    ['init', 'etch', 'deposit', 'strip', 'save', 'export', 'note', 'mask', 'specifymaskpoly'].includes(
      s.cmd
    )
  )
  if (
    shrink &&
    plain &&
    depth &&
    numeric.test(depth.value) &&
    steps.every((s) => s.cmd !== 'etch' || numeric.test(val(s, 'thickness')))
  ) {
    const cut = steps.reduce(
      (sum, s) =>
        sum +
        (s.cmd === 'etch' && ['silicon', 'si'].includes(val(s, 'material').toLowerCase())
          ? +val(s, 'thickness')
          : 0),
      0
    )
    const min = Math.ceil(Math.max(0.5, cut + 0.5) * 100) / 100
    if (min < +depth.value) edits.push({ ...depth, insert: String(min) })
  }
  const planes = [0]
  const edges = new Set()
  let z = 0
  for (const s of steps) {
    if (
      s.cmd === 'deposit' &&
      +val(s, 'thickness') > 0 &&
      z - +val(s, 'thickness') > -Number(val(init, 'gasheight'))
    ) {
      z -= +val(s, 'thickness')
      if (planes.length < 4) planes.push(+z.toFixed(5))
    } else if (s.cmd === 'etch' && val(s, 'material') === 'silicon' && +val(s, 'thickness') > 0)
      planes.push(+val(s, 'thickness'))
    // Nominal implant markers only. These do not predict a metallurgical junction.
    if (s.cmd === 'implant' && +val(s, 'energy') > 0) {
      const nominal = +val(s, 'energy') * 0.002
      planes.push(+(nominal * 0.7).toFixed(5), +nominal.toFixed(5))
    }
    if (val(s, 'between.x'))
      for (const x of val(s, 'between.x').split(',').map(Number))
        if (x > +val(init, 'from') && x < +val(init, 'to')) edges.add(x)
  }
  const lo = +val(init, 'from'),
    hi = +val(init, 'to')
  if (!Number.isFinite(hi - lo)) return { error: '영역을 직접 숫자로 지정한 뒤 다시 시도하세요.' }
  const existing = steps.some((s) => s.cmd === 'line')

  for (let i = 1; i <= 200; i++) {
    const spacing = i / 2000
    const extra = []
    if (local && !existing) {
      for (const x of [...edges].slice(0, 6).sort((a, b) => a - b))
        extra.push('line x location=' + x + ' spacing=' + spacing + ' ' + gridMarker)
      for (const v of [...new Set(planes)]
        .filter((v) => v < +depth?.value)
        .sort((a, b) => a - b)
        .slice(0, 8))
        extra.push('line z location=' + v + ' spacing=' + spacing + ' ' + gridMarker)
    }
    const trial = patch(src, [
      ...edits,
      { ...grid, insert: String(extra.length ? Math.min(0.1, +(spacing * 1.5).toFixed(6)) : spacing) },
      { from: init.end, insert: extra.length ? '\n' + extra.join('\n') : '' },
    ])
    const result = calibrated(parseDeck(trial), ratio)
    if (result.mb !== null && result.mb <= target) {
      return {
        code: trial,
        report: result,
        local: extra.length,
        trim: edits.some((e) => e.key === 'depth'),
        existing,
      }
    }
  }
  return {
    error:
      '기존 국부 격자 또는 영역 조건을 지키면서 목표에 도달할 수 없습니다. 영역과 line 간격을 확인하세요.',
  }
}
