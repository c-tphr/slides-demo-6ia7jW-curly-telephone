import { useId } from 'react'
import type { DeckData } from '../model'

export function SlidesMark() {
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
export function CoverArt({
  theme,
  printed = false,
}: {
  theme: DeckData['theme']
  printed?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const isGreen = theme === 'strategy',
    isClay = theme === 'operations'
  const ink = printed ? 'var(--cover-ink)' : isGreen ? '#3a6351' : isClay ? '#955e42' : '#62649a'
  const light = printed ? 'var(--print-dark)' : isGreen ? '#d0dbc4' : isClay ? '#ebc6a3' : '#d2cee6'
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
              <path
                d={`M${x} ${y}l21-10 24 8-21 11Z`}
                fill={printed ? 'var(--print-light)' : '#f5d9b9'}
              />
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
            <circle r="28" fill={printed ? 'var(--print-dark)' : '#c1bddb'} />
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
              <circle
                cx={x}
                cy={y}
                r={i === 0 ? 7 : 5}
                fill={printed ? 'var(--print-light)' : '#e8e5f0'}
              />
              <circle cx={x} cy={y} r="2" fill={ink} />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
