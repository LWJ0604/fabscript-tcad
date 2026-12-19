import { byIcon } from './catalog.js'
export const materials = {
  silicon: '실리콘 (Si)',
  oxide: '산화막 (SiO₂)',
  nitride: '질화막 (Si₃N₄)',
  polysilicon: '폴리실리콘 (Poly-Si)',
  aluminum: '알루미늄 (Al)',
  resist: '포토레지스트 (PR)',
  tungsten: '텅스텐 (W)',
  copper: '구리 (Cu)',
}
export const atoms = {
  boron: '붕소 (B)',
  phosphorus: '인 (P)',
  arsenic: '비소 (As)',
  antimony: '안티모니 (Sb)',
}
export const modes = {
  etch: { dry: '건식 (Dry)', wet: '습식 (Wet)' },
  deposit: { conformal: '등각', directional: '방향성' },
  diffuse: { dryo2: '건식 (O₂)', weto2: '습식 (H₂O)' },
}
export const meta = {
  depth: ['기판 깊이', 'µm', 0.05, 5, 0.01],
  from: ['시작 위치', 'µm'],
  to: ['끝 위치', 'µm'],
  at: ['단면 위치', 'µm'],
  resolution: ['격자 해상도', 'µm', 0.005, 0.1, 0.001],
  meshdepth: ['메시 세분화 단계', '', 1, 5, 1],
  gasheight: ['기체 영역 높이', 'µm', 0.1, 4, 0.05],
  orientation: ['결정 방향'],
  'flow.dim': ['시뮬레이션 차원'],
  'sub.rot': ['기판 회전', '°'],
  dopants: ['도핑 원소'],
  dopingvalues: ['도핑 농도', 'cm⁻³'],
  thickness: ['두께', 'µm', 0.01, 1, 0.01],
  angle: ['측벽 각도', '°', 45, 90, 1],
  'between.x': ['개구 범위 X', 'µm'],
  'left.to': ['왼쪽 경계', 'µm'],
  'right.to': ['오른쪽 경계', 'µm'],
  temperature: ['온도', '°C', 600, 1200, 5],
  time: ['시간', 'min', 0.1, 120, 0.1],
  dose: ['주입량', 'cm⁻²'],
  energy: ['주입 에너지', 'keV', 1, 200, 1],
  tilt: ['기울기', '°', 0, 90, 1],
  rotation: ['회전각', '°', 0, 360, 1],
  'f.o2': ['산소 유량', 'L/min'],
  'f.h2o': ['수증기 유량', 'L/min'],
  structure: ['구조 파일명'],
  name: ['이름'],
  mask: ['마스크 이름'],
  location: ['위치', 'µm'],
  spacing: ['격자 간격', 'µm', 0.001, 0.1, 0.001],
  divisions: ['분할 수'],
  material: ['재료'],
  above: ['기준 높이', 'µm'],
  axis: ['축'],
  ions: ['이온 수'],
}
const aliases = {
  thick: 'thickness',
  temp: 'temperature',
  mat: 'material',
  dopant: 'dopants',
  'doping.value': 'dopingvalues',
  spac: 'spacing',
  loc: 'location',
  conc: 'dopingvalues',
}
const matNames = {
  silicon: '실리콘',
  oxide: '산화막',
  nitride: '질화막',
  aluminum: '알루미늄',
  polysilicon: '폴리',
  resist: '감광막',
}
const commands = { diff: 'diffuse', depo: 'deposit', dep: 'deposit', impl: 'implant', etching: 'etch' }
export const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i
export const val = (step, key, alt = '') => step?.fields.find((f) => f.key === key)?.value ?? alt
export const field = (step, key) => step?.fields.find((f) => f.key === key)
function classify(step) {
  const { cmd, flags } = step
  const mode = val(step, 'mode').toLowerCase(),
    m = val(step, 'material').toLowerCase()
  const material = matNames[m] || m
  const wet = mode === 'wet' || mode === 'isotropic'
  const window = ['between.x', 'left.to', 'right.to'].some((k) => field(step, k))
  switch (cmd) {
    case 'init':
      return ['wafer', '기판 초기화', 'Substrate']
    case 'deposit':
      if (mode === 'conformal' && ['aluminum', 'copper', 'tungsten'].includes(m))
        return ['metal', '금속 배선', 'Metallization']
      return [
        m === 'resist'
          ? 'resist'
          : mode === 'directional'
            ? 'direction'
            : m === 'nitride'
              ? 'nitride'
              : m === 'polysilicon'
                ? 'poly'
                : 'deposit',
        material + ' 증착',
        mode === 'directional' ? 'Directional Deposition' : 'Deposition',
      ]
    case 'etch':
      if (field(step, 'above')) return ['plane', 'CMP 평탄화', 'Planar Etch']
      if (wet) return ['wet', '습식 식각', 'Wet Etch']
      if (window) return ['pattern', material + ' 개구', 'Pattern · Dry Etch']
      if (['dry', 'directional', 'anisotropic'].includes(mode)) return ['dry', '건식 식각', 'Dry Etch']
      return ['otherEtch', '식각', 'Etch']
    case 'diffuse':
      if (mode === 'weto2' || +val(step, 'f.h2o') > 0) return ['steam', '습식 산화', 'Wet Oxidation']
      if (mode === 'dryo2' || +val(step, 'f.o2') > 0) return ['heat', '건식 산화', 'Dry Oxidation']
      if (flags.includes('sec') || flags.includes('seconds')) return ['rta', '급속 열처리', 'RTA']
      return ['anneal', '열 확산', 'Diffusion']
    case 'implant': {
      const ion =
        { boron: '붕소', phosphorus: '인', arsenic: '비소', antimony: '안티모니' }[
          val(step, 'dopants').toLowerCase()
        ] || '이온'
      return [ion === '인' || ion === '비소' ? 'nimplant' : 'implant', ion + ' 주입', 'Ion Implantation']
    }
    case 'strip':
      return ['strip', material + ' 제거', 'Strip']
    case 'line':
      return [
        'grid',
        (flags.find((f) => /^[xyz]$/.test(f)) || '').toUpperCase() + '축 격자',
        'Mesh Line',
      ]
    case 'epitaxy':
      return ['epi', '에피 성장', 'Epitaxy']
    case 'mask':
    case 'lithography':
    case 'expose':
      return ['expose', '노광 패턴', 'Lithography']
    case 'develop':
      return ['develop', '현상', 'Development']
    case 'cmp':
    case 'polish':
      return ['plane', 'CMP 평탄화', 'CMP']
    case 'specifymaskpoly':
      return ['mask', '마스크 정의', 'Mask Layout']
    case 'export':
    case 'save':
      return ['output', '구조 저장', cmd === 'save' ? 'Save' : 'Export']
    case 'set':
      return ['vars', '변수 설정', 'Variable']
    default:
      return ['vars', cmd.toUpperCase(), 'Statement']
  }
}
// Offset-based edits preserve comments, capitalization, continuations and user variables.
export function parseDeck(code) {
  const steps = [],
    statements = []
  const lines = code.split('\n')
  let pos = 0
  for (let i = 0; i < lines.length; i++) {
    const start = pos,
      first = i + 1
    if (lines[i].startsWith('# @off ')) {
      const parts = []
      do {
        const line = lines[i]
        parts.push(line.slice(7))
        pos += line.length + 1
        if (!/\\\s*$/.test(line) || !lines[i + 1]?.startsWith('# @off ')) break
        i++
      } while (true)
      const original = parts.join('\n')
      const source = !original.startsWith('# @off ') ? parseDeck(original).steps[0] : null
      if (source)
        steps.push({
          ...source,
          fields: [],
          disabled: true,
          start,
          end: pos - 1,
          first,
          last: i + 1,
          original,
          text: code.slice(start, pos - 1),
        })
      continue
    }
    let raw = ''
    do {
      const line = lines[i]
      pos += line.length + 1
      raw += line.replace(/#.*/, (m) => ' '.repeat(m.length))
      if (!/\\\s*$/.test(raw) || i + 1 >= lines.length) break
      raw = raw.replace(/\\(\s*)$/, ' $1') + '\n'
      i++
    } while (true)
    const head = /^\s*([\w.]+)/.exec(raw)
    const annotation = byIcon.get(code.slice(start, pos - 1).match(/#\s*@fab:(\w+)/)?.[1])
    if (!head) {
      if (annotation && !annotation.line)
        steps.push({
          ...annotation,
          cmd: 'note',
          fields: [],
          flags: [],
          first,
          last: i + 1,
          start,
          end: pos - 1,
          text: code.slice(start, pos - 1),
        })
      continue
    }
    let cmd = head[1].toLowerCase()
    cmd = Object.hasOwn(commands, cmd) ? commands[cmd] : cmd
    const step = {
      cmd,
      start,
      end: pos - 1,
      first,
      last: i + 1,
      fields: [],
      flags: [],
      text: code.slice(start, pos - 1),
    }
    statements.push(step)
    const re = /([\w.-]+)\s*=\s*("[^"]*"|'[^']*'|[^\s#]+)|([\w.-]+)/g
    re.lastIndex = head[0].length
    let token
    while ((token = re.exec(raw))) {
      let key, value, offset
      if (token[1]) {
        key = token[1].toLowerCase()
        if (cmd !== 'set') key = Object.hasOwn(aliases, key) ? aliases[key] : key
        value = token[2]
        offset = start + re.lastIndex - value.length
        if (/^(['"]).*\1$/.test(value)) {
          offset++
          value = value.slice(1, -1)
        }
      } else {
        value = token[3]
        offset = start + token.index
        const flag = value.toLowerCase()
        step.flags.push(flag)
        if (
          (Object.hasOwn(modes, cmd) && Object.hasOwn(modes[cmd], flag)) ||
          (cmd === 'etch' && ['directional', 'anisotropic', 'isotropic'].includes(flag))
        )
          key = 'mode'
        else if (
          cmd === 'implant' &&
          (Object.hasOwn(atoms, flag) || ['phos', 'arsen', 'bor'].includes(flag))
        )
          key = 'dopants'
        else if (['strip', 'deposit', 'etch'].includes(cmd) && Object.hasOwn(materials, flag))
          key = 'material'
        else continue
      }
      step.fields.push({ key, value, from: offset, to: offset + value.length, rawKey: token[1] || key })
    }
    if (['go', 'quit', 'exit', 'tonyplot', 'victoryvisual'].includes(cmd)) continue
    ;[step.icon, step.title, step.en] = classify(step)
    if (
      annotation?.hint &&
      annotation.line.split(' ')[0] === cmd &&
      (cmd !== 'etch' || (step.icon !== 'wet' && step.icon !== 'plane')) &&
      (cmd !== 'deposit' || (annotation.icon === 'direction') === (val(step, 'mode') === 'directional'))
    ) {
      step.icon = annotation.icon
      step.title = annotation.title
      step.en = annotation.en
    }
    steps.push(step)
  }
  return { steps, statements }
}
export function changeField(step, f, value) {
  const changes = [{ from: f.from, to: f.to, insert: value }]
  if (step.cmd === 'etch' && f.key === 'mode') {
    const angle = field(step, 'angle')
    if (value === 'wet' && angle) {
      const text = step.text.slice(0, angle.from - step.start)
      const match = /[ \t]*angle\s*=\s*["']?$/i.exec(text)
      if (match)
        changes.push({
          from: angle.from - match[0].length,
          to: angle.to + Number(/["']$/.test(text)),
          insert: '',
        })
    }
    if (value === 'dry' && !angle) changes[0].insert += ' angle=90'
  }
  return changes.sort((a, b) => a.from - b.from)
}
export function inspect(deck) {
  const steps = deck.steps.filter((s) => !s.disabled),
    statements = deck.statements,
    warnings = []
  const init = steps.find((s) => s.cmd === 'init'),
    go = statements.find((s) => s.cmd === 'go')
  if (!go || !/^\s*go\s+victoryprocess\b/i.test(go.text))
    warnings.push('go victoryprocess 시작 명령을 확인하세요.')
  if (!init) warnings.push('기판 초기화(init)가 없습니다.')
  if (steps.filter((s) => s.cmd === 'init').length > 1)
    warnings.push('기판 초기화가 반복됩니다. 앞 단계의 구조가 사라질 수 있습니다.')
  if (
    steps.some((s) => s.cmd === 'mask' && val(s, 'mask') === 'window') &&
    !steps.some((s) => s.cmd === 'specifymaskpoly' && val(s, 'mask') === 'window')
  )
    warnings.push('window 마스크를 사용하기 전에 마스크 정의 단계를 추가하세요.')
  if (!steps.some((s) => s.icon === 'output'))
    warnings.push('구조를 저장하려면 export 또는 save를 추가하세요.')
  if (!statements.some((s) => ['quit', 'exit'].includes(s.cmd)))
    warnings.push('종료 명령 quit이 없습니다.')
  if (statements.some((s) => ['system', 'shell', 'exec', 'source', 'load', 'include'].includes(s.cmd)))
    warnings.push('외부 파일이나 명령 호출을 실행 전에 검토하세요.')
  const defs = new Map(
    steps.filter((s) => s.cmd === 'set').flatMap((s) => s.fields.map((f) => [f.key, f.value]))
  )
  const resolve = (x) => defs.get(x.match(/^\$['"]?(\w+)['"]?$/)?.[1]?.toLowerCase()) ?? x
  const get = (s, k, alt = '') => resolve(val(s, k, alt))
  const nums = (x) =>
    x.split(',').map((v) => (numeric.test(resolve(v.trim())) ? Number(resolve(v.trim())) : NaN))
  const type = get(init, 'flow.dim').toLowerCase()
  const dim =
    type.includes('3d') || (get(init, 'from').includes(',') && !type.includes('2d'))
      ? 3
      : type.startsWith('1d')
        ? 1
        : type.startsWith('2d')
          ? 2
          : null
  const from = nums(get(init, 'from')),
    to = nums(get(init, 'to')),
    resolution = nums(get(init, 'resolution'))
  const width = to[0] - from[0],
    depth = +get(init, 'depth'),
    gas = +get(init, 'gasheight')
  const mesh = +get(init, 'meshdepth', '1')
  const threads = Number(get(go, 'simflags').match(/-P\s*(\d+)/i)?.[1] || 1)
  const mc = steps.some((s) => s.cmd === 'implant' && /\b(bca|monte|mc|montecarlo)\b/i.test(s.text))
  const thermal = steps.some((s) => ['diffuse', 'implant', 'epitaxy'].includes(s.cmd))
  const spacing = steps.filter((s) => s.cmd === 'line').map((s) => +get(s, 'spacing'))
  const res = Math.min(...resolution, ...spacing)
  for (const step of steps) {
    for (const f of step.fields) {
      if (
        [
          'thickness',
          'depth',
          'time',
          'temperature',
          'energy',
          'dose',
          'spacing',
          'resolution',
          'gasheight',
          'dopingvalues',
        ].includes(f.key) &&
        nums(resolve(f.value)).some((n) => n <= 0)
      )
        warnings.push(step.first + '행 ' + f.rawKey + ' 값은 양수여야 합니다.')
    }
    if (field(step, 'between.x')) {
      const [a, b] = nums(get(step, 'between.x'))
      if (a >= b || a < from[0] || b > to[0])
        warnings.push(step.first + '행 개구 범위와 기판의 좌우 경계를 확인하세요.')
    }
  }
  if (dim === 3) warnings.push('3D 격자는 메모리 부담이 큽니다. 2D 단면으로 줄이세요.')
  if (mc) warnings.push('몬테카를로 주입은 이온 수와 모델에 따라 메모리가 크게 달라집니다.')
  if (threads > 1) warnings.push('nanoHUB에서는 -P 1로 스레드를 줄이는 것을 권장합니다.')
  if (init && width <= 0 && dim !== 1) warnings.push('기판 끝 위치가 시작 위치보다 커야 합니다.')
  const simple =
    steps.filter((s) => s.cmd === 'init').length === 1 &&
    !steps.some((s) => ['loop', 'load', 'include', 'source', 'system', 'shell', 'exec'].includes(s.cmd))
  const known =
    simple &&
    dim &&
    depth > 0 &&
    gas > 0 &&
    res > 0 &&
    mesh >= 1 &&
    mesh <= 16 &&
    (dim === 1 || width > 0) &&
    (dim !== 3 || to[1] > from[1]) &&
    !mc
  // Planning heuristic, NOT measured RSS or a Silvaco specification.
  const h = res / 2 ** (mesh - 1)
  const count = known
    ? Math.ceil((depth + gas) / h + 1) *
      (dim > 1 ? Math.ceil(width / h + 1) : 1) *
      (dim === 3 ? Math.ceil((to[1] - from[1]) / h + 1) : 1)
    : null
  const perCell = thermal ? 2048 : 1024
  const mb = known ? Math.ceil(100 + 25 * (threads - 1) + (count * perCell) / 1e6) : null
  if (mb >= 500)
    warnings.unshift(
      '500 MB 예산 초과 위험이 큽니다. resolution을 키우거나 meshdepth와 영역을 줄이세요.'
    )
  else if (mb >= 400) warnings.unshift('500 MB에 가까워요. 격자 수를 줄여 여유를 두세요.')
  if (!known)
    warnings.push('메모리 추정에 필요한 격자·영역 정보가 부족하거나 지원 범위 밖의 모델입니다.')
  let suggestion = null
  const grid = field(init, 'resolution')
  if (mb >= 400 && dim === 2 && grid && numeric.test(grid.value) && !spacing.length && threads === 1) {
    for (const value of [0.005, 0.01, 0.0125, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.075, 0.1]) {
      if (value <= res) continue
      const pitch = value / 2 ** (mesh - 1)
      const estimate = Math.ceil(
        100 + (Math.ceil((depth + gas) / pitch + 1) * Math.ceil(width / pitch + 1) * perCell) / 1e6
      )
      if (estimate <= 350) {
        suggestion = { value, estimate, change: { from: grid.from, to: grid.to, insert: String(value) } }
        break
      }
    }
  }
  return { warnings: [...new Set(warnings)], mb, dim, count, perCell, threads, suggestion }
}
