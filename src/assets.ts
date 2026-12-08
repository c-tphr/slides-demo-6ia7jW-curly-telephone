import type { Asset } from './model'
const font = 'system-ui, PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif'
const text = (
  x: number,
  y: number,
  value: string,
  size = 20,
  color = '#31433a',
  align = 'start',
  bold = false
) =>
  `<text x="${x}" y="${y}" text-anchor="${align}" font-family="${font}" font-size="${size}" fill="${color}" font-weight="${bold ? '650' : '450'}">${value}</text>`
const rect = (x: number, y: number, w: number, h: number, color: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`
const line = (x1: number, y1: number, x2: number, y2: number, color = '#c5cfc6') =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${color}" stroke-width="2" fill="none"/>`
function revenue() {
  let s = text(22, 28, '2025 年 · 华东区季度净收入（百万元）', 19, undefined, undefined, true)
  for (const [i, v] of [0, 20, 40, 60].entries())
    s +=
      line(62, 212 - i * 50, 755, 212 - i * 50) +
      text(48, 218 - i * 50, String(v), 15, '#617365', 'end')
  ;[36, 40, 46, 58].forEach((v, i) => {
    const x = 120 + i * 172
    s +=
      rect(x, 212 - v * 2.5, 64, v * 2.5, i === 3 ? '#285640' : '#8caf92', 3) +
      text(x + 32, 204 - v * 2.5, '' + v, 18, '#365c45', 'middle', true) +
      text(x + 32, 240, ['一季度', '二季度', '三季度', '四季度'][i], 18, '#48594f', 'middle')
  })
  return s
}
function risk() {
  const stages = ['监测', '分级', '处置', '复盘']
  let s = text(25, 35, '风险事件闭环', 22, '#70442f', undefined, true)
  stages.forEach((label, i) => {
    const x = 33 + i * 193
    s +=
      rect(x, 85, 139, 74, i % 2 ? '#e9d7bd' : '#f3e2cd', 6) +
      text(x + 69, 131, label, 26, '#65432d', 'middle', true)
    if (i < 3)
      s +=
        line(x + 144, 121, x + 182, 121, '#9d795c') +
        `<path d="m${x + 174} 114 8 7-8 7" stroke="#9d795c" stroke-width="2" fill="none"/>`
  })
  return (
    s +
    '<path d="M681 170v28H102v-28m-7 8 7-8 7 8" fill="none" stroke="#9d795c" stroke-width="3" stroke-dasharray="6 4"/>' +
    text(392, 227, '处置结果回写规则库', 18, '#705340', 'middle')
  )
}
function flow() {
  let s = text(24, 32, '多代理服务路由', 21, '#534c75', undefined, true)
  s +=
    '<g fill="none" stroke="#777298" stroke-width="3"><path d="M146 136h45m132 0h43m137 0 67-56h49m-116 56 67 48h49"/></g>'
  const nodes: [
    [number, number, string],
    [number, number, string],
    [number, number, string],
    [number, number, string],
  ] = [
    [22, 106, '识别意图'],
    [191, 106, '检索知识'],
    [620, 48, '自动答复'],
    [620, 153, '人工复核'],
  ]
  for (const [x, y, label] of nodes)
    s +=
      rect(x, y, 135, 59, '#e4e1f0', 7) + text(x + 67, y + 37, label, 20, '#4d456b', 'middle', true)
  return (
    s +
    '<path d="m437 76 84 60-84 60-84-60Z" fill="#ccc7e4"/>' +
    text(437, 142, '置信度?', 19, '#4d456b', 'middle', true) +
    text(565, 67, '高', 17, '#655974') +
    text(565, 206, '低', 17, '#655974')
  )
}
function metrics() {
  let s = text(22, 32, '服务指标 · 四周试点结果', 22, '#514b70', undefined, true)
  for (const [i, v] of [92, 84, 71].entries()) {
    const y = 60 + i * 55
    s +=
      text(155, y + 25, ['意图识别', '检索命中', '自助解决'][i], 20, '#584f75', 'end') +
      rect(175, y, 530, 34, '#ebe8f2', 3) +
      rect(175, y, v * 5.3, 34, ['#695e92', '#8b7dad', '#aa9fc2'][i], 3) +
      text(190 + v * 5.3, y + 24, v + '%', 19, '#4c4468')
  }
  return s + text(175, 242, '各项指标独立计算。', 17, '#6c667e')
}
function layers() {
  let s = ''
  const rows = [
    ['交互层', '识别意图 · 原渠道答复'],
    ['编排层', '代理协同 · 低置信度转人工'],
    ['知识层', '索引已审核资料 · 检索答复依据'],
  ]
  rows.forEach(([title, desc], i) => {
    const x = 28 + i * 23,
      y = 24 + i * 67
    s +=
      rect(x, y, 566 - i * 24, 53, ['#d2cee4', '#dfdbea', '#ebe8f0'][i], 5) +
      text(x + 16, y + 34, title, 21, '#4c436a', 'start', true) +
      text(x + 130, y + 33, desc, 18, '#5d566e')
  })
  return (
    s +
    rect(612, 23, 144, 188, '#e3dfeb', 5) +
    text(684, 92, '审计决策', 18, '#594c71', 'middle', true) +
    text(684, 130, '反馈迭代', 18, '#594c71', 'middle') +
    text(684, 155, '知识库', 18, '#594c71', 'middle')
  )
}
const bodies: Record<Asset, () => string> = { revenue, risk, flow, metrics, layers }
export function visualSvg(asset: Asset) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 780 255" width="780" height="255">${rect(0, 0, 780, 255, '#fafaf7', 6)}${bodies[asset]()}</svg>`
}
