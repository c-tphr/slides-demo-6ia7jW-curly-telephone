import { useId } from 'react'
import type { DeckData } from '../model'

export function FolioMark() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx="9" fill="#243e32" />
      <path
        d="m8 15 12-7 12 7-12 7Zm0 6 12 7 12-7m-24 6 12 7 12-7"
        stroke="#e2eed9"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  )
}
export function StudioArt() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 460 210" aria-hidden="true" className="studio-art">
      <defs>
        <pattern id={id + 'dots'} width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".85" fill="#b6c7a3" opacity=".5" />
        </pattern>
        <pattern
          id={id + 'hatch'}
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(21)"
        >
          <path d="M0 0v4" fill="none" stroke="#95ab85" strokeWidth="1.5" />
        </pattern>
        <linearGradient id={id + 'card'} x2="1" y2="1">
          <stop stopColor="#435e4d" />
          <stop offset="1" stopColor="#294838" />
        </linearGradient>
      </defs>
      <rect width="460" height="210" fill={'url(#' + id + 'dots)'} />
      <g stroke="#b5c7a4" strokeWidth=".8" fill="none" opacity=".45">
        <path
          d="m-20 198 354-192m-209 225L467 46M51 35l320 160M160-14 325 68M0 158 310-6"
          strokeDasharray="4 5"
        />
        <path d="m9 116 4 2m-2-5v8m421-48 6 3m-3-6v9m-66 108 7 3m-3-6v9" />
      </g>
      <g transform="translate(208 74) matrix(1 .25 -.73 .56 0 0)" stroke="#a1b093">
        <rect x="3" y="28" width="169" height="118" rx="4" fill="#3a5040" />
        <rect x="3" y="18" width="169" height="118" rx="4" fill={'url(#' + id + 'hatch)'} />
        <rect x="3" y="9" width="169" height="118" rx="4" fill="#3c5342" />
      </g>
      <g transform="translate(229 53) matrix(1 .25 -.73 .56 0 0)">
        <rect width="169" height="118" rx="4" fill="#cfdbb2" stroke="#edf2d5" strokeWidth="1.5" />
        <path d="M0 18h169M12 9h21m4 0h5" stroke="#637b5b" strokeWidth="2" />
        <text x="16" y="86" fill="#2d4d39" fontSize="66" fontFamily="Georgia,serif">
          Aa
        </text>
        <path
          d="M105 49h46m-46 10h46m-46 10h31m-31 10h37M17 102h52"
          stroke="#738966"
          strokeWidth="3"
        />
      </g>
      <g transform="translate(100 40) matrix(1 .25 -.73 .56 0 0)">
        <rect x="0" y="7" width="152" height="109" rx="4" fill="#243d32" stroke="#a7bb99" />
        <rect
          width="152"
          height="109"
          rx="4"
          fill={'url(#' + id + 'card)'}
          stroke="#cedaba"
          strokeWidth="1.4"
        />
        <path d="M0 17h152M11 9h23" stroke="#acbf9e" />
        <text x="14" y="79" fill="#d9e7c4" fontSize="55" fontFamily="Noto Serif CJK SC,serif">
          文
        </text>
        <path
          d="M82 41h52m-52 10h39m-39 10h52m-52 10h32M15 94h55"
          stroke="#aabf9f"
          strokeWidth="3"
        />
      </g>
      <g fill="none" stroke="#d4deb6" strokeWidth="1.2">
        <path d="m148 151 24 6q7 2 14-2l27-15m-9 0 9 0-2 7" />
      </g>
    </svg>
  )
}

export function CoverArt({ theme }: { theme: DeckData['theme'] }) {
  const id = useId().replace(/:/g, '')
  const isGreen = theme === 'strategy',
    isClay = theme === 'operations'
  const ink = isGreen ? '#3a6351' : isClay ? '#955e42' : '#62649a'
  const light = isGreen ? '#d0dbc4' : isClay ? '#ebc6a3' : '#d2cee6'
  return (
    <svg viewBox="0 0 208 148" className="cover-art" aria-hidden="true" fill="none">
      <defs>
        <pattern id={id + 'grid'} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r=".75" fill={ink} opacity=".46" />
        </pattern>
        <pattern id={id + 'hatch'} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="m-2 2 4-4m-2 6 4-4m-2 6 4-4" stroke={ink} strokeWidth=".8" opacity=".65" />
        </pattern>
      </defs>
      <rect x="20" y="0" width="188" height="148" fill={'url(#' + id + 'grid)'} />
      {isGreen ? (
        <g stroke={ink} strokeLinejoin="round">
          <path d="m9 119 66 25 122-59m-182 42 108-54 71 24m-152 39 124-61" opacity=".28" />
          {[0, 1, 2, 3].map((i) => {
            const x = 30 + i * 35,
              y = 119 - i * 12,
              h = 24 + i * 15
            return (
              <g key={i}>
                <path d={`M${x} ${y}v-${h}l17 -8 16 6v${h}l-17 8Z`} fill={light} />
                <path d={`M${x} ${y - h}l16 6 17-8m-17 8v${h}`} />
                <path d={`M${x + 16} ${y + 6}v-${h}l17-8v${h}Z`} fill={'url(#' + id + 'hatch)'} />
              </g>
            )
          })}
        </g>
      ) : isClay ? (
        <g stroke={ink} strokeLinejoin="round">
          <path d="m17 118 78 23 102-56m-163 47L160 65m-85 79 124-67" opacity=".35" />
          {[
            [107, 88],
            [66, 102],
            [108, 53],
            [151, 72],
            [66, 67],
            [108, 18],
          ].map(([x, y], i) => (
            <g key={i}>
              <path d={`M${x} ${y}l21-10 24 8-21 11Z`} fill="#f5d9b9" />
              <path d={`M${x} ${y}l24 9v24l-24-9Z`} fill={light} />
              <path d={`M${x + 24} ${y + 9}l21-11v24l-21 11Z`} fill={light} />
              <path d={`M${x + 24} ${y + 9}l21-11v24l-21 11Z`} fill={'url(#' + id + 'hatch)'} />
            </g>
          ))}
        </g>
      ) : (
        <g stroke={ink}>
          <g transform="translate(116 76) rotate(-23)">
            <ellipse rx="86" ry="32" />
            <ellipse rx="81" ry="32" transform="rotate(63)" />
            <ellipse rx="78" ry="31" transform="rotate(-58)" />
            <circle r="28" fill="#c1bddb" />
            <circle r="24" fill={'url(#' + id + 'hatch)'} />
            <ellipse rx="13" ry="24" transform="rotate(-18)" />
            <ellipse rx="24" ry="9" transform="rotate(-18)" />
          </g>
          {[
            [43, 101],
            [123, 18],
            [175, 97],
            [95, 130],
            [147, 50],
          ].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={i === 0 ? 7 : 5} fill="#e8e5f0" />
              <circle cx={x} cy={y} r="2" fill={ink} />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
