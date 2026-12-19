import { h } from 'preact'
import { useState, useRef, useLayoutEffect, useMemo } from 'preact/hooks'
import { Btn, I, pad } from './controls.jsx'
import { Art } from './art.jsx'
import { catalog, byIcon, annotated } from './catalog.js'
import { lessons, processNotes } from './lessons.js'
import { examples } from './examples.js'
import { parseDeck, val } from './deck.js'
import { section } from './geometry.js'
import { Profile } from './section.jsx'

export function tutorialId() {
  const [page, id] = location.hash.slice(1).split('/')
  return page === 'tutorial' ? (lessons.find((l) => l.id === id) || lessons[0]).id : ''
}

export function ViewTabs({ reading, select }) {
  return (
    <div role="tablist" aria-label="작업 화면" class="view-tabs">
      {['편집기', '사용법'].map((label, i) => {
        const key = i ? 'tutorial' : 'editor'
        const active = reading === !!i
        return (
          <button
            id={key + '-tab'}
            key={key}
            role="tab"
            aria-controls={key + '-view'}
            tabIndex={active ? 0 : -1}
            aria-selected={active}
            onClick={() => select(!!i)}
            onKeyDown={(e) => {
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
              e.preventDefault()
              const next = e.key === 'End' || (e.key !== 'Home' && !i)
              e.currentTarget.parentElement.children[+next].focus()
              select(next)
            }}
          >
            <I name={i ? 'BookOpen' : 'FileCode2'} size={17} />
            {label}
          </button>
        )
      })}
    </div>
  )
}

function Rich({ text }) {
  return text.split('`').map((part, i) => (i % 2 ? <code>{part}</code> : part))
}

const normalized = (text) => text.toLowerCase().replace(/[\s`]/g, '')
const illustrationGroups = [...new Set(catalog.map((item) => item.group))]
function lookup(query) {
  const term = normalized(query).replaceAll('리쏘', '리소')
  if (!term) return null
  const names = (item) => [item.title, item.en].map(normalized)
  return (
    catalog.find((item) => names(item).includes(term)) ||
    catalog.find((item) => [...names(item), normalized(item.group)].some((n) => n.includes(term)))
  )
}
const topics = lessons.map((l) => ({
  ...l,
  index: normalized(
    [
      l.title,
      l.lead,
      l.label,
      l.terms,
      l.note,
      l.caption,
      ...l.steps.flat(),
      ...(l.rows || []).flat(),
    ].join(' ')
  ),
}))
const groups = [...new Set(topics.map((l) => l.group))]
function Contents({ topic, go }) {
  const [query, search] = useState('')
  const [open, toggle] = useState(false)
  const input = useRef()
  const match = lookup(query)
  const results = topics.filter((l) => l.index.includes(normalized(query)) || (l.id === 'flow' && match))
  function choose(id) {
    search('')
    toggle(false)
    go(id, id === 'flow' ? match?.icon : undefined)
  }
  return (
    <nav class="tutorial-index" aria-label="사용법 목차">
      <div class="index-label">사용법 튜토리얼</div>
      <button
        class="index-toggle"
        aria-expanded={open}
        aria-controls="topic-list"
        onClick={() => toggle(!open)}
      >
        <I name="BookOpen" />
        목차 <span>{topic.label}</span>
        <I name="ChevronDown" class="right" />
      </button>
      <div id="topic-list" class={open ? 'index-open' : ''}>
        <div class="searchbox">
          <I name="Search" size={17} />
          <input
            aria-label="사용법 검색"
            placeholder="사용법 검색"
            value={query}
            ref={input}
            onInput={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') search('')
              if (e.key === 'Enter' && !e.isComposing && results.length) choose(results[0].id)
            }}
          />
          {query && (
            <Btn
              icon="X"
              label="검색 지우기"
              size={15}
              onClick={() => {
                search('')
                input.current.focus()
              }}
            />
          )}
        </div>
        {query && (
          <div class="match-count" role="status">
            {results.length
              ? '검색 결과 ' + results.length + '개'
              : '검색 결과가 없습니다. 다른 단어나 공정 이름으로 검색해 보세요.'}
          </div>
        )}
        {groups.map((g) => {
          const group = results.filter((l) => l.group === g)
          return (
            group.length > 0 && (
              <div class="lesson-group" key={g}>
                <h3>{g}</h3>
                {group.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => choose(l.id)}
                    aria-current={topic.id === l.id ? 'page' : undefined}
                  >
                    <I name={l.icon} size={17} />
                    {l.id === 'flow' && match ? match.title : l.label}
                  </button>
                ))}
              </div>
            )
          )
        })}
      </div>
    </nav>
  )
}

function Chart({ steps, at = 3, dark, zoom = 1, title }) {
  const board = useMemo(() => section(steps, at).board, [steps, at])
  return (
    <div class="lesson-chart">
      {title && <strong>{title}</strong>}
      <Profile board={board} dark={dark} zoom={zoom} />
    </div>
  )
}

function Depth({ steps, dark }) {
  const [depth, setDepth] = useState(0.5)
  const [wet, setWet] = useState(false)
  const cmd =
    'etch ' + (wet ? 'wet' : 'dry') + ' material=silicon thickness=' + depth + (wet ? '' : ' angle=88')
  const edited = useMemo(() => [...steps.slice(0, 3), parseDeck(cmd).steps[0]], [steps, cmd])
  return (
    <>
      <div class="practice-controls">
        <div class="mode-heading">
          <Art type={wet ? 'wet' : 'dry'} material="silicon" angle="88" />
          <div class="seg">
            <button aria-pressed={!wet} onClick={() => setWet(false)}>
              건식
            </button>
            <button aria-pressed={wet} onClick={() => setWet(true)}>
              습식
            </button>
          </div>
        </div>
        <div class="depth-reading">
          <label for="practice-depth">식각 깊이</label>
          <output for="practice-depth">{depth.toFixed(2)} µm</output>
          <Btn
            icon="RotateCcw"
            label="실습 초기화"
            size={15}
            onClick={() => {
              setDepth(0.5)
              setWet(false)
            }}
          />
        </div>
        <input
          type="range"
          id="practice-depth"
          min="0.1"
          max="1"
          step="0.05"
          value={depth}
          aria-valuetext={depth + ' µm'}
          style={{ '--pct': ((depth - 0.1) / 0.9) * 100 + '%' }}
          onInput={(e) => setDepth(e.target.valueAsNumber)}
        />
        <div class="practice-range">
          <span>0.1 µm</span>
          <span>1.0 µm</span>
        </div>
        <pre>
          <span>etch {wet ? 'wet' : 'dry'}</span> material=silicon thickness=<b>{depth}</b>
          {!wet && ' angle=88'}
        </pre>
      </div>
      <Chart steps={edited} dark={dark} />
    </>
  )
}

function Order({ steps, dark }) {
  const [swap, toggle] = useState(false)
  const dragFrom = useRef(null)
  const order = useMemo(() => (swap ? [steps[0], steps[1], steps[3], steps[2]] : steps), [steps, swap])
  return (
    <>
      <div class="practice-controls">
        <div class="practice-flow">
          {order.slice(2, 4).map((s, i) => (
            <>
              {i === 1 && <I name="ArrowRight" size={17} />}
              <div
                draggable
                onDragStart={(e) => {
                  dragFrom.current = i
                  e.dataTransfer.setData('text/plain', s.title)
                }}
                onDragOver={(e) => e.preventDefault()}
                onDragEnd={() => (dragFrom.current = null)}
                onDrop={(e) => {
                  e.preventDefault()
                  if (dragFrom.current != null && dragFrom.current !== i) toggle(!swap)
                  dragFrom.current = null
                }}
              >
                <Art type={s.icon} material={val(s, 'material')} angle={val(s, 'angle', '90')} />
                <span>
                  {pad(i + 3)} {s.title}
                </span>
              </div>
            </>
          ))}
        </div>
        <Btn class="outline" icon="Workflow" onClick={() => toggle(!swap)}>
          순서 바꾸기
        </Btn>
        <p aria-live="polite">
          {swap
            ? '실리콘을 식각할 때 산화막이 남아 있어 홈이 생기지 않습니다.'
            : '산화막을 먼저 열어 노출된 실리콘에만 홈이 생깁니다.'}
        </p>
      </div>
      <Chart steps={order} dark={dark} />
    </>
  )
}

function Practice({ type, dark }) {
  const steps = useMemo(
    () =>
      parseDeck(
        examples.find((e) => e.id === (type === 'compare' ? 'wet_undercut' : 'silicon_trench')).code
      ).steps,
    [type]
  )
  const compare = type === 'compare'
  return (
    <div class="practice">
      <div class="practice-title">
        <I name={compare ? 'Columns2' : 'ScanLine'} size={18} />
        <b>{compare ? '습식 식각 전후' : '직접 해보기'}</b>
        <span>
          {compare
            ? '질화막 아래쪽의 산화막 경계를 비교해 보세요.'
            : type === 'order'
              ? '두 그림을 드래그하거나 버튼으로 순서를 바꿔 보세요.'
              : '깊이를 0.75 µm로 맞춘 뒤 건식과 습식을 비교해 보세요.'}
        </span>
      </div>
      <div class={'practice-grid' + (compare ? ' compare-pair' : '')}>
        {type === 'depth' && <Depth steps={steps} dark={dark} />}
        {type === 'order' && <Order steps={steps} dark={dark} />}
        {compare &&
          [3, 4].map((at) => (
            <Chart steps={steps} at={at} dark={dark} zoom={3} title={at === 3 ? '공정 전' : '공정 후'} />
          ))}
      </div>
      <div class="practice-note">
        <I name="Info" size={14} />
        {compare
          ? '단면은 기하학적 근사이며 실제 해석 결과와 다를 수 있습니다.'
          : '실습은 편집 중인 덱에 영향을 주지 않습니다.'}
      </div>
    </div>
  )
}

function Illustration({ icon, select, picker }) {
  const item = byIcon.get(icon)
  return (
    <div class="lesson-illustration">
      <div class="symbol-choice">
        <h2>공정 그림과 명령어</h2>
        <div class="select">
          <select
            ref={picker}
            value={icon}
            aria-label="공정 그림 선택"
            onChange={(e) => select(e.target.value)}
          >
            {illustrationGroups.map((group) => (
              <optgroup label={group} key={group}>
                {catalog
                  .filter((i) => i.group === group)
                  .map((i) => (
                    <option value={i.icon} key={i.icon}>
                      {i.title} · {i.en}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <I name="ChevronDown" size={16} />
        </div>
      </div>
      <div class="symbol-preview" aria-live="polite">
        <Art type={icon} material={icon === 'direction' ? 'aluminum' : icon} />
        <div>
          <h3>
            {item.title}
            <span>
              {!item.line
                ? '그림 전용'
                : item.hint
                  ? '형상 근사'
                  : item.group === '덱 설정'
                    ? '덱 설정'
                    : '공정 명령'}
            </span>
          </h3>
          <p>
            <Rich text={processNotes[icon]} />
          </p>
          {item.hint && <small>{item.hint}</small>}
        </div>
        <pre>{annotated(item)}</pre>
      </div>
    </div>
  )
}

export function Tutorial({ id, navigate, load, dark, icon, select }) {
  const index = lessons.findIndex((l) => l.id === id)
  const topic = lessons[index],
    previous = lessons[index - 1],
    next = lessons[index + 1]
  const sample = examples.find((e) => e.id === topic.example)
  const heading = useRef(),
    picker = useRef(),
    showMatch = useRef(false),
    moving = useRef(false)
  const focusTitle = () => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  function focusSymbol() {
    picker.current?.focus({ preventScroll: true })
    picker.current?.closest('.lesson-illustration').scrollIntoView({ block: 'start' })
  }
  function go(target, match) {
    if (match) {
      select(match)
      showMatch.current = true
    }
    if (target === id && match && icon === match) {
      showMatch.current = false
      return focusSymbol()
    }
    if (target === id) return focusTitle()
    moving.current = true
    navigate(target)
  }
  useLayoutEffect(() => {
    if (moving.current) focusTitle()
    moving.current = false
  }, [id])
  useLayoutEffect(() => {
    if (!showMatch.current || !picker.current || id !== 'flow') return
    showMatch.current = false
    const frame = requestAnimationFrame(focusSymbol)
    return () => cancelAnimationFrame(frame)
  }, [id, icon])
  return (
    <div class="tutorial">
      <Contents topic={topic} go={go} />
      <article class="lesson" key={id}>
        <div class="lesson-kicker">
          {topic.group}
          <span>
            {pad(index + 1)} / {lessons.length}
          </span>
        </div>
        <h1 ref={heading} tabIndex="-1">
          {topic.title}
        </h1>
        <p class="lesson-lead">{topic.lead}</p>
        {topic.demo && <Practice type={topic.demo} dark={dark} />}
        {id === 'flow' && <Illustration icon={icon} select={select} picker={picker} />}
        <div class="lesson-subtitle">
          <h2>{id === 'reference' ? '문제 해결' : '따라 하기'}</h2>
          {sample && (
            <Btn
              icon="FileCode2"
              size={16}
              class="open-example"
              title={sample.name + ' 기본 예제를 편집기에서 열기'}
              onClick={() => load(sample)}
            >
              편집기에서 예제 열기
              <I name="ArrowUpRight" size={15} />
            </Btn>
          )}
        </div>
        <ol class="lesson-steps">
          {topic.steps.map(([title, body], i) => (
            <li key={title}>
              <span>{i + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>
                  <Rich text={body} />
                </p>
              </div>
            </li>
          ))}
        </ol>
        {topic.rows && (
          <table>
            <caption>{topic.caption}</caption>
            <tbody>
              {topic.rows.map(([name, value]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>
                    <Rich text={value} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div class="lesson-tip">
          <I name="Info" size={18} />
          <p>
            <Rich text={topic.note} />
          </p>
        </div>
        {id === 'reference' && (
          <div class="lesson-links">
            <a href="https://silvaco.com/resources/examples/" target="_blank" rel="noopener noreferrer">
              Silvaco 공식 예제 보기 <I name="ArrowUpRight" size={16} />
            </a>
            <details>
              <summary>오픈소스 라이선스</summary>
              <pre>{LICENSES}</pre>
            </details>
          </div>
        )}
        <div class="lesson-pager">
          {previous && (
            <button onClick={() => go(previous.id)}>
              <I name="ChevronLeft" size={17} />
              <span>
                <small>이전</small>
                {previous.label}
              </span>
            </button>
          )}
          <button class="right" onClick={() => (next ? go(next.id) : navigate(''))}>
            <span>
              <small>{next ? '다음' : '튜토리얼 끝'}</small>
              {next ? next.label : '편집기로 돌아가기'}
            </span>
            <I name="ChevronRight" size={17} />
          </button>
        </div>
      </article>
    </div>
  )
}
