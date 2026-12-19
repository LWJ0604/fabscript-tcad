import { h } from 'preact'
import { useRef, useState, useEffect } from 'preact/hooks'
import { Art } from './art.jsx'
import { Btn, I, pad, Select } from './controls.jsx'
import { catalog } from './catalog.js'
import { val } from './deck.js'
export function Flow({ steps, index, choose, add, operate }) {
  const [palette, toggle] = useState(false),
    [group, setGroup] = useState('전체')
  const [drop, aim] = useState(null),
    drag = useRef(null),
    strip = useRef()
  const active = steps[index]
  useEffect(() => {
    const focus = () => {
      const parent = strip.current,
        el = parent.querySelector('.chosen')
      if (!el) return
      const x = el.getBoundingClientRect(),
        b = parent.getBoundingClientRect()
      if (x.left < b.left || x.right > b.right)
        parent.scrollLeft += x.left - b.left - (b.width - x.width) / 2
    }
    focus()
    window.addEventListener('resize', focus)
    return () => window.removeEventListener('resize', focus)
  }, [index, steps.length])
  const start = (e, payload) => {
    drag.current = payload
    e.dataTransfer.effectAllowed = payload.item ? 'copy' : 'move'
    e.dataTransfer.setData('application/x-fabscript', 'stage')
  }
  function clear() {
    drag.current = null
    aim(null)
  }
  function locate(e, finish) {
    if (!drag.current) return
    e.preventDefault()
    const { item, from } = drag.current
    const region = strip.current.getBoundingClientRect()
    if (!finish && e.clientX > region.right - 25) strip.current.scrollLeft += 12
    if (!finish && e.clientX < region.left + 25) strip.current.scrollLeft -= 12
    const elements = Array.from(strip.current.querySelectorAll('.stage'))
    const centers = elements.map((el) => {
      const r = el.getBoundingClientRect()
      return (r.left + r.right) / 2
    })
    const dest = centers.filter((x) => x < e.clientX).length
    const insert = dest
    let to = dest - (from < dest ? 1 : 0)
    const stage = e.target.closest('.stage')
    if (stage) to = +stage.dataset.idx
    if (!finish) {
      e.dataTransfer.dropEffect = item ? 'copy' : 'move'
      const gap = item ? insert : to + (from < to ? 1 : 0)
      aim(gap)
    } else {
      if (item) operate('insert', item, insert)
      else if (from !== to) operate('move', to, from)
      clear()
    }
  }
  return (
    <section class="panel flow">
      <div class="flowhead">
        <h2>
          <I name="Layers" size={19} />
          공정 흐름
        </h2>
        <span class="count">{steps.length}단계</span>
        <span class="drag-hint">그림을 끌어 순서 변경</span>
        <div class="quick right">
          <Btn
            icon="ChevronLeft"
            label="단계 왼쪽으로 이동"
            size={16}
            disabled={!index}
            onClick={() => operate('move', index - 1)}
          />
          <Btn
            icon="ChevronRight"
            label="단계 오른쪽으로 이동"
            size={16}
            disabled={index >= steps.length - 1}
            onClick={() => operate('move', index + 1)}
          />
          <Btn
            icon="CopyPlus"
            label="단계 복제"
            size={16}
            disabled={!active}
            onClick={() => operate('clone')}
          />
          <Btn
            icon={active?.disabled ? 'EyeOff' : 'Eye'}
            label={active?.disabled ? '단계 활성화' : '단계 비활성화'}
            size={16}
            disabled={!active}
            onClick={() => operate('toggle')}
          />
          <span class="rule" />
          <Btn
            icon="LayoutGrid"
            class="palette-toggle"
            size={15}
            aria-pressed={palette}
            onClick={() => toggle(!palette)}
          >
            팔레트
          </Btn>
          <Btn class="link" icon="Plus" size={16} onClick={add}>
            공정 도감에서 추가
          </Btn>
        </div>
      </div>
      {palette && (
        <div class="palette">
          <Select
            options={Object.fromEntries(
              ['전체', ...new Set(catalog.map((c) => c.group))].map((x) => [x, x])
            )}
            label="공정 팔레트 분류"
            value={group}
            onInput={setGroup}
          />
          <div>
            {catalog
              .filter((x) => group === '전체' || x.group === group)
              .map((item) => (
                <button
                  draggable="true"
                  onDragStart={(e) => start(e, { item })}
                  onDragEnd={clear}
                  title="흐름으로 끌거나 클릭하여 선택한 단계 뒤에 삽입"
                  onClick={() => operate('insert', item, active ? index + 1 : 0)}
                >
                  <Art type={item.icon} material={item.icon === 'direction' ? 'aluminum' : item.icon} />
                  {item.title}
                </button>
              ))}
          </div>
        </div>
      )}
      <div
        class="strip"
        ref={strip}
        onDragOver={(e) => locate(e, false)}
        onDrop={(e) => locate(e, true)}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) aim(null)
        }}
      >
        <div class="track">
          {!steps.length ? (
            <button class="empty" onClick={add}>
              공정 그림을 끌어 놓거나 코드를 붙여넣으세요.
            </button>
          ) : (
            steps.map((s, i) => (
              <>
                {i > 0 && (
                  <span class="join">
                    <I name="ArrowRight" size={21} />
                  </span>
                )}
                <button
                  draggable="true"
                  data-idx={i}
                  onDragStart={(e) => start(e, { from: i })}
                  onDragEnd={clear}
                  class={
                    'stage' +
                    (i === index ? ' chosen' : '') +
                    (s.disabled ? ' paused' : '') +
                    (drop === i ? ' insert-left' : '') +
                    (i === steps.length - 1 && drop === steps.length ? ' insert-right' : '')
                  }
                  onClick={() => choose(i)}
                  aria-pressed={i === index}
                  title={s.en + ' · ' + s.first + '행 · 드래그 또는 Alt + ← / →'}
                  onKeyDown={(e) => {
                    if (e.altKey && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
                      e.preventDefault()
                      const to = i + (e.key === 'ArrowLeft' ? -1 : 1)
                      if (steps[to]) {
                        operate('move', to, i)
                        strip.current.querySelectorAll('.stage')[to].focus()
                      }
                    }
                  }}
                >
                  <I class="grip" name={s.disabled ? 'EyeOff' : 'GripVertical'} size={15} />
                  <Art
                    type={s.icon}
                    material={val(s, 'material').toLowerCase()}
                    angle={val(s, 'angle', '90')}
                  />
                  <span class="stage-label">
                    <span>{pad(i + 1)}</span>
                    {s.title}
                  </span>
                </button>
              </>
            ))
          )}
        </div>
      </div>
    </section>
  )
}
