import { h, render } from 'preact'
import { useState, useRef, useMemo, useEffect, useLayoutEffect } from 'preact/hooks'
import { examples, blank } from './examples.js'
import { Flow } from './flow.jsx'
import { sequence } from './sequence.js'
import { CrossSection } from './section.jsx'
import { diagnose, logChecks } from './checks.js'
import { calibration, calibrated } from './budget.js'
import { Validation, Sweep, Budget } from './tools.jsx'
import { catalog } from './catalog.js'
import { parseDeck } from './deck.js'
import { generate, providers } from './generate.js'
import { Btn, I, Params } from './controls.jsx'
import ndlLogo from './branding/ndl.svg'
import kuLogo from './branding/korea-university.svg'
import { Editor } from './editor.jsx'
import { Modal, AddStep, Library, Settings, Review, mbText } from './dialogs.jsx'
import './style.css'
import './studio.css'
import { Tutorial, ViewTabs, tutorialId } from './tutorial.jsx'
import './tutorial.css'

function App() {
  const [topic, setTopic] = useState(tutorialId)
  const [guideIcon, chooseGuideIcon] = useState('dry')
  const lastTopic = useRef('start'),
    editorScroll = useRef(0),
    readingScroll = useRef(0)
  function openView(id) {
    if (id === topic) return
    location.hash = id ? 'tutorial/' + id : 'editor'
  }
  useEffect(() => {
    function navigate() {
      const next = tutorialId()
      if (next && !topic) editorScroll.current = window.scrollY
      if (!next && topic) readingScroll.current = window.scrollY
      if (next && next !== lastTopic.current) readingScroll.current = 0
      setTopic(next)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [topic])
  useLayoutEffect(() => {
    if (topic) {
      lastTopic.current = topic
      expand(false)
      window.scrollTo(0, readingScroll.current)
    } else {
      editor.current?.measure()
      window.scrollTo(0, editorScroll.current)
    }
  }, [topic])
  const [file, setFile] = useState(examples[0]),
    [code, setCode] = useState(file.code),
    [saved, setSaved] = useState(file.code)
  const [idx, setIdx] = useState(file.selected),
    [modal, show] = useState(''),
    [config, configure] = useState(null)
  const [dark, theme] = useState(false),
    [expanded, expand] = useState(false),
    [status, setStatus] = useState({ line: 1, col: 1 })
  const [prompt, ask] = useState(''),
    [busy, loading] = useState(false),
    [context, attach] = useState(false)
  const [pending, setPending] = useState(false),
    [result, preview] = useState(null),
    [snack, say] = useState(''),
    [copied, tick] = useState(false)
  const [action, confirmAction] = useState(null)
  const [baseline, resetBase] = useState(() => parseDeck(file.code).steps)
  const editor = useRef(),
    input = useRef(),
    timer = useRef(),
    request = useRef(),
    promptRef = useRef()
  const deck = useMemo(() => parseDeck(code), [code]),
    steps = deck.steps
  const [samples, setSamples] = useState([]),
    [log, setLog] = useState(''),
    [experiment, storeExperiment] = useState(null)
  const returnCheck = useRef(false)
  const ratio = calibration(samples)
  const report = useMemo(() => calibrated(deck, ratio), [deck, ratio])
  const issues = useMemo(() => diagnose(code, deck, report), [code, deck, report])
  const marks = useMemo(
    () => [...new Set([...issues, ...logChecks(log, code)].map((x) => x.line).filter(Boolean))],
    [log, issues]
  )
  function apply(next) {
    const decks = parseDeck(next)
    const match = decks.steps.findIndex((s) => s.cmd === step?.cmd && s.text === step?.text)
    const pick = match === -1 ? Math.max(0, Math.min(index, decks.steps.length - 1)) : match
    edit({ from: 0, to: code.length, insert: next })
    resetBase(decks.steps)
    setIdx(pick)
    editor.current.reveal(decks.steps[pick])
    setLog('')
    close()
    toast('변경을 적용했습니다. 편집기에서 실행 취소할 수 있습니다.')
  }
  function jump(line) {
    close()
    const pos = code
      .split('\n')
      .slice(0, line - 1)
      .reduce((sum, l) => sum + l.length + 1, 0)
    const i = steps.findIndex((s) => s.first <= line && s.last >= line)
    if (i !== -1) setIdx(i)
    editor.current.reveal({ start: pos })
  }
  const index = Math.min(idx, Math.max(0, steps.length - 1)),
    step = steps[index]
  const isDirty = saved !== code
  const close = () => show('')
  const toast = (msg) => {
    clearTimeout(timer.current)
    say(msg)
    timer.current = setTimeout(() => say(''), 4000)
  }
  useEffect(() => {
    const guard = (e) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const esc = (e) => {
      if (e.key === 'Escape' && !modal) expand(false)
    }
    window.addEventListener('beforeunload', guard)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('beforeunload', guard)
      window.removeEventListener('keydown', esc)
    }
  }, [isDirty, modal])
  useEffect(() => {
    editor.current?.measure()
  }, [expanded])
  function confirm(title, message, label, accept) {
    confirmAction({ title, message, label, accept })
    show('confirm')
  }
  function choose(i) {
    if (!steps[i]) return
    setIdx(i)
    editor.current.reveal(steps[i])
  }
  function follow(line, text) {
    const items = (text === code ? deck : parseDeck(text)).steps
    if (text !== code && items.length !== steps.length) resetBase(items)
    let i = items.findIndex((x) => x.first <= line && x.last >= line)
    if (i === -1) i = items.findIndex((x) => x.first === line + 1)
    if (i !== -1) setIdx(i)
    else if (idx >= items.length) setIdx(Math.max(0, items.length - 1))
  }
  const edit = (changes) => editor.current.edit(changes)
  useEffect(() => {
    editor.current?.reveal(steps[file.selected])
  }, [file.id])
  function load(ex, force = false) {
    if (isDirty && !force)
      return confirm(
        '현재 코드를 바꿀까요?',
        '저장하지 않은 내용이 있습니다. 새 코드를 적용하면 현재 편집 내용이 교체됩니다.',
        '교체하기',
        () => load(ex, true)
      )
    if (topic) {
      editorScroll.current = 0
      openView('')
    }
    setLog('')
    setFile(ex)
    setSaved(ex === result ? '' : ex.code)
    setIdx(ex.selected)
    resetBase(parseDeck(ex.code).steps)
    editor.current.load(ex.code)
    if (ex.selected > 0) editor.current.reveal(parseDeck(ex.code).steps[ex.selected])
    if (ex === result) ask('')
    close()
    toast(ex.name + ' 코드를 불러왔습니다.')
  }
  async function upload(e) {
    const f = e.target.files?.[0]
    if (!f) return
    e.target.value = ''
    if (f.size > 512000) return toast('500 KB 이하의 텍스트 덱 파일을 선택하세요.')
    try {
      const text = (await f.text()).replace(/\r\n?/g, '\n')
      if (text.includes('\0')) throw Error()
      const id = f.name.replace(/\.[^.]+$/, '')
      load({ id, name: id, selected: 0, code: text })
    } catch {
      toast('텍스트 형식의 덱 파일을 읽지 못했습니다.')
    }
  }
  function save() {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' })
    const a = document.createElement('a')
    a.download = file.id + '.in'
    a.href = URL.createObjectURL(blob)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    setSaved(code)
    toast(a.download + ' 다운로드를 요청했습니다.')
  }
  async function copy() {
    try {
      try {
        await navigator.clipboard.writeText(code)
      } catch {
        const area = document.createElement('textarea')
        area.value = code
        area.style.position = 'fixed'
        area.style.opacity = 0
        document.body.append(area)
        try {
          area.select()
          if (!document.execCommand('copy')) throw Error()
        } finally {
          area.remove()
        }
      }
      tick(true)
      setTimeout(() => tick(false), 1900)
      toast('전체 코드를 복사했습니다.')
    } catch {
      editor.current.focus()
      toast('클립보드 접근이 제한되었습니다. 편집기에서 Ctrl+A, Ctrl+C를 누르세요.')
    }
  }
  function operate(kind, target, at = index) {
    const update = sequence(code, steps, at, kind, target)
    if (!update) return
    const { change, order, next, text } = update
    const items = parseDeck(text).steps
    resetBase(order.map((old, i) => (old < 0 ? items[i] : baseline[old] || steps[old])))
    edit(change)
    setIdx(next)
    editor.current.reveal(items[next])
  }
  function add(item, position) {
    operate('insert', item, index + (step && position !== 'before' ? 1 : 0))
    close()
  }
  function remove() {
    confirm('공정 단계를 삭제할까요?', step.title + ' 명령과 연결된 주석을 삭제합니다.', '삭제', () => {
      operate('remove')
      close()
    })
  }
  function settings() {
    returnCheck.current = false
    setPending(false)
    show('api')
  }
  async function run(cfg = config) {
    if (busy) return
    if (!prompt.trim()) {
      promptRef.current.focus()
      toast('만들 공정이나 바꾸고 싶은 조건을 입력하세요.')
      return
    }
    if (!cfg) {
      returnCheck.current = false
      setPending(true)
      show('api')
      return
    }
    const ctl = new AbortController()
    request.current = ctl
    loading(true)
    const t = setTimeout(() => ctl.abort('timeout'), 90000)
    try {
      const ex = await generate(
        cfg,
        prompt,
        context && cfg.provider !== 'offline' ? code : null,
        ctl.signal
      )
      preview(ex)
      show('review')
    } catch (err) {
      toast(
        ctl.signal.aborted
          ? ctl.signal.reason === 'timeout'
            ? '90초 안에 응답이 없었습니다.'
            : '생성을 중지했습니다.'
          : err instanceof TypeError
            ? '연결 실패 · API 주소와 CORS 설정을 확인하거나 PC 실행 파일을 사용하세요.'
            : err.message
      )
    } finally {
      clearTimeout(t)
      loading(false)
      request.current = null
    }
  }
  const modalProps = { close }
  return (
    <div class={'app' + (dark ? ' dark' : '') + (expanded ? ' expanded' : '')}>
      <header class={topic ? 'reading' : ''}>
        <div class="brand brand-lockup">
          <img class="brand-ndl" src={ndlLogo} alt="NDL Nano Device Lab" />
          <img class="brand-ku" src={kuLogo} alt="고려대학교" />
        </div>
        <span class="rule" />
        <span class="product">Victory Process</span>
        <ViewTabs reading={!!topic} select={(guide) => openView(guide ? lastTopic.current : '')} />
        <div class="nav">
          <Btn
            icon="Layers"
            label="예제 불러오기"
            class="outline examples"
            onClick={() => show('library')}
          >
            예제 불러오기
            <I name="ChevronDown" size={15} />
          </Btn>
          <Btn icon="KeyRound" label="API 설정" class="bare api" onClick={settings}>
            {config ? <span class="active-dot" /> : null}API 설정
          </Btn>
          <span class="rule" />
          <Btn
            icon={dark ? 'Sun' : 'Moon'}
            label={dark ? '라이트 모드' : '다크 모드'}
            onClick={() => theme(!dark)}
          />
        </div>
      </header>
      <main role="tabpanel" id="editor-view" aria-labelledby="editor-tab" hidden={!!topic}>
        <div class="project">
          <div class="title">
            <h1>{file.name}</h1>
            <Btn icon="Pencil" size={16} label="이름 변경" onClick={() => show('name')} />
            {report.dim && <span class="dimension">{report.dim}D</span>}
          </div>
          <div class="fileactions">
            <Btn
              icon={marks.length ? 'TriangleAlert' : 'ListChecks'}
              class={'outline validate' + (marks.length ? ' has-issues' : '')}
              onClick={() => show('check')}
            >
              코드 검사{marks.length > 0 && <b>{marks.length}</b>}
            </Btn>
            <Btn icon="FlaskConical" class="outline doe" onClick={() => show('doe')}>
              실험 설계
            </Btn>
            <Btn icon="MemoryStick" class="outline optimize" onClick={() => show('memory')}>
              메모리 최적화
            </Btn>
            <span class="rule" />

            <Btn class="bare" icon="FilePlus2" onClick={() => load(blank())}>
              새 파일
            </Btn>
            <Btn class="outline" icon="FolderOpen" onClick={() => input.current.click()}>
              열기
            </Btn>
            <input hidden ref={input} type="file" accept=".txt,.in,.inp,.deck,.cmd" onChange={upload} />
            <Btn class="primary" icon="Download" onClick={save}>
              .in 저장
            </Btn>
          </div>
        </div>
        <Flow operate={operate} steps={steps} index={index} choose={choose} add={() => show('add')} />
        <div class="workspace">
          <section class="editor">
            <div class="panelbar">
              <div class="filename">
                <I name="FileCode2" size={18} />
                <span>{file.id}.in</span>
                {isDirty && <i aria-label="수정됨" />}
              </div>
              <div class="editor-actions right">
                <Btn
                  label="실행 취소"
                  icon="Undo2"
                  disabled={!status.undo}
                  onClick={() => editor.current.undo()}
                />
                <Btn
                  label="다시 실행"
                  icon="Redo2"
                  disabled={!status.redo}
                  onClick={() => editor.current.redo()}
                />
                <span class="rule" />
                <Btn class="copy" icon={copied ? 'Check' : 'Copy'} size={16} onClick={copy}>
                  {copied ? '복사됨' : '복사'}
                </Btn>
                <Btn
                  label={expanded ? '편집기 축소' : '편집기 확대'}
                  icon={expanded ? 'Minimize2' : 'Maximize2'}
                  size={17}
                  onClick={() => expand(!expanded)}
                />
              </div>
            </div>
            <Editor
              api={editor}
              marks={marks}
              code={code}
              step={step}
              onChange={setCode}
              onCursor={follow}
              onSave={save}
              onStatus={setStatus}
            />
            <div class="status">
              <button
                class={'memory' + (report.warnings.length ? ' warn' : '')}
                title="메모리 추정 근거 및 코드 점검"
                onClick={() => show('memory')}
              >
                <I name={report.warnings.length ? 'TriangleAlert' : 'MemoryStick'} size={17} />
                <span>예상 메모리</span>
                <span class="meter">
                  <i style={{ width: Math.min(100, (report.mb ?? 0) / 5) + '%' }} />
                </span>
                <b>{mbText(report.mb)}</b> / 500 MB <I name="Info" size={13} />
              </button>
              <span class="right">
                Ln {status.line}, Col {status.col}
              </span>
              <span>UTF-8</span>
            </div>
          </section>
          <CrossSection
            steps={steps}
            index={index}
            dark={dark}
            expand={() => show('compare')}
            check={() => show('check')}
          />
          <Params
            step={step}
            index={index}
            total={steps.length}
            edit={edit}
            choose={choose}
            remove={remove}
            canReset={!!step && !step.disabled && baseline[index]?.cmd === step.cmd}
            reset={() => {
              edit({ from: step.start, to: step.end, insert: baseline[index].text })
              toast('선택한 단계를 초기화했습니다.')
            }}
          />
        </div>
        <form
          class="composer panel"
          onSubmit={(e) => {
            e.preventDefault()
            run()
          }}
        >
          <I name="Sparkles" size={22} class="spark" />
          <input
            ref={promptRef}
            aria-label="공정 요청"
            value={prompt}
            onInput={(e) => ask(e.target.value)}
            disabled={busy}
            placeholder="원하는 공정을 입력하세요. 예) 실리콘 기판에 산화막 100 nm 증착 후 건식 식각"
            maxLength={4000}
          />
          <Btn
            class="attach"
            icon={context ? 'Check' : 'Paperclip'}
            title={
              config?.provider === 'offline'
                ? '현재 코드 첨부에는 API 연결이 필요합니다.'
                : context
                  ? '현재 코드 첨부 해제'
                  : '현재 코드도 API에 전송'
            }
            aria-pressed={context}
            disabled={busy || config?.provider === 'offline'}
            onClick={() => attach(!context)}
          >
            {context ? '첨부됨' : '코드 첨부'}
          </Btn>
          {busy ? (
            <Btn class="primary" icon="Square" onClick={() => request.current?.abort()}>
              중지
            </Btn>
          ) : (
            <button class="primary" type="submit">
              코드 생성
              <I name="ArrowUpRight" size={18} />
            </button>
          )}
        </form>
        <footer>
          <span>
            <span class="dot" />
            nanoHUB · Silvaco TCAD
          </span>
          <button onClick={settings}>
            {config ? providers[config.provider][0] + ' · ' + (config.model || '사용 중') : 'API 미설정'}
          </button>
        </footer>
      </main>
      <section role="tabpanel" id="tutorial-view" aria-labelledby="tutorial-tab" hidden={!topic}>
        {topic && (
          <Tutorial
            id={topic}
            navigate={openView}
            load={load}
            dark={dark}
            icon={guideIcon}
            select={chooseGuideIcon}
          />
        )}
      </section>
      {snack && (
        <div role="status" class="snack">
          {snack}
        </div>
      )}
      {modal === 'compare' && (
        <Modal {...modalProps} wide title="공정 전후 비교">
          <CrossSection steps={steps} index={index} dark={dark} large check={() => show('check')} />
        </Modal>
      )}
      {modal === 'library' && (
        <Modal {...modalProps} title="예제 불러오기" wide>
          <Library onPick={load} />
        </Modal>
      )}
      {modal === 'add' && (
        <Modal {...modalProps} title={'공정 도감 · ' + catalog.length + '종'} wide>
          <AddStep onPick={add} step={step} />
        </Modal>
      )}
      {modal === 'api' && (
        <Modal {...modalProps} title="API 설정">
          <Settings
            config={config}
            promptPending={pending}
            save={(cfg) => {
              configure(cfg)
              if (cfg?.provider === 'offline') attach(false)
              if (returnCheck.current) {
                returnCheck.current = false
                show('check')
                return
              }
              close()
              if (pending && cfg) run(cfg)
              else toast(cfg ? '설정을 현재 창에 적용했습니다.' : '설정을 해제했습니다.')
            }}
          />
        </Modal>
      )}
      {modal === 'check' && (
        <Modal {...modalProps} wide title="코드 검사 및 오류 수정">
          <Validation
            {...{ code, deck, log, setLog, issues, apply, config, jump, ratio }}
            settings={() => {
              returnCheck.current = true
              setPending(false)
              show('api')
            }}
          />
        </Modal>
      )}
      {modal === 'doe' && (
        <Modal {...modalProps} wide title="실험 설계 · 파라미터 스윕">
          <Sweep {...{ code, deck, index, file, ratio }} state={experiment} store={storeExperiment} />
        </Modal>
      )}
      {modal === 'memory' && (
        <Modal {...modalProps} wide title="메모리 최적화">
          <Budget
            {...{ code, apply, samples, setSamples }}
            report={report}
            adjust={(change) => {
              edit(change)
              close()
              choose(steps.findIndex((s) => s.cmd === 'init'))
              toast('격자 간격을 조정했습니다.')
            }}
            goInit={() => {
              close()
              choose(steps.findIndex((s) => s.cmd === 'init'))
            }}
          />
        </Modal>
      )}
      {modal === 'review' && (
        <Modal {...modalProps} title="생성 코드 검토" wide>
          <Review ratio={ratio} result={result} apply={load} close={close} />
        </Modal>
      )}
      {modal === 'confirm' && (
        <Modal {...modalProps} title={action.title}>
          <p>{action.message}</p>
          <div class="actions">
            <Btn class="outline" onClick={close}>
              취소
            </Btn>
            <Btn class="primary" onClick={action.accept}>
              {action.label}
            </Btn>
          </div>
        </Modal>
      )}
      {modal === 'name' && (
        <Modal {...modalProps} title="이름 변경">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const { name, id } = Object.fromEntries(new FormData(e.target))
              if (name.trim() && id.trim()) {
                setFile({ ...file, name: name.trim(), id: id.trim() })
                close()
              }
            }}
          >
            <label>
              공정 이름
              <input name="name" autoFocus required defaultValue={file.name} maxLength={55} />
            </label>
            <label>
              파일명 (.in 제외)
              <input
                name="id"
                required
                defaultValue={file.id}
                maxLength={80}
                pattern="[a-zA-Z0-9가-힣_ .\-]+"
                title="한글, 영문, 숫자, 공백, 마침표, 밑줄, 하이픈만 입력하세요."
              />
            </label>
            <div class="actions">
              <button type="submit" class="primary">
                적용
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
render(<App />, document.getElementById('root'))
const desktopToken = document.querySelector('meta[name="desktop-token"]')?.content
if (desktopToken) {
  const pulse = () =>
    fetch('/alive', { method: 'POST', headers: { 'X-VP-Token': desktopToken } }).catch(() => {})
  pulse()
  setInterval(pulse, 20000)
}
