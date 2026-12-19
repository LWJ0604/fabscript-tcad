import { diffLines } from 'diff'
import { val, field, numeric } from './deck.js'
import { section } from './geometry.js'
export const changesBetween = (a, b) =>
  diffLines(a, b, { timeout: 300 }) || [
    { removed: true, value: a },
    { added: true, value: b },
  ]
export function patch(code, edits) {
  let text = code
  for (const e of [...edits].sort((a, b) => b.from - a.from)) {
    text = text.slice(0, e.from) + e.insert + text.slice(e.to ?? e.from)
  }
  return text
}
const requiredPositive = [
  'depth',
  'gasheight',
  'resolution',
  'meshdepth',
  'thickness',
  'time',
  'energy',
  'dose',
  'temperature',
  'spacing',
  'dopingvalues',
]
const fixes = {
  depost: 'deposit',
  deposite: 'deposit',
  deopsit: 'deposit',
  deoposit: 'deposit',
  depostion: 'deposit',
  deposition: 'deposit',
  ecth: 'etch',
  ethc: 'etch',
  imlant: 'implant',
  inplant: 'implant',
  diffse: 'diffuse',
  exportt: 'export',
  innt: 'init',
  intit: 'init',
}
const keywords = new Set(
  'go set init line mask specifymaskpoly strip etch deposit implant diffuse epitaxy material method doping export save load extract quit exit tonyplot victoryvisual'.split(
    ' '
  )
)
export function diagnose(code, deck, report) {
  const list = [],
    definitions = new Map(),
    masks = new Set(),
    outputs = new Set(),
    deposited = new Set()
  const add = (line, msg, fix) => list.push({ line, msg, fix })
  const active = deck.steps.filter((s) => !s.disabled)
  const first = deck.statements[0]
  if (!first || first.cmd !== 'go')
    add(1, '시작 명령 go victoryprocess가 필요합니다.', {
      from: 0,
      insert: 'go victoryprocess simflags="-P 1"\n',
    })
  let initialized = false,
    ended = false
  for (const s of deck.statements) {
    const { cmd, first: line, text, start } = s
    if (ended) add(line, '종료 명령 뒤의 코드는 실행되지 않습니다.')
    if (cmd === 'quit' || cmd === 'exit') ended = true
    if (cmd === 'go' && !/^\s*go\s+victoryprocess\b/i.test(text)) {
      if (/\bathena\b/i.test(text))
        add(line, 'ATHENA 덱입니다. 메시, 초기화, 식각 문법을 Victory Process 형식으로 변환하세요.')
      else add(line, 'Victory Process 시작 명령을 확인하세요.')
    }
    if (cmd === 'init') {
      initialized = true
      deposited.clear()
      deposited.add(val(s, 'material', 'silicon').toLowerCase())
    }
    if (
      ['etch', 'implant', 'deposit', 'diffuse', 'strip', 'epitaxy', 'mask', 'export'].includes(cmd) &&
      !initialized
    )
      add(line, '기판 초기화보다 앞에 있습니다. init 뒤로 이동하세요.')
    if (
      ['struct', 'structure'].includes(cmd) ||
      /\b(?:c\.boron|c\.phos|two\.d|space\.mult|divisi=|outfile=)\b/i.test(text.split('#')[0]) ||
      /^\s*line\s+y\b/i.test(text)
    )
      add(line, 'ATHENA 형식일 수 있습니다. 2D XZ 좌표계와 출력 문법을 확인하세요.')
    else if (Object.hasOwn(fixes, cmd)) {
      const from = start + text.search(/\S/)
      add(line, cmd + ' 명령 철자를 ' + fixes[cmd] + '로 수정할 수 있습니다.', {
        from,
        to: from + cmd.length,
        insert: fixes[cmd],
      })
    } else if (!keywords.has(cmd))
      add(line, cmd + ' 명령은 내장 검사 범위 밖입니다. 버전별 문법을 확인하세요.')
    if (cmd === 'specifymaskpoly') masks.add(val(s, 'mask'))
    if (cmd !== 'specifymaskpoly' && field(s, 'mask') && !masks.has(val(s, 'mask')))
      add(line, '이 단계보다 먼저 ' + val(s, 'mask') + ' 마스크를 정의하세요.')
    const mat = val(s, 'material', cmd === 'mask' ? 'resist' : '').toLowerCase()
    if (['deposit', 'mask', 'epitaxy'].includes(cmd)) deposited.add(mat)
    if (['heat', 'steam'].includes(s.icon)) deposited.add('oxide')
    if (['etch', 'strip'].includes(cmd) && mat && !mat.startsWith('$') && !deposited.has(mat))
      add(line, mat + ' 층의 생성 단계가 앞에 있는지 확인하세요.')
    if (cmd === 'strip') deposited.delete(mat)
    if (['deposit', 'epitaxy'].includes(cmd) && !field(s, 'thickness'))
      add(line, '증착 두께 thickness가 없습니다.')
    if (cmd === 'implant' && (!field(s, 'dose') || !field(s, 'energy')))
      add(line, '주입량 dose와 에너지 energy를 확인하세요.')
    if (cmd === 'export' || cmd === 'save') {
      const path = val(s, cmd === 'save' ? 'name' : 'structure')
      if (!path) add(line, '출력 파일 이름을 지정하세요.')
      else if (outputs.has(path)) add(line, '같은 출력 파일을 다시 씁니다.')
      outputs.add(path)
    }
    if (/=\s*(?:#.*)?$/m.test(text)) add(line, '등호 다음에 값이 없습니다.')
    if (text.split('\n').some((l) => (l.split('#')[0].match(/"/g) || []).length % 2))
      add(line, '큰따옴표가 닫히지 않았습니다.')
    const seen = new Set()
    for (const f of s.fields) {
      if (seen.has(f.key)) add(line, '중복 매개변수 ' + f.key + '를 확인하세요.')
      seen.add(f.key)
      const value = definitions.get(f.value.slice(1).toLowerCase()) ?? f.value
      if (/^\$\w+$/.test(value)) add(line, value + ' 변수를 사용하기 전에 set으로 정의하세요.')
      if (cmd === 'set') {
        definitions.set(f.key, value)
        continue
      }
      if (f.key === 'meshdepth' && numeric.test(value) && !Number.isInteger(+value))
        add(line, 'meshdepth에는 정수가 필요합니다.')
      if (f.key === 'angle' && (+value <= 0 || +value > 90))
        add(line, '단면 미리보기의 측벽 각도 범위는 0° 초과 90° 이하입니다.')
      if (
        requiredPositive.includes(f.key) &&
        !numeric.test(value) &&
        !value.includes('$') &&
        !value.includes(',')
      )
        add(line, f.rawKey + '의 숫자 형식을 확인하세요.')
      if (['thikness', 'thicknes', 'thichness'].includes(f.key)) {
        const pos = code.lastIndexOf(f.rawKey, f.from - 1)
        if (pos >= s.start)
          add(line, '두께 매개변수 철자 오류', {
            from: pos,
            to: pos + f.rawKey.length,
            insert: 'thickness',
          })
      }
      if (f.key === 'angle' && s.icon === 'wet') {
        const match = text.slice(0, f.from - start).match(/[ \t]*angle\s*=\s*$/i)
        add(
          line,
          '습식 식각에서 건식 측벽 각도를 제거하세요.',
          match ? { from: f.from - match[0].length, to: f.to, insert: '' } : null
        )
      }
    }
  }
  const lastOutput = active.findLastIndex((s) => s.icon === 'output')
  if (
    lastOutput >= 0 &&
    active
      .slice(lastOutput + 1)
      .some((s) => ['etch', 'strip', 'deposit', 'diffuse', 'mask', 'implant', 'epitaxy'].includes(s.cmd))
  )
    add(
      active[lastOutput].first,
      '구조 저장 뒤에 공정이 있습니다. 최종 형상을 저장하려면 출력 단계를 뒤로 옮기세요.'
    )
  if (!ended)
    add(code.split('\n').length, '종료 명령 quit이 없습니다.', { from: code.length, insert: '\nquit\n' })
  if (!active.some((s) => s.icon === 'output')) {
    const pos = deck.statements.find((s) => ['exit', 'quit'].includes(s.cmd))?.start ?? code.length
    add(code.slice(0, pos).split('\n').length, '결과 구조가 저장되지 않습니다.', {
      from: pos,
      insert: '\nexport structure="result.str"\n',
    })
  }
  for (const warning of report.warnings) {
    if (/^(go victoryprocess|종료 명령|구조를 저장|window 마스크)/.test(warning)) continue
    add(
      Number(warning.match(/^(\d+)행/)?.[1] || active.find((s) => s.cmd === 'init')?.first || 1),
      warning.replace(/^\d+행 /, '')
    )
  }
  return list
}
export function logChecks(log, code) {
  const count = code.split('\n').length
  return log
    .split('\n')
    .flatMap((t) => {
      const m = t.match(
        /(?:\bline(?:\s*(?:number|no\.?))?\s*[#:=()]?\s*|\.in(?:p)?[:(]|^\s*\[)(\d+)|([0-9]+)\s*행/i
      )
      const n = Number(m?.[1] || m?.[2])
      if (!m && !/error|warning|fatal|invalid|unknown|오류|경고|out of memory/i.test(t)) return []
      return [{ line: n > 0 && n <= count ? n : null, msg: t.trim().slice(0, 400) }]
    })
    .slice(0, 100)
}
export function previewIssues(steps) {
  return section(steps).warnings
}
