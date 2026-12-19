import { h } from 'preact'
import { useLayoutEffect, useRef, useState, useMemo } from 'preact/hooks'
import { Btn, I, pad } from './controls.jsx'
import { names, palette, section } from './geometry.js'
import { val } from './deck.js'
export const fmt = (n) => String(+n.toFixed(3))
const rgb = palette.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))
function raster(b) {
  const canvas = document.createElement('canvas')
  const { w, h, pixels } = b
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d'),
    img = ctx.createImageData(w, h)
  for (let i = 0; i < pixels.length; i++) {
    const id = pixels[i]
    if (!id) continue
    const facet = i >= w && id !== pixels[i - w] ? 0.82 : 1.09 - 0.16 * (i / pixels.length)
    for (let k = 0; k < 3; k++) img.data[i * 4 + k] = facet * rgb[id][k]
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}
function draw(canvas, b, image, dark, zoom) {
  const W = canvas.clientWidth,
    H = canvas.clientHeight,
    dpr = Math.min(window.devicePixelRatio || 1, 3)
  if (W < 70 || H < 70) return
  canvas.width = W * dpr
  canvas.height = H * dpr
  const c = canvas.getContext('2d')
  c.scale(dpr, dpr)
  const { left, width, gas, depth, pitch, w, h, zero, pixels } = b
  const top = pixels.findIndex(Boolean)
  const zMin = Math.max(
    -gas,
    Math.min(-width * 0.12, (Math.floor(top / w) - zero) * pitch - width * 0.075)
  )
  const zMax = depth / zoom,
    range = zMax - zMin
  const scale = Math.min((W - 57) / width, (H - 54) / range)
  const x0 = (W + 23 - scale * width) / 2,
    y0 = (H - 8 - scale * range) / 2
  const x1 = x0 + scale * width,
    y1 = y0 + scale * range
  const ox = x0 - left * scale,
    oy = y0 - zMin * scale
  const line = (a, b, x, y, color, thick = 1) => {
    c.strokeStyle = color
    c.lineWidth = thick
    c.beginPath()
    c.moveTo(a, b)
    c.lineTo(x, y)
    c.stroke()
  }
  c.font = '11px Inter, sans-serif'
  c.fillStyle = dark ? '#b5c6de' : '#60728f'
  const grid = dark ? '#34465c' : '#d9e5f0'
  const step = (distance) => {
    const pow = 10 ** Math.floor(Math.log10(distance))
    return [1, 2, 2.5, 5, 10].find((n) => pow * n >= distance) * pow
  }
  const dz = step(34 / scale),
    dx = step(46 / scale)
  c.textBaseline = 'middle'
  c.textAlign = 'right'
  for (let i = 0; i < 40; i++) {
    const z = (Math.ceil(zMin / dz) + i) * dz
    if (z > zMax + 1e-8) break
    const y = oy + z * scale
    line(x0, y, x1, y, grid)
    c.fillText(fmt(z), x0 - 6, y)
  }
  c.textAlign = 'center'
  for (let i = 0; i < 40; i++) {
    const x = (Math.ceil(left / dx) + i) * dx
    if (x > left + width + 1e-8) break
    const xp = ox + x * scale
    line(xp, y0, xp, y1, grid)
    c.fillText(fmt(x), xp, y1 + 13)
  }
  c.textAlign = 'left'
  c.fillText('Z ↓', x0 - 26, y0 - 11)
  c.textAlign = 'right'
  c.fillText('X →  (µm)', x1, y0 - 11)
  c.save()
  c.beginPath()
  c.rect(x0, y0, x1 - x0, y1 - y0)
  c.clip()
  c.drawImage(image, x0, oy - zero * pitch * scale, width * scale, h * pitch * scale)
  c.globalAlpha = 0.13
  for (let i = 1; i < 10; i++)
    line(x0 + ((x1 - x0) * i) / 10, y0, x0 + ((x1 - x0) * i) / 10, y1, 'white')
  c.globalAlpha = 1
  c.setLineDash([4, 4])
  line(x0, oy, x1, oy, '#33567790')
  c.restore()
  c.strokeStyle = dark ? '#526684' : '#b1c4dc'
  c.strokeRect(x0, y0, x1 - x0, y1 - y0)
  return { ox, oy, scale, x0, x1, y0, y1 }
}
export function Profile({ board: b, dark, zoom }) {
  const canvas = useRef(),
    mapping = useRef(),
    [cursor, setCursor] = useState(null)
  useLayoutEffect(() => {
    if (!b) return
    const image = raster(b),
      el = canvas.current
    const render = () => (mapping.current = draw(el, b, image, dark, zoom))
    const ro = new ResizeObserver(render)
    ro.observe(el)
    render()
    setCursor(null)
    return () => ro.disconnect()
  }, [b, dark, zoom])
  const ids = useMemo(() => (b ? [...new Set(b.pixels)].filter(Boolean).sort((a, b) => a - b) : []), [b])
  if (!b) return <div class="muted center">기판 초기화 후 단면이 표시됩니다.</div>
  function probe(e) {
    const m = mapping.current
    if (!m) return
    const { left, top } = canvas.current.getBoundingClientRect()
    const u = e.clientX - left,
      v = e.clientY - top
    if (u < m.x0 || u > m.x1 || v < m.y0 || v > m.y1) return setCursor(null)
    const x = (u - m.ox) / m.scale,
      z = (v - m.oy) / m.scale
    const ix = Math.min(b.w - 1, Math.floor(((x - b.left) * b.w) / b.width)),
      iz = Math.floor(z / b.pitch + b.zero)
    setCursor({
      u,
      v,
      text: 'X ' + fmt(x) + '  ·  Z ' + fmt(z) + ' µm  ·  ' + (names[b.pixels[iz * b.w + ix]] || '기체'),
    })
  }
  return (
    <div class="profile">
      <div class="chart">
        <canvas
          ref={canvas}
          aria-label="X-Z 공정 단면"
          onPointerMove={probe}
          onPointerLeave={() => setCursor(null)}
        />
        {cursor && (
          <>
            <div class="hair vertical" style={{ left: cursor.u }} />
            <div class="hair horizontal" style={{ top: cursor.v }} />
            <div class="probe">{cursor.text}</div>
          </>
        )}
      </div>
      <div class="keycolors">
        {ids.map((id) => (
          <span>
            <i style={{ background: palette[id] }} />
            {names[id]}
          </span>
        ))}
        {ids.length === 0 && '표시할 재료 없음'}
      </div>
    </div>
  )
}
export function CrossSection({ steps, index, dark, expand, check, large = false }) {
  const [mode, set] = useState('after'),
    [zoom, magnify] = useState(1)
  const at = mode === 'all' ? steps.length - 1 : mode === 'before' ? index - 1 : index
  const active = steps[at],
    output = useMemo(() => section(steps, at), [steps, at])
  const compare = useMemo(() => (large ? section(steps, index - 1) : null), [large, steps, index])
  const thickness = val(active, 'thickness')
  return (
    <section class={'panel cross' + (large ? ' large' : '')}>
      <div class="panelbar">
        <h2>
          <I name="ScanLine" size={19} />
          실시간 단면
        </h2>
        <div class="right">
          <Btn
            icon={zoom === 1 ? 'ZoomIn' : 'ZoomOut'}
            size={17}
            label={zoom === 1 ? '표면 확대' : '전체 깊이'}
            onClick={() => magnify(zoom === 1 ? 3 : 1)}
          />
          {!large && <Btn icon="Maximize2" size={16} label="단면 비교 및 확대" onClick={expand} />}
        </div>
      </div>
      {!large ? (
        <div class="seg modes">
          {[
            ['before', '공정 전'],
            ['after', '공정 후'],
            ['all', '최종'],
          ].map(([key, label]) => (
            <button aria-pressed={mode === key} onClick={() => set(key)}>
              {label}
            </button>
          ))}
        </div>
      ) : null}
      <div class="profiles">
        {large && (
          <div>
            <strong>공정 전</strong>
            <Profile board={compare.board} dark={dark} zoom={zoom} />
          </div>
        )}
        <div>
          {large && <strong>공정 후</strong>}
          <Profile board={output.board} dark={dark} zoom={zoom} />
        </div>
      </div>
      <div class="view-info">
        <div>
          {active ? (
            <>
              <b>
                {pad(at + 1)} · {active.title}
              </b>
              {active.disabled ? '비활성' : thickness ? thickness + ' µm' : active.first + '행'}
            </>
          ) : (
            <b>초기 상태</b>
          )}
        </div>
        {output.warnings.length ? (
          <button class="issue-link" onClick={check}>
            {output.warnings.at(-1).msg}
          </button>
        ) : (
          <small>형상 근사 · 농도와 산화량은 개략 표시</small>
        )}
      </div>
    </section>
  )
}
