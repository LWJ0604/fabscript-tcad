import { h } from 'preact'
import { useLayoutEffect, useState } from 'preact/hooks'
import {
  GripVertical,
  LayoutGrid,
  CopyPlus,
  ScanLine,
  ZoomIn,
  ZoomOut,
  ListChecks,
  FlaskConical,
  Columns2,
  Undo2,
  Redo2,
  Copy,
  Maximize2,
  Minimize2,
  Download,
  FolderOpen,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Settings2,
  SlidersHorizontal,
  RotateCcw,
  Cpu,
  CircleHelp,
  Moon,
  Sun,
  KeyRound,
  Sparkles,
  Layers,
  FileCode2,
  Pencil,
  Check,
  Trash2,
  Search,
  BookOpen,
  Info,
  X,
  TriangleAlert,
  Paperclip,
  ArrowUp,
  ArrowDown,
  Droplets,
  ChevronsDown,
  Square,
  Eye,
  EyeOff,
  FilePlus2,
  CloudCheck,
  Workflow,
  Plug,
  ArrowUpRight,
  MemoryStick,
  MoreHorizontal,
  CircleCheck,
  Save,
} from 'lucide'
import { byIcon } from './catalog.js'

import { meta, modes, materials, atoms, numeric, val, changeField } from './deck.js'
const icons = {
  GripVertical,
  LayoutGrid,
  CopyPlus,
  ScanLine,
  ZoomIn,
  ZoomOut,
  ListChecks,
  FlaskConical,
  Columns2,
  Undo2,
  Redo2,
  Copy,
  Maximize2,
  Minimize2,
  Download,
  FolderOpen,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Settings2,
  SlidersHorizontal,
  RotateCcw,
  Cpu,
  CircleHelp,
  Moon,
  Sun,
  KeyRound,
  Sparkles,
  Layers,
  FileCode2,
  Pencil,
  Check,
  Trash2,
  Search,
  BookOpen,
  Info,
  X,
  TriangleAlert,
  Paperclip,
  ArrowUp,
  ArrowDown,
  Droplets,
  ChevronsDown,
  Square,
  Eye,
  EyeOff,
  FilePlus2,
  CloudCheck,
  Workflow,
  Plug,
  ArrowUpRight,
  MemoryStick,
  MoreHorizontal,
  CircleCheck,
  Save,
}
export function I({ name, size = 18, ...props }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.85"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      {...props}
    >
      {icons[name].map(([tag, a]) => h(tag, a))}
    </svg>
  )
}
export function Btn({ icon, label, children, size, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      {icon && <I name={icon} size={size} />}
      {children}
    </button>
  )
}
export const pad = (n) => String(n).padStart(2, '0')
export function Select({ value, options, onInput, label, disabled }) {
  return (
    <div class="select">
      <select
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onInput(e.currentTarget.value)}
      >
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <I name="ChevronDown" size={16} />
    </div>
  )
}
function Value({ value, unit, label, commit, isNumber = false }) {
  const [draft, setDraft] = useState(value)
  useLayoutEffect(() => setDraft(value), [value])
  const valid = isNumber ? numeric.test(draft) : draft.trim() !== '' && !/["'\n#;\r]/.test(draft)
  return (
    <div class={'entry' + (!valid ? ' invalid' : '')}>
      <input
        aria-label={label}
        aria-invalid={!valid}
        autoComplete="off"
        value={draft}
        spellcheck={false}
        inputMode={isNumber ? 'decimal' : 'text'}
        onInput={(e) => {
          const v = e.currentTarget.value
          setDraft(v)
          if (isNumber && numeric.test(v)) commit(v)
        }}
        onBlur={() => {
          if (!valid) setDraft(value)
          else if (!isNumber && draft !== value) commit(draft.trim())
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            setDraft(value)
            e.currentTarget.value = value
          }
        }}
      />
      {unit && <span>{unit}</span>}
    </div>
  )
}
function Parameter({ step, f, edit }) {
  const { key, value } = f,
    cmd = step.cmd
  const update = (v) => {
    if (v !== value) edit(changeField(step, f, v))
  }
  const variable = cmd === 'set'
  const definition = variable ? [] : Object.hasOwn(meta, key) ? meta[key] : []
  let [label = f.rawKey, unit, min, max, stepSize] = definition
  if (key === 'above') label = '평탄화 기준 높이'
  if (key === 'time' && step.flags.some((k) => ['seconds', 'sec'].includes(k))) unit = 's'
  if (key === 'thickness' && cmd === 'etch') {
    label = '식각 깊이'
    max = 1.5
  }
  if (key === 'thickness' && cmd === 'deposit') label = '증착 두께'
  if (key === 'material' && cmd === 'etch') label = '식각 재료'
  const opt = variable ? null : key === 'material' ? materials : key === 'dopants' ? atoms : null
  const isNum = numeric.test(value)
  const adjustable = isNum && min !== undefined
  if (
    key === 'mode' &&
    !variable &&
    Object.hasOwn(modes, cmd) &&
    Object.hasOwn(modes[cmd], value.toLowerCase())
  ) {
    const options = modes[cmd]
    label = cmd === 'etch' ? '식각 방식' : cmd === 'deposit' ? '증착 방식' : '산화 방식'
    return (
      <div class="field">
        <span>{label}</span>
        <div class="seg">
          {Object.entries(options).map(([k, v]) => (
            <button type="button" aria-pressed={value.toLowerCase() === k} onClick={() => update(k)}>
              {cmd === 'etch' && <I size={15} name={k === 'dry' ? 'ChevronsDown' : 'Droplets'} />}
              {v}
            </button>
          ))}
        </div>
      </div>
    )
  }
  if (opt && Object.hasOwn(opt, value.toLowerCase()))
    return (
      <div class="field">
        <span>{label}</span>
        <Select label={label} options={opt} value={value.toLowerCase()} onInput={update} />
      </div>
    )
  if (value.includes(',') && value.split(',').every((x) => numeric.test(x.trim()))) {
    return (
      <div class="field">
        <span>{label}</span>
        <div class="twin">
          {value.split(',').map((v, j) => (
            <Value
              value={v.trim()}
              isNumber
              unit={unit}
              label={label + ' ' + (j + 1)}
              commit={(next) => {
                const a = value.split(',')
                a[j] = next
                update(a.join(','))
              }}
            />
          ))}
        </div>
      </div>
    )
  }
  const entry = <Value value={value} label={label} unit={unit} isNumber={isNum} commit={update} />
  if (!adjustable)
    return (
      <div class="field">
        <span>{label}</span>
        {entry}
      </div>
    )
  return (
    <div class="slider-field">
      <div>
        <span>{label}</span>
        {entry}
      </div>
      <input
        aria-label={label + ' 슬라이더'}
        type="range"
        min={min}
        step={stepSize}
        max={max}
        value={value}
        style={{ '--pct': Math.max(0, Math.min(100, ((+value - min) * 100) / (max - min))) + '%' }}
        onInput={(e) => update(e.currentTarget.value)}
      />
      <div class="range-ends">
        <span>
          {min}
          {unit === '°' ? unit : ''}
        </span>
        <span>
          {max}
          {unit === '°' ? unit : ''}
        </span>
      </div>
    </div>
  )
}
export function Params({ step, index, total, edit, choose, reset, remove, canReset }) {
  return (
    <section class="panel params">
      <div class="panelbar">
        <h2>
          <I name="SlidersHorizontal" size={19} />
          파라미터
        </h2>
        <Btn
          class="bare right reset"
          icon="RotateCcw"
          size={15}
          disabled={!canReset}
          title="이 단계의 초기 코드 복원"
          onClick={reset}
        >
          초기화
        </Btn>
      </div>
      {step ? (
        <div class="paramsbody" key={index + '-' + step.cmd}>
          <div class="subhead">
            <span class="tag">{pad(index + 1)}</span>
            <strong>{step.title}</strong>
            <span class="english">{step.en}</span>
            <div class="right">
              <Btn
                icon="ChevronLeft"
                label="이전 단계"
                disabled={!index}
                onClick={() => choose(index - 1)}
              />
              <Btn
                icon="ChevronRight"
                label="다음 단계"
                disabled={index >= total - 1}
                onClick={() => choose(index + 1)}
              />
            </div>
          </div>
          {step.disabled && (
            <p class="hint">비활성 단계입니다. 공정 흐름의 눈 아이콘을 눌러 다시 활성화하세요.</p>
          )}
          {[...step.fields]
            .sort((a, b) => Number(b.key === 'mode') - Number(a.key === 'mode'))
            .map((f, i) => (
              <Parameter key={f.key + i} f={f} step={step} edit={edit} />
            ))}
          {byIcon.get(step.icon)?.hint && <p class="hint">{byIcon.get(step.icon).hint}</p>}
          {!step.disabled && !step.fields.length && (
            <p class="muted">
              {step.cmd === 'note'
                ? '그림 전용 단계입니다. 이 주석은 시뮬레이션에 영향을 주지 않습니다.'
                : '이 명령의 옵션을 코드에서 직접 편집하세요.'}
            </p>
          )}
          <div class="params-foot">
            <span>
              {step.first}
              {step.last !== step.first ? '–' + step.last : ''}행 · {step.cmd.toUpperCase()}
            </span>
            <Btn icon="Trash2" size={14} class="delete" onClick={remove}>
              단계 삭제
            </Btn>
          </div>
        </div>
      ) : (
        <div class="muted center">편집할 공정 단계를 선택하세요.</div>
      )}
    </section>
  )
}
