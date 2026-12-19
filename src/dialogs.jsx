import { h } from 'preact'
import { useState, useRef, useEffect, useMemo } from 'preact/hooks'
import { Btn, I, Select } from './controls.jsx'
import { catalog, annotated } from './catalog.js'
import { examples } from './examples.js'
import { calibrated } from './budget.js'
import { parseDeck, val } from './deck.js'
import { defaults, validate, providers } from './generate.js'
import { Art } from './art.jsx'

export function Modal({ title, children, close, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      class={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target !== ref.current) return
        const rect = e.target.getBoundingClientRect()
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          close()
      }}
    >
      <div class="dialogbar">
        <h2>{title}</h2>
        <Btn class="right" icon="X" label="닫기" onClick={close} />
      </div>
      <div class="inside">{children}</div>
    </dialog>
  )
}
export function Library({ onPick }) {
  const [q, setQ] = useState(''),
    [cat, setCat] = useState('전체')
  const list = examples.filter(
    (x) =>
      (cat === '전체' || cat === x.category) &&
      (x.id + x.name + x.about + x.category + x.code).toLowerCase().includes(q.toLowerCase())
  )
  return (
    <>
      <label class="searchbox">
        <I name="Search" />
        <input
          autoFocus
          type="search"
          placeholder="공정명 또는 명령어 검색"
          value={q}
          onInput={(e) => setQ(e.target.value)}
        />
      </label>
      <div class="chips">
        {['전체', ...new Set(examples.map((x) => x.category))].map((c) => (
          <button aria-pressed={cat === c} onClick={() => setCat(c)}>
            {c}
            {c === '전체' ? ' ' + examples.length : ''}
          </button>
        ))}
      </div>
      <div class="library">
        {list.map((ex) => {
          const step = parseDeck(ex.code).steps[ex.selected]
          return (
            <button key={ex.id} onClick={() => onPick(ex)}>
              <Art type={step.icon} material={val(step, 'material')} />
              <span>
                <b>{ex.name}</b>
                <small>{ex.about}</small>
              </span>
            </button>
          )
        })}
      </div>
      {!list.length && <p class="center muted">검색 결과가 없습니다.</p>}
    </>
  )
}
export function AddStep({ onPick, step }) {
  const [position, setPosition] = useState('after'),
    [cat, setCat] = useState('전체'),
    [choice, setChoice] = useState(null)
  function saveArt() {
    const graphic = document.querySelector('.atlas-grid [aria-pressed=true] svg')?.cloneNode(true)
    if (!graphic) return
    graphic.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    graphic.setAttribute('width', '600')
    graphic.setAttribute('height', '400')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([graphic.outerHTML], { type: 'image/svg+xml' }))
    a.download = choice.icon + '.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  const all = ['전체', ...new Set(catalog.map((x) => x.group))]
  return (
    <>
      <div class="chips atlas">
        {all.map((c) => (
          <button
            aria-pressed={cat === c}
            onClick={() => {
              setCat(c)
              setChoice(null)
            }}
          >
            {c}
          </button>
        ))}
      </div>
      <div class="atlas-grid">
        {catalog
          .filter((x) => cat === '전체' || cat === x.group)
          .map((item) => (
            <button
              onClick={() => setChoice(item)}
              aria-pressed={choice === item}
              title={item.hint || item.line || '주석으로만 추가'}
            >
              <Art
                type={item.icon}
                material={
                  item.icon === 'direction' ? 'aluminum' : item.icon === 'strip' ? 'resist' : item.icon
                }
              />
              <b>{item.title}</b>
              <small>{item.en}</small>
            </button>
          ))}
      </div>
      <div class="pick-foot">
        {choice ? (
          <>
            <strong>{choice.title}</strong>
            <p>
              {choice.hint ||
                (choice.line
                  ? '기본값을 삽입한 뒤 파라미터를 수정하세요.'
                  : '그림 전용 단계입니다. 시뮬레이션에 영향을 주지 않는 주석으로 삽입합니다.')}
            </p>
            <code>{annotated(choice)}</code>
          </>
        ) : (
          <p>공정 그림을 선택하면 추가될 코드와 적용 방식을 확인할 수 있습니다.</p>
        )}
        <div class="actions">
          {step && (
            <Select
              label="삽입 위치"
              value={position}
              onInput={setPosition}
              options={{ after: step.title + ' 다음', before: step.title + ' 앞' }}
            />
          )}
          {choice && (
            <Btn icon="Download" class="outline save-art" onClick={saveArt}>
              SVG 저장
            </Btn>
          )}
          <Btn
            class="primary right"
            icon="Plus"
            disabled={!choice}
            onClick={() => onPick(choice, position)}
          >
            단계 추가
          </Btn>
        </div>
      </div>
    </>
  )
}

export function Settings({ config, save, promptPending }) {
  const [data, setData] = useState(config || defaults()),
    [reveal, show] = useState(false),
    [error, setError] = useState('')
  const options = Object.fromEntries(Object.entries(providers).map(([k, [name]]) => [k, name]))
  const offline = data.provider === 'offline'
  const custom = ['custom', 'local'].includes(data.provider)
  const set = (key, v) => {
    setData({ ...data, [key]: v })
    setError('')
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        try {
          validate(data)
          save(data)
        } catch (err) {
          setError(err instanceof TypeError ? '전체 API 주소를 확인하세요.' : err.message)
        }
      }}
      autoComplete="off"
    >
      <label>
        제공업체
        <Select
          label="제공업체"
          value={data.provider}
          onInput={(p) => {
            setData(defaults(p))
            setError('')
            show(false)
          }}
          options={options}
        />
      </label>
      {!offline ? (
        <>
          <label>
            API 주소
            <input
              type="url"
              required
              readOnly={!custom}
              value={data.url}
              placeholder="https://…/v1/chat/completions"
              onInput={(e) => {
                setData({ ...data, url: e.target.value.trim(), key: '' })
                setError('')
              }}
            />
          </label>
          <label>
            모델 이름
            <input
              required
              value={data.model}
              placeholder="모델 ID"
              onInput={(e) => set('model', e.target.value)}
            />
          </label>
          <label>
            API 키{data.provider === 'local' ? ' (선택)' : ''}
            <div class="secret">
              <input
                required={data.provider !== 'local'}
                type={reveal ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="현재 창에서만 사용"
                value={data.key}
                onInput={(e) => set('key', e.target.value.trim())}
              />
              <Btn
                label={reveal ? '키 숨기기' : '키 보기'}
                icon={reveal ? 'EyeOff' : 'Eye'}
                onClick={() => show(!reveal)}
              />
            </div>
          </label>
          <p class="note">
            키는 파일이나 브라우저 저장소에 남기지 않습니다. 코드 생성 시 요청 내용과 첨부를 선택한
            코드만 지정한 API에 전송하며 사용료가 발생할 수 있습니다.
          </p>
        </>
      ) : (
        <p class="note">
          API 없이 예제를 검색하고 인식한 두께, 각도, 온도 등의 조건을 한 단계에 적용합니다. 예를 들어
          ‘트렌치 600 nm 85°’ 또는 ‘습식 산화 950°C 30분’을 입력하세요. 자유로운 코드 생성과 기존 코드
          수정은 API가 필요합니다.
        </p>
      )}
      {error && <p class="error">{error}</p>}
      <div class="actions">
        {config && (
          <Btn onClick={() => save(null)} class="bare">
            설정 해제
          </Btn>
        )}
        <button class="primary right" type="submit">
          {promptPending ? '설정 적용 후 생성' : '설정 적용'}
        </button>
      </div>
    </form>
  )
}
export function Memory({ report: r, goInit, adjust }) {
  return (
    <div class="info">
      <h3>nanoHUB 메모리 예산</h3>
      <div class="metric">
        <b>{mbText(r.mb)}</b> / 500 MB
      </div>
      <p>
        격자와 모델 조건으로 계산한 참고치입니다. 시뮬레이터의 실제 사용량은 라이선스 버전, 적응형 격자,
        물리 모델과 공정 중간 형상에 따라 달라집니다. 500 MB 이내 실행을 보장하지 않습니다.
      </p>
      {r.warnings.length > 0 && (
        <ul class="warnings">
          {r.warnings.map((x) => (
            <li>{x}</li>
          ))}
        </ul>
      )}
      {r.suggestion && (
        <div class="hint">
          <p>
            격자 간격을 {r.suggestion.value} µm로 바꾸면 약 {r.suggestion.estimate} MB로 추정됩니다. 얇은
            막을 표현하기에 충분한지 확인하세요.
          </p>
          <Btn icon="SlidersHorizontal" class="outline" onClick={() => adjust(r.suggestion.change)}>
            권장 격자 적용
          </Btn>
        </div>
      )}
      <h3>계산 기준</h3>
      <p>
        기본 할당량 100 MB와 추가 스레드당 25 MB를 가정합니다. 최소 격자 간격을 2의 (meshdepth −
        1)제곱으로 나눈 간격으로 전체 영역을 균일 분할합니다. 기하 공정에는 격자점당 1 KB, 열처리나
        주입이 있으면 2 KB 수준을 가정합니다. Silvaco가 제공한 수치는 아닙니다.
      </p>
      {r.count && (
        <p>
          약 {r.count.toLocaleString()}개 격자점 × {r.perCell.toLocaleString()} B · {r.threads} 스레드
        </p>
      )}
      <p>
        메모리가 부족하면 resolution 값을 키우고, meshdepth 또는 기판 영역을 줄이세요. 격자를 성기게
        만들면 얇은 막과 접합의 정확도가 떨어질 수 있습니다.
      </p>
      <div class="actions">
        <Btn class="primary" onClick={goInit}>
          기판 설정 보기
        </Btn>
      </div>
    </div>
  )
}
export const mbText = (mb) =>
  mb === null ? '추정 불가' : mb > 99999 ? '>99,999 MB' : mb.toLocaleString() + ' MB'
export function Review({ result, apply, close, ratio }) {
  const report = useMemo(() => calibrated(parseDeck(result.code), ratio), [result, ratio])
  return (
    <>
      <p class="note">{result.notice}</p>
      <h3>
        {result.name} · 추정 {mbText(report.mb)} / 500 MB
      </h3>
      {report.warnings.length > 0 && (
        <ul class="warnings">
          {report.warnings.map((x) => (
            <li>{x}</li>
          ))}
        </ul>
      )}
      <pre class="preview">{result.code}</pre>
      <div class="actions">
        <Btn class="outline" onClick={close}>
          취소
        </Btn>
        <Btn class="primary" onClick={() => apply(result)}>
          편집기에 적용
        </Btn>
      </div>
    </>
  )
}
