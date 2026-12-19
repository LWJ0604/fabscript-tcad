import { h } from 'preact'
import { useId } from 'preact/hooks'

export function Logo() {
  return (
    <svg width="34" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M2 21l16 8 16-8v6l-16 8-16-8z" fill="#193ECB" />
      <path d="M2 13l16 8 16-8v6l-16 8-16-8z" fill="#3971FF" />
      <path d="M2 10l16-8 16 8-16 8z" fill="#548BFF" />
      <path d="M18 18l16-8-16-8z" fill="#3162F4" />
      <path d="M18 21l16-8v6l-16 8z" fill="#2351EE" />
    </svg>
  )
}

const palettes = {
  si: ['#e9eff9', '#899bb7', '#97abc8', '#566c91', '#455b7b'],
  deep: ['#c8d5f1', '#7d92b4', '#7e92b2', '#435982', '#334869'],
  oxide: ['#c4f4ff', '#50b8ff', '#68c5ff', '#328be5', '#1975c5'],
  nitride: ['#fedaaa', '#ffa336', '#ffb749', '#f17723', '#d96316'],
  mask: ['#edd8ff', '#b784ff', '#c29bff', '#9760f0', '#7241bd'],
  metal: ['#f4f6ff', '#bac8dc', '#d4daea', '#93a5c2', '#778aa2'],
  poly: ['#adf6d2', '#45cdb2', '#5cddc0', '#1cad9a', '#1f897e'],
  heat: ['#fff6a9', '#ff9c48', '#ffba66', '#ec6945', '#e75738'],
  ink: ['#7abbff', '#4061f5', '#4378ff', '#2450d7', '#173fac'],
}
// Projected slabs share an X/Z cross-section. A gap exposes the side faces.
export function Art({ type, material = '', angle = 90 }) {
  const uid = 'p' + useId().replace(/[^a-z0-9]/gi, '')
  const paint = (c, k = 0) => 'url(#' + uid + c + k + ')'
  const pt = (x, y, back = 0) => [10 + x * 0.74 + 26 * back, 44 + y + x * 0.115 - 16 * back].join(',')
  function slab(y, depth, c = 'si', a = 0, b = 100, taper = 0) {
    const tl = pt(a, y),
      tr = pt(b, y),
      bl = pt(a, y, 1),
      br = pt(b, y, 1)
    const dl = pt(a - taper, y + depth),
      dr = pt(b + taper, y + depth),
      fr = pt(b + taper, y + depth, 1)
    return (
      <g stroke-linejoin="round">
        <polygon points={[tl, tr, dr, dl].join(' ')} fill={paint(c, 1)} />
        <polygon points={[tr, br, fr, dr].join(' ')} fill={palettes[c][4]} />
        <polygon points={[tl, bl, br, tr].join(' ')} fill={paint(c)} />
        <polyline
          points={[tl, tr, br].join(' ')}
          fill="none"
          stroke="#fff"
          opacity=".55"
          stroke-width=".9"
        />
      </g>
    )
  }
  const split = (y, d, c, gap = 18, taper = 0) => (
    <>
      {slab(y, d, c, 0, 50 - gap, taper)}
      {slab(y, d, c, 50 + gap, 100, taper)}
    </>
  )
  const base = slab(3, 13, 'deep')
  const layer =
    {
      nitride: 'nitride',
      poly: 'poly',
      polysilicon: 'poly',
      aluminum: 'metal',
      resist: 'mask',
      silicon: 'si',
    }[material] || 'oxide'
  const arrow = (x, y, length, color = '#ff763a', scale = 1) => (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + scale + ')'}>
      <path d={'M0 0v' + length} stroke={color} stroke-width="3.5" stroke-linecap="round" />
      <path d={'M-5.6 ' + (length - 1) + 'h11.2L0 ' + (length + 6) + 'z'} fill={color} />
    </g>
  )
  const drops = (
    <g fill={paint('oxide', 1)} stroke="#258def" stroke-width=".7">
      {[
        [48, 14, 0.74],
        [62, 6, 1.04],
        [76, 17, 0.67],
      ].map(([x, y, s]) => (
        <g transform={`translate(${x} ${y}) scale(${s})`}>
          <path d="M0 0Q-2 5 -6 10a7 7 0 1 0 12 0Q2 5 0 0Z" />
          <path d="M-3 11q-3 4 0 6" stroke="#fff" fill="none" stroke-linecap="round" stroke-width="2" />
        </g>
      ))}
    </g>
  )
  const waves = (
    <g stroke="#f87e3c" stroke-width="3" fill="none" stroke-linecap="round">
      {[44, 59, 74].map((x) => (
        <path d={`M${x} 27c-7-8 8-10 1-19`} />
      ))}
    </g>
  )
  function content() {
    switch (type) {
      case 'poly':
        return (
          <>
            {base}
            {slab(-7, 10, 'poly')}
            {[25, 39, 53, 67, 81].map((x, i) => (
              <path d={`M${x} ${i % 2 ? 13 : 20}l5-3 5 3v6l-5 3-5-3Z`} fill="#17b495" stroke="#83eed6" />
            ))}
          </>
        )
      case 'ingot':
      case 'slice':
        return (
          <g transform="rotate(-20 60 40)">
            <path d="M14 23l11-6h48v43H25l-11-7-8-5V28z" fill={paint('deep', 1)} />
            <path d="M17 28l9-5h46v8H26l-9 3z" fill="#e2ecff" opacity=".55" />
            <ellipse cx="73" cy="38.5" rx="14" ry="21.5" fill={paint('si')} stroke="#5e7597" />
            {type === 'slice' ? (
              <>
                {[86, 97, 108].map((x) => (
                  <ellipse
                    cx={x}
                    cy="39"
                    rx="7"
                    ry="22"
                    fill={paint('si')}
                    stroke="#536895"
                    stroke-width="1.6"
                  />
                ))}
                <path d="M68 5v57" stroke="#fe7e41" stroke-width="3" stroke-dasharray="5 2" />
              </>
            ) : (
              <path d="M38 17v43M52 17v43" stroke="#c2dcff" opacity=".65" />
            )}
          </g>
        )
      case 'clean':
        return (
          <>
            {base}
            {slab(-3, 6, 'si')}
            {[25, 43, 61, 79, 97].map((x) => (
              <path
                d={`M60 15L${x} ${x * 0.13 + 32}`}
                stroke="#27b8fd"
                stroke-width="2.8"
                stroke-dasharray="3 4"
              />
            ))}
            <path d="M50 4h20v9l7 5H43l7-5Z" fill={paint('deep', 1)} />
          </>
        )
      case 'expose':
        return (
          <>
            {base}
            {slab(-4, 7, 'mask')}
            <path d="M50 4H74L69 42H42Z" fill="#ffe78b" opacity=".85" />
            {[47, 56, 65].map((x) => arrow(x, 6, 30, '#ffab14', 0.92))}
            {split(-22, 4, 'deep', 18)}
          </>
        )
      case 'develop':
        return (
          <>
            {base}
            {split(-6, 9, 'mask')}
            {drops}
            <path d="M48 44h21" stroke="#25a8ff" stroke-width="3" stroke-dasharray="3 2" />
          </>
        )
      case 'resist':
        return (
          <>
            {base}
            {slab(-2, 5, 'mask')}
            <ellipse cx="60" cy="39" rx="31" ry="9" fill="#a35cfa" />
            <path d="M57 2h9v15l-5 7-4-7Z" fill={paint('deep', 1)} />
            <path d="M61 21V38" stroke="#a35cfa" stroke-width="4" />
            <path d="M21 28Q3 40 26 43" stroke="#8358d4" stroke-width="2" fill="none" />
            <path d="M22 38l9 5-9 4Z" fill="#8358d4" />
          </>
        )
      case 'epi':
        return (
          <>
            {base}
            {[0, 1, 2].map((k) => slab(-3 - k * 5, 5, 'poly'))}
            {[40, 60, 80].map((x) => (
              <g transform={`translate(${x} 24) rotate(180)`}>{arrow(0, 0, 12, '#1caf8b', 0.8)}</g>
            ))}
          </>
        )
      case 'rie':
        return (
          <>
            {slab(11, 6, 'deep')}
            {split(0, 11, 'si')}
            {split(-5, 5, 'mask')}
            {[46, 60, 74].map((x) => arrow(x, 19, 17, '#b641ed', 0.9))}
            <path
              d="M16 12Q22 1 28 12T40 12T52 12T64 12T76 12T88 12T100 12"
              stroke="#c847ff"
              stroke-width="3"
              fill="none"
            />
          </>
        )
      case 'rta':
        return (
          <>
            {base}
            {slab(-5, 8, 'heat')}
            {[28, 48, 68, 88].map((x) => (
              <g>
                <rect x={x - 7} y="7" width="15" height="8" rx="3" fill="#ff8642" />
                <path d={`M${x} 18l-5 13h10Z`} fill="#ffbf37" />
              </g>
            ))}
          </>
        )
      case 'metal':
        return (
          <>
            {base}
            {slab(-1, 4, 'oxide')}
            {[0, 36, 72].map((x) => slab(-11, 10, 'nitride', x, x + 20))}
            <path d="M76 4L59 19h10l-6 11 20-17H73Z" fill="#ff9a27" />
          </>
        )
      case 'cvd':
        return (
          <>
            {base}
            {slab(-3, 6, 'oxide')}
            {[24, 49, 74].map((x, i) => (
              <g transform={`translate(${x} ${i === 1 ? 8 : 17})`}>
                <circle r="6" fill="#489af3" />
                <circle cx="9" cy="-3" r="4" fill="#fd8052" />
                <circle cx="3" cy="8" r="4" fill="#16c59a" />
              </g>
            ))}
          </>
        )
      case 'ald':
        return (
          <>
            {base}
            {slab(-1, 4, 'poly')}
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <g>
                <circle cx={20 + i * 10} cy={37 + i} r="4.6" fill="#10948e" />
                <circle cx={25 + i * 10} cy={29 + i} r="4.6" fill="#65d7c4" />
                <circle cx={30 + i * 10} cy={20 + i} r="4.6" fill="#4486f7" />
              </g>
            ))}
          </>
        )
      case 'test':
        return (
          <>
            {base}
            {slab(-4, 7, 'ink')}
            {[0, 1, 2].map((i) => (
              <g transform={`translate(${i * 20} ${i * 3})`}>
                <path d="M27 34l18 3-4 7-18-3Z" fill="#ffcc63" />
                <path d="M66 2L41 20 33 37" stroke="#758fb9" stroke-width="4" fill="none" />
                <path d="M38 27L33 38" stroke="#ff9d18" stroke-width="3" />
              </g>
            ))}
          </>
        )
      case 'dice':
        return (
          <>
            {[0, 1, 2, 3].map((i) => slab(3, 10, 'ink', i * 26, i * 26 + 21))}
            <path d="M25 32l80 13" stroke="white" stroke-width="4" />
            <circle
              cx="64"
              cy="23"
              r="20"
              fill={paint('si')}
              stroke="#869abc"
              stroke-width="3"
              stroke-dasharray="4 1"
            />
            <circle cx="64" cy="23" r="6" fill="#455a7e" />
          </>
        )
      case 'bond':
        return (
          <>
            {base}
            {slab(-5, 8, 'ink', 26, 74)}
            {[0, 8, 16].map((i) => (
              <g
                transform={`translate(${i} ${-i * 0.53})`}
                stroke="#f6ae33"
                stroke-width="2.7"
                fill="none"
              >
                <path d="M20 43Q16 9 39 35M65 40Q88 10 85 52" />
              </g>
            ))}
          </>
        )
      case 'package':
        return (
          <>
            {slab(1, 11, 'poly')}
            {slab(-15, 15, 'deep', 12, 88)}
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <g transform={`translate(${24 + i * 9} ${i * 1.5})`}>
                <path d="M0 43v14l-4 5" stroke="#ffb023" stroke-width="4" fill="none" />
              </g>
            ))}
            <circle cx="45" cy="25" r="3" fill="#eff3fb" />
          </>
        )
      case 'wafer':
        return (
          <g transform="rotate(-8 60 40)">
            <ellipse cx="59" cy="48" rx="49" ry="20.8" fill={paint('deep', 1)} />
            <path d="M10 48v-8h98v8" fill={paint('deep', 1)} />
            <ellipse
              cx="59"
              cy="41"
              rx="49"
              ry="20.8"
              fill={paint('si')}
              stroke="#9eafcc"
              stroke-width="1"
            />
            <g clip-path={'url(#' + uid + 'wafer)'} stroke="#f7faff" stroke-width=".9" opacity=".8">
              {Array.from({ length: 14 }, (_, i) => (
                <>
                  <path d={`M${-34 + i * 12} 15l107 52`} />
                  <path d={`M${18 + i * 12} 14l-104 52`} />
                </>
              ))}
              <path d="M57 16L27 63h17l29-47z" fill="white" opacity=".28" stroke="none" />
            </g>
            <ellipse cx="59" cy="41" rx="48.6" ry="20.4" fill="none" stroke="#fff" opacity=".67" />
          </g>
        )
      case 'grid':
        return (
          <>
            {base}
            {slab(-4, 7, 'si')}
            <g fill="none" stroke="#4c75d2">
              {[0, 20, 40, 60, 80, 100].map((x) => (
                <polyline points={[pt(x, -4, 1), pt(x, -4), pt(x, 16)].join(' ')} />
              ))}
              {[0.33, 0.66].map((z) => (
                <polyline points={[pt(0, -4, z), pt(100, -4, z)].join(' ')} />
              ))}
            </g>
          </>
        )
      case 'mask':
        return (
          <>
            {slab(-8, 5, 'deep')}
            {split(-16, 8, 'mask')}
            <path d="M44 6h35M44 2v9M79 2v9" stroke="#9671ef" stroke-width="2" />
          </>
        )
      case 'pattern':
        return (
          <>
            {base}
            {split(-4, 7, layer)}
            {[39, 50, 61, 72].map((x) => (
              <path
                d={`M${x + 6} 11l-4 25`}
                stroke="#ffba38"
                stroke-width="2.5"
                stroke-dasharray="4 2"
              />
            ))}
            {split(-19, 4, 'mask', 17)}
          </>
        )
      case 'dry':
      case 'otherEtch':
      case 'output': {
        const taper = Math.max(0, Math.min(8, (90 - (Number(angle) || 90)) * 0.7))
        return (
          <>
            {slab(10, 7, 'deep')}
            {split(-2, 12, 'si', 18, taper)}
            {type === 'dry' && split(-8, 6, 'oxide')}
            {type === 'output' ? (
              <g>
                <circle cx="81" cy="23" r="15.5" fill="#10b58a" stroke="white" stroke-width="2.8" />
                <path
                  d="M74 23l5 5 9-10"
                  stroke="white"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="3.5"
                  fill="none"
                />
              </g>
            ) : (
              <>
                {arrow(50, 9, 20, '#ff683f')}
                {arrow(60, 5, 26, '#ff683f')}
                {arrow(70, 9, 18, '#ff683f')}
              </>
            )}
          </>
        )
      }
      case 'wet':
        return (
          <>
            {slab(13, 4, 'deep')}
            {split(0, 13, 'si', 19)}
            <path
              d="M32.94 47.56Q32 60 47 62Q62 64 61.06 51.93L61.06 64.93L32.94 60.56Z"
              fill={paint('si', 1)}
            />
            {split(-3, 3, 'oxide', 23)}
            <path
              d="M12 35q6 6 12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0"
              fill="none"
              stroke="#268cff"
              stroke-width="2.6"
              stroke-linecap="round"
            />
            {drops}
          </>
        )
      case 'steam':
      case 'heat':
      case 'anneal':
        return (
          <>
            {base}
            {slab(-3, 6, 'heat')}
            {type !== 'anneal' && slab(-6, 3, 'oxide')}
            {type === 'steam' ? drops : waves}
          </>
        )
      case 'strip':
        return (
          <>
            {base}
            {slab(-3, 6, 'si')}
            {split(-14, 5, layer)}
            <g transform="rotate(180 60 17)">{arrow(60, 9, 17, '#9261ec')}</g>
          </>
        )
      case 'nimplant':
      case 'implant':
        return (
          <>
            {base}
            {slab(-4, 7, 'si')}
            {[36, 52, 68, 84].map((x, i) => (
              <g transform={`translate(${x} ${i * 2})`}>
                {arrow(0, 6, 20, type === 'nimplant' ? '#08ac98' : '#8450f7', 0.85)}
                {[32, 39, 47].map((y, j) => (
                  <circle
                    cx={(j % 2) * 4}
                    cy={y}
                    r="2.3"
                    fill={type === 'nimplant' ? '#08ac98' : '#8b56f4'}
                  />
                ))}
              </g>
            ))}
          </>
        )
      case 'vars':
        return (
          <>
            {base}
            {slab(-3, 6, 'ink')}
            <text x="60" y="27" font-weight="700" font-size="24" fill="#4876ee" text-anchor="middle">
              {'{ x }'}
            </text>
          </>
        )
      case 'plane':
        return (
          <>
            {base}
            {slab(-4, 7, 'oxide')}
            <path d="M21 23v9a39 12 0 0 0 78 0v-9" fill={paint('nitride', 1)} />
            <ellipse cx="60" cy="24" rx="39" ry="12.5" fill={paint('metal')} stroke="#7187a8" />
            <path d="M48 4v18a12 4 0 0 0 24 0V4" fill={paint('deep', 1)} />
            <ellipse cx="60" cy="4" rx="12" ry="3.5" fill="#9fb4d1" />
            <path d="M88 9q24 10 4 17" stroke="#417bff" stroke-width="3" fill="none" />
            <path d="M94 21l-9 7 12 2Z" fill="#417bff" />
          </>
        )
      default:
        return (
          <>
            {base}
            {slab(-6, 9, layer)}
            {type === 'direction' ? (
              [34, 51, 68, 85].map((x) => arrow(x, 8, 14, '#4c94fb', 0.8))
            ) : (
              <g>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => (
                  <circle
                    cx={26 + k * 8}
                    cy={16 + (k % 3) * 5 - k / 2}
                    r={2 + (k % 2) * 0.7}
                    fill={palettes[layer][3]}
                    opacity={0.5 + 0.25 * (k % 3)}
                  />
                ))}
                {[0, 1, 2, 3, 4].map((i) => (
                  <circle cx={32 + i * 13} cy={31 + (i % 3) * 4} r="2" fill={palettes[layer][3]} />
                ))}
              </g>
            )}
          </>
        )
    }
  }
  return (
    <svg class="art" viewBox="0 0 120 80" aria-hidden="true">
      <defs>
        {Object.entries(palettes).flatMap(([c, colors]) =>
          [0, 1].map((k) => (
            <linearGradient id={uid + c + k} x2="85%" y2="65%">
              <stop stop-color={colors[2 * k]} />
              <stop offset="1" stop-color={colors[2 * k + 1]} />
            </linearGradient>
          ))
        )}
        <clipPath id={uid + 'wafer'}>
          <ellipse cx="59" cy="41" rx="48" ry="20" />
        </clipPath>
      </defs>
      {content()}
    </svg>
  )
}
