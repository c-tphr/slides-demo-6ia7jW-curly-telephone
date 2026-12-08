import { useId } from 'react'
import type { SheetData } from './model'
import { colLetter } from './model'

const fills: Record<string, string> = {
  title: '#21566d',
  section: '#cfe6e9',
  header: '#dce9f1',
  total: '#cee6e1',
  green: '#cfe7d8',
  amber: '#fae6ac',
  red: '#f2cfcb',
  footnote: '#eff4f5',
  stamp: '#f8e8e4',
}

export function SheetMiniature({ sheet: s }: { sheet: SheetData }) {
  const id = useId().replace(/:/g, '')
  const width = 480,
    height = 191,
    count = s.colWidths.length
  const cw = (width - 22) / count
  const rh = s.kind === 'form' ? 12 : 15
  const chart = s.kind === 'dashboard' ? s.charts[0] : undefined
  return (
    <svg className="sheet-mini" viewBox={'0 0 ' + width + ' ' + height} aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <rect x="0" y="0" width={width} height={height} rx="3" />
        </clipPath>
      </defs>
      <g clipPath={'url(#' + id + ')'}>
        <rect width={width} height={height} fill="#fff" />
        <rect
          width={width}
          height="27"
          fill={s.kind === 'form' ? '#29685d' : s.kind === 'dashboard' ? '#365872' : '#205761'}
        />
        <text x="12" y="18" fill="#fff" fontSize="12" fontWeight="600">
          {s.nameZh}
        </text>
        <rect y="27" width={width} height="12" fill="#edf2f3" />
        {s.colWidths.map((_, i) => (
          <text
            key={i}
            x={22 + cw * i + cw / 2}
            y="36"
            textAnchor="middle"
            fontSize="7"
            fill="#647e82"
          >
            {colLetter(i)}
          </text>
        ))}
        {s.cells
          .filter((c) => c.row < 12)
          .map((c) => {
            const x = 22 + c.col * cw,
              y = 39 + c.row * rh,
              w = cw * (c.colSpan ?? 1),
              h = rh * (c.rowSpan ?? 1)
            return (
              <g key={c.id}>
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  fill={fills[c.fill ?? c.role ?? ''] ?? '#fff'}
                  stroke="#cedbdf"
                  strokeWidth=".65"
                />
                <text
                  x={x + 3}
                  y={y + rh * 0.7}
                  fontSize={s.kind === 'form' ? 7.5 : 8}
                  fill={c.role === 'title' ? '#fff' : '#294550'}
                >
                  {c.zhText.slice(0, Math.max(3, Math.floor(w / 8)))}
                </text>
              </g>
            )
          })}
        {Array.from({ length: 12 }, (_, i) => (
          <text
            key={i}
            x="11"
            y={39 + rh * i + rh * 0.7}
            textAnchor="middle"
            fontSize="7"
            fill="#75868d"
          >
            {i + 1}
          </text>
        ))}
        {chart && (
          <g transform="translate(36,121)">
            <text y="6" fontSize="7" fill="#3a5365">
              {chart.title[0]}
            </text>
            {chart.values.map((value, i) => {
              const height = (52 * value) / Math.max(...chart.values)
              return (
                <rect
                  key={i}
                  x={20 + 78 * i}
                  y={65 - height}
                  height={height}
                  width="35"
                  fill="#72aaa5"
                />
              )
            })}
            {chart.second && (
              <polyline
                points={chart.second.values
                  .map(
                    (value, i, values) =>
                      37 + 78 * i + ',' + (65 - (42 * value) / Math.max(...values))
                  )
                  .join(' ')}
                fill="none"
                stroke="#bb7a4c"
                strokeWidth="3"
              />
            )}
          </g>
        )}
      </g>
    </svg>
  )
}
