// Original, self-contained 2D teaching decks. Lengths are in µm.
const substrate = (atom = 'boron', doping = '1e15', grid = '0.02') =>
  [
    'Silicon substrate',
    'init material=silicon from=0 to=2 depth=1.5 gasheight=1 \\',
    '     resolution=' + grid + ' meshdepth=2 flow.dim=2d_xz at=0 \\',
    '     dopants=' + atom + ' dopingvalues=' + doping,
  ].join('\n')
const film = (m, t, mode = 'conformal') => [
  'Film deposition',
  'deposit ' + mode + ' material=' + m + ' thickness=' + t,
]
const windowX = (m, t, range = '0.7,1.3') => [
  'Pattern opening',
  'etch dry material=' + m + ' thickness=' + t + ' between.x="' + range + '"',
]
const trench = (t, a = 88) => [
  'Trench profile',
  'etch dry material=silicon thickness=' + t + ' angle=' + a,
]
const clean = (m, t) => ['Isotropic removal', 'etch wet material=' + m + ' thickness=' + t]
const strip = (m) => ['Mask removal', 'strip material=' + m]
const implant = (atom, d, e, angle = 7) => [
  'Ion implantation',
  'implant ' + atom + ' dose=' + d + ' energy=' + e + ' tilt=' + angle + ' rotation=0',
]
const anneal = (t, min) => ['Dopant activation', 'diffuse temperature=' + t + ' time=' + min]
const ox = (mode, t, min) => [
  'Thermal oxidation',
  'diffuse ' + mode + ' temperature=' + t + ' time=' + min,
]
const p = substrate(),
  n = substrate('phosphorus', '2e15'),
  fine = substrate('boron', '1e15', '0.0125')
const openOx = [film('oxide', 0.12), windowX('oxide', 0.14)]
const gate = [
  ox('dryo2', 1000, 30),
  film('polysilicon', 0.2),
  windowX('polysilicon', 0.22, '0,0.7'),
  windowX('polysilicon', 0.22, '1.3,2'),
]
const define = (id, name, category, about, selected, init, steps) => {
  const [label, ...initLines] = init.split('\n')
  const blocks = [
    [label, initLines.join('\n')],
    ...steps,
    ['Structure output', 'export structure="' + id + '.str"'],
  ]
  const code =
    'go victoryprocess simflags="-P 1"\n\n' +
    blocks.map(([title, cmd]) => '# ' + title + '\n' + cmd).join('\n\n') +
    '\nquit\n'
  return { id, name, category, about, selected, code }
}
export const blank = () => define('untitled', '새 공정', '기본', '', 0, p, [])
export const examples = [
  define(
    'silicon_trench',
    '실리콘 트렌치 식각',
    '식각',
    '산화막 개구 · 실리콘 건식 식각 · 습식 세정',
    3,
    p,
    [...openOx, trench(0.5), clean('oxide', 0.15)]
  ),
  define('oxide_window', '산화막 윈도우 식각', '식각', 'SiO₂ 막에 폭 0.8 µm의 개구 형성', 2, p, [
    film('oxide', 0.2),
    windowX('oxide', 0.22, '0.6,1.4'),
  ]),
  define('wet_undercut', '산화막 습식 언더컷', '식각', '질화막 아래 산화막의 등방성 제거', 4, fine, [
    film('oxide', 0.15),
    film('nitride', 0.1),
    windowX('nitride', 0.12),
    clean('oxide', 0.2),
    strip('nitride'),
  ]),
  define('tapered_mesa', '경사면 메사 식각', '식각', '양쪽 개구와 80° 측벽을 가진 실리콘 메사', 4, p, [
    film('nitride', 0.12),
    windowX('nitride', 0.14, '0,0.55'),
    windowX('nitride', 0.14, '1.45,2'),
    trench(0.45, 80),
    strip('nitride'),
  ]),
  define(
    'nitride_spacer',
    '질화막 스페이서',
    '식각',
    '폴리 게이트 측벽에 질화막 스페이서 형성',
    6,
    fine,
    [...gate, film('nitride', 0.08), ['Spacer etch-back', 'etch dry material=nitride thickness=0.09']]
  ),
  define('thermal_dry', '건식 열산화', '산화', '산소 분위기에서 실리콘 표면 산화', 1, fine, [
    ox('dryo2', 1050, 45),
  ]),
  define('thermal_wet', '습식 열산화', '산화', '수증기 분위기에서 두꺼운 산화막 성장', 1, p, [
    ox('weto2', 1000, 35),
  ]),
  define('dry_wet_dry', '다단계 열산화', '산화', '건식 · 습식 · 건식 순차 산화', 2, fine, [
    ox('dryo2', 950, 20),
    ox('weto2', 1000, 20),
    ox('dryo2', 1000, 15),
  ]),
  define('locos', '국부 산화 (LOCOS)', '산화', '질화막 마스크로 선택 영역 열산화', 4, fine, [
    ox('dryo2', 1000, 20),
    film('nitride', 0.1),
    windowX('nitride', 0.12, '0.5,1.5'),
    ox('weto2', 1000, 45),
    strip('nitride'),
  ]),
  define('oxide_nitride', '산화막 · 질화막 적층', '증착', '균일한 절연막 두 층을 순차 증착', 2, p, [
    film('oxide', 0.1),
    film('nitride', 0.15),
  ]),
  define('poly_gate', '폴리실리콘 게이트', '증착', '게이트 산화막과 폴리실리콘 패턴', 2, fine, gate),
  define('trench_liner', '트렌치 라이너 증착', '증착', '측벽과 바닥을 감싸는 산화막 증착', 5, p, [
    ...openOx,
    trench(0.6, 90),
    strip('oxide'),
    film('oxide', 0.08),
  ]),
  define('al_contact', '알루미늄 접촉창', '증착', '산화막 개구 후 방향성 금속 증착', 3, p, [
    ...openOx,
    film('aluminum', 0.18, 'directional'),
  ]),
  define('boron_implant', '붕소 이온 주입', '이온 주입', 'n형 기판에 붕소 주입 및 활성화', 1, n, [
    implant('boron', '2e13', 35),
    anneal(950, 15),
  ]),
  define('phosphorus_well', '인 주입과 웰 확산', '이온 주입', 'p형 기판에 인 주입 후 열 확산', 1, p, [
    implant('phosphorus', '5e13', 80),
    anneal(1050, 45),
  ]),
  define('arsenic_shallow', '비소 얕은 접합', '이온 주입', '저에너지 비소 주입과 짧은 열처리', 1, fine, [
    implant('arsenic', '1e15', 25),
    anneal(950, 1),
  ]),
  define('masked_implant', '선택적 붕소 주입', '이온 주입', '산화막 마스크를 이용한 국부 주입', 3, n, [
    film('oxide', 0.3),
    windowX('oxide', 0.32),
    implant('boron', '1e14', 30),
    strip('oxide'),
    anneal(1000, 10),
  ]),
  define(
    'multi_energy',
    '다중 에너지 이온 주입',
    '이온 주입',
    '서로 다른 에너지의 인 주입 프로파일 중첩',
    2,
    p,
    [implant('phosphorus', '1e13', 30), implant('phosphorus', '2e13', 100), anneal(1000, 10)]
  ),
  define(
    'self_aligned',
    '자기 정렬 소스 · 드레인',
    '복합 공정',
    '폴리 게이트를 마스크로 비소 주입',
    5,
    fine,
    [...gate, implant('arsenic', '1e15', 70, 0), anneal(950, 5)]
  ),
  define(
    'photo_transfer',
    '리소그래피 패턴 전사',
    '복합 공정',
    '감광막 도포 · 기하학적 현상 · 산화막 식각',
    3,
    p,
    [
      film('oxide', 0.12),
      film('resist', 0.3),
      [
        'Resist opening',
        'etch dry material=resist thickness=0.32 between.x="0.7,1.3" # @fab:develop Development (geometry)',
      ],
      ['Pattern transfer', 'etch dry material=oxide thickness=0.14'],
      strip('resist'),
    ]
  ),
  define('oxide_cmp', '산화막 CMP 평탄화', '복합 공정', '트렌치 매립 후 기준면 위의 재료 제거', 6, p, [
    ...openOx,
    trench(0.25),
    strip('oxide'),
    film('oxide', 0.36),
    ['Planarization', 'etch above=-0.05'],
  ]),
  define(
    'isolation_fill',
    '트렌치 절연막 충전',
    '복합 공정',
    '얕은 홈 형성 · 라이너 산화 · 산화막 충전',
    6,
    fine,
    [...openOx, trench(0.3, 85), strip('oxide'), ox('dryo2', 1050, 30), film('oxide', 0.36)]
  ),
]
