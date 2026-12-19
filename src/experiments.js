import { strToU8, zipSync } from 'fflate'
import { modes, materials, atoms, meta, numeric, parseDeck, changeField, field } from './deck.js'
import { patch, diagnose } from './checks.js'
import { calibrated } from './budget.js'

export function dimensions(deck) {
  const options = []
  deck.steps.forEach((s, i) => {
    if (s.disabled) return
    s.fields.forEach((f) => {
      const choices =
        s.cmd === 'set'
          ? null
          : f.key === 'mode'
            ? modes[s.cmd]
            : f.key === 'material'
              ? materials
              : f.key === 'dopants'
                ? atoms
                : null
      if (!numeric.test(f.value) && (!choices || !Object.hasOwn(choices, f.value.toLowerCase()))) return
      const unit = meta[f.key]?.[1],
        title = s.cmd === 'set' ? f.key : f.key === 'mode' ? '방식' : meta[f.key]?.[0] || f.key
      options.push({
        id: String(f.from),
        label:
          i +
          1 +
          ' · ' +
          s.title +
          ' / ' +
          title +
          (unit ? ' (' + (f.key === 'time' && s.flags.includes('seconds') ? 's' : unit) + ')' : ''),
        s,
        f,
        choices,
      })
    })
  })
  return options
}
export function defaultsFor(d) {
  if (d.choices) return Object.keys(d.choices).slice(0, 2).join(', ')
  if (d.f.key === 'temperature') return '900, 950, 1000'
  if (d.f.key === 'time') return '10, 20, 30'
  if (d.f.key === 'angle') return '80, 85, 90'
  if (d.f.key === 'from') return '0, 0.1'
  if (d.f.key === 'tilt') return '0, 7, 15'
  const v = +d.f.value
  if (d.f.key === 'meshdepth') return '1, 2, 3'
  return [v, +(v === 0 ? 0.1 : v * 1.2).toPrecision(6)].join(', ')
}
function combinations(dims, rows) {
  if (!rows.length) throw Error('변수를 선택하세요.')
  if (new Set(rows.map((r) => r.id)).size !== rows.length) throw Error('같은 변수를 중복 선택했습니다.')
  let cases = [[]]
  for (const row of rows) {
    const dim = dims.find((d) => d.id === row.id)
    if (!dim) throw Error('변수를 다시 선택하세요.')
    const vals = [
      ...new Set(
        row.values
          .trim()
          .toLowerCase()
          .split(/[,\s]+/)
          .filter(Boolean)
      ),
    ]
    if (
      !vals.length ||
      vals.some((v) =>
        dim.choices ? !Object.hasOwn(dim.choices, v) : !numeric.test(v) || !Number.isFinite(+v)
      )
    )
      throw Error(dim.label + '의 값을 확인하세요.')
    if (cases.length * vals.length > 256)
      throw Error('한 묶음은 256개까지 생성합니다. 값의 개수를 줄여 주세요.')
    cases = cases.flatMap((c) => vals.map((v) => [...c, { dim, v }]))
  }
  return cases
}
export function experiments(code, dims, rows, ratio, prefix) {
  const base = prefix.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 42) || 'fab'
  const combinationsList = combinations(dims, rows)
  if (code.length * combinationsList.length > 12e6)
    throw Error('전체 덱의 크기가 큽니다. 조건을 나눠 주세요.')
  return combinationsList.map((vars, i) => {
    const id = base + '_' + String(i + 1).padStart(3, '0')
    const edits = []
    for (const {
      dim: { s, f },
      v,
    } of vars) {
      if (
        f.key === 'angle' &&
        vars.some((x) => x.dim.s === s && x.dim.f.key === 'mode' && x.v === 'wet')
      )
        throw Error('습식 식각과 측벽 각도는 함께 변경할 수 없습니다.')
      if (v !== f.value.toLowerCase()) edits.push(...changeField(s, f, v))
    }
    let text = patch(code, edits)
    const deck = parseDeck(text)
    const outputs = []
    for (const s of deck.steps.filter((s) => !s.disabled && s.icon === 'output')) {
      const f = field(s, s.cmd === 'save' ? 'name' : 'structure')
      if (!f)
        throw Error('출력 이름을 확인하세요. 각 실험에는 export structure 또는 save name이 필요합니다.')
      const filename =
        id + (outputs.length ? '_step' + (outputs.length + 1) : '') + (s.cmd === 'save' ? '' : '.str')
      outputs.push({ ...f, insert: filename })
    }
    if (!outputs.length) throw Error('각 실험에는 구조 출력 명령이 필요합니다.')
    text = patch(text, outputs)
    const r = calibrated(deck, ratio),
      issues = diagnose(text, parseDeck(text), r)
    return {
      id,
      code: text,
      mb: r.mb,
      values: vars.map((x) => x.v),
      outputs: outputs.map((x) => x.insert),
      warnings: issues.map((x) => x.msg),
    }
  })
}
export function zipCases(cases, labels, notes) {
  const files = {}
  const csv = [['입력 덱', ...labels, '출력', '추정 MB', '검토 사항', '실행 상태', '결과 메모']]
  for (const c of cases) {
    files[c.id + '.in'] = strToU8(c.code)
    const record = notes[c.id] || {}
    csv.push([
      c.id + '.in',
      ...c.values,
      c.outputs.join(' '),
      c.mb ?? '추정 불가',
      c.warnings.join(' / '),
      record.status || '대기',
      record.memo || '',
    ])
  }
  function escape(cell) {
    const v = String(cell)
    return '"' + (/^[\s]*[=+@-]/.test(v) && !numeric.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
  }
  files['conditions.csv'] = strToU8('\uFEFF' + csv.map((r) => r.map(escape).join(',')).join('\r\n'))
  return zipSync(files, { level: 3 })
}
