/**
 * Own line drawings for the subject tiles (viewBox 320 × 180): a truss for Statik, a flask for Chemie,
 * a crystal lattice for Werkstofftechnik … Subjects without a drawing get stacked flash cards.
 */

/** a full circle as a path, so all dots of a drawing fit into one path */
const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`

const dots = (points: [number, number][], r: number) => points.map(([x, y]) => dot(x, y, r)).join('')

interface Drawing {
  /** strokes */
  line: string
  /** filled dots (joints, atoms …) */
  fill: string
}

const DRAWINGS: Record<string, Drawing> = {
  statik: {
    line: 'M40 125L70 70L100 125L130 70L160 125L190 70L220 125L250 70L280 125M40 125H280M70 70H250M40 125L30 143H50ZM280 125L270 141H290ZM266 148H294M24 147H56M130 18V58M121 47L130 60L139 47',
    fill: dots(
      [
        [40, 125],
        [100, 125],
        [160, 125],
        [220, 125],
        [280, 125],
        [70, 70],
        [130, 70],
        [190, 70],
        [250, 70],
      ],
      4.5,
    ),
  },
  chemie: {
    line:
      'M142 28H178M148 28V76L108 146Q103 156 114 156H206Q217 156 212 146L172 76V28M122 122H198M262 42L286 56L286 84L262 98L238 84L238 56Z' +
      dot(262, 70, 13) +
      'M40 62L72 84L60 120',
    fill: dot(150, 138, 5) + dot(170, 130, 3.5) + dot(186, 142, 6) + dot(40, 62, 7) + dot(72, 84, 9) + dot(60, 120, 6),
  },
  werkstofftechnik: {
    line: 'M100 62H184V146H100ZM144 32H228V116H144ZM100 62L144 32M184 62L228 32M184 146L228 116M100 146L144 116',
    fill:
      dots(
        [
          [100, 62],
          [184, 62],
          [184, 146],
          [100, 146],
          [144, 32],
          [228, 32],
          [228, 116],
          [144, 116],
        ],
        6,
      ) + dot(164, 89, 10),
  },
  konstruktion: {
    line:
      'M50 58H150V142H50ZM176 58H226V142H176ZM176 80H226M176 120H226M100 72V128M72 100H128M50 160H150M50 154V166M150 154V166M58 156L50 160L58 164M142 156L150 160L142 164M250 58V142M244 58H256M244 142H256' +
      dot(100, 100, 22),
    fill: dot(100, 100, 3),
  },
  bwl: {
    line: 'M40 152H290M40 152V28M66 152V112H90V152M106 152V94H130V152M146 152V102H170V152M186 152V74H210V152M226 152V58H250V152M58 124L118 82L158 94L198 60L262 34M250 30L264 33L257 45',
    fill: dot(58, 124, 4.5) + dot(118, 82, 4.5) + dot(158, 94, 4.5) + dot(198, 60, 4.5),
  },
  mathe: {
    line: 'M40 150H290M50 160V22M44 32L50 20L56 32M280 144L292 150L280 156M50 128C90 128 105 40 150 40S215 128 272 58M180 150V66M210 150V96M240 150V98M96 22L204 58',
    fill: dot(150, 40, 5) + dot(272, 58, 5),
  },
}

/** stacked flash cards with a tick, for subjects added later */
const GENERIC: Drawing = {
  line: 'M86 56H206V150H86ZM110 40H230V134M134 24H254V118M118 104L140 126L176 82',
  fill: '',
}

export function SubjectArt({
  subjectId,
  className,
  strokeWidth = 3,
}: {
  subjectId: string
  className?: string
  strokeWidth?: number
}) {
  const drawing = DRAWINGS[subjectId] ?? GENERIC
  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true" className={className}>
      <path
        d={drawing.line}
        fill="none"
        stroke="#fff"
        strokeOpacity={0.82}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {drawing.fill && <path d={drawing.fill} fill="#fff" fillOpacity={0.9} />}
    </svg>
  )
}

/** elongated hexagon like the answer fields of the Millionär game */
const hex = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y}L${x + h * 0.7} ${y - h}H${x + w - h * 0.7}L${x + w} ${y}L${x + w - h * 0.7} ${y + h}H${x + h * 0.7}Z`

/** Golden answer fields of the Millionär (viewBox 640 × 410), one of them chosen. */
export function MillionaireArt({ className }: { className?: string }) {
  const frames = [
    hex(70, 110, 500, 34),
    hex(70, 214, 230, 26),
    hex(340, 214, 230, 26),
    hex(70, 290, 230, 26),
    'M0 110H70M570 110H640M0 214H70M300 214H340M570 214H640M0 290H70M300 290H340M570 290H640',
  ].join('')
  return (
    <svg viewBox="0 0 640 410" aria-hidden="true" className={className}>
      <path d={frames} fill="none" stroke="#f5c542" strokeOpacity={0.55} strokeWidth={2.5} strokeLinejoin="round" />
      <path d={hex(340, 290, 230, 26)} fill="#f5c542" />
    </svg>
  )
}
