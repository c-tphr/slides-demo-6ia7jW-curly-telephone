import {
  cellKey,
  colLetter,
  type CellRole,
  type Chart,
  type Fill,
  type GridCell,
  type Pair,
  type Scale,
  type SheetData,
  type WorkbookData,
} from './model'

function sheet(id: string, nameZh: string, nameEn: string, colWidths: number[]): SheetData {
  return {
    id,
    nameZh,
    nameEn,
    colWidths,
    cells: [],
    kind: 'table',
    comments: [],
    charts: [],
    hiddenRows: [],
    hiddenCols: [],
    freezeRows: 1,
    freezeCols: 1,
  }
}
function put(
  s: SheetData,
  row: number,
  col: number,
  zh: string,
  en: string,
  extra: Partial<GridCell> = {}
) {
  const id = cellKey(s.id, row, col)
  s.cells.push({
    id,
    sourceCellId: id,
    coord: colLetter(col) + (row + 1),
    row,
    col,
    zhText: zh,
    enText: en,
    ...extra,
  })
}
function pairs(s: SheetData, row: number, items: Pair[], role: CellRole = 'data', start = 0) {
  items.forEach(([zh, en], i) => put(s, row, start + i, zh, en, { role }))
}
function amount(
  s: SheetData,
  row: number,
  col: number,
  value: number,
  scale: Scale,
  role: CellRole = 'data'
) {
  const text = scale === 'wan_yuan' ? value.toFixed(1) : value.toFixed(2)
  put(s, row, col, text, text, { numeric: value, scale, role, invariant: true })
}
function code(s: SheetData, r: number, c: number, value: string, target = value) {
  put(s, r, c, value, target, { invariant: true })
}
function status(s: SheetData, r: number, c: number, zh: string, en: string, fill: Fill) {
  put(s, r, c, zh, en, { categorical: true, fill })
}
function comment(s: SheetData, r: number, c: number, zhText: string, enText: string) {
  s.comments.push({ cellId: cellKey(s.id, r, c), coord: colLetter(c) + (r + 1), zhText, enText })
}
const budget = sheet(
  'budget',
  '季度预算总表',
  'Quarterly Budget Summary',
  [170, 126, 138, 138, 138, 138, 144, 118, 126, 162]
)
pairs(
  budget,
  0,
  [
    ['部门', 'Department'],
    ['成本中心', 'Cost center'],
    ['一季度预算（万元）', 'Q1 plan (CNY 10,000)'],
    ['一季度实际（万元）', 'Q1 actual (CNY 10,000)'],
    ['二季度预算（万元）', 'Q2 plan (CNY 10,000)'],
    ['二季度实际（万元）', 'Q2 actual (CNY 10,000)'],
    ['累计费用（万元）', 'YTD spend (CNY 10,000)'],
    ['执行率', 'Utilization'],
    ['负责人', 'Owner'],
    ['状态', 'Status'],
  ],
  'header'
)
budget.cells.slice(2, 7).forEach((c) => (c.currencyHeader = 'wan_yuan'))
const departments: Pair[] = [
  ['上海运营', 'Shanghai operations'],
  ['苏州采购', 'Suzhou procurement'],
  ['杭州销售', 'Hangzhou sales'],
  ['南京质控', 'Nanjing quality'],
  ['宁波物流', 'Ningbo logistics'],
  ['合肥工程', 'Hefei engineering'],
  ['无锡制造', 'Wuxi manufacturing'],
  ['嘉兴仓储', 'Jiaxing warehousing'],
  ['常州设备', 'Changzhou equipment'],
  ['温州市场', 'Wenzhou marketing'],
  ['南通实施', 'Nantong delivery'],
  ['金华维修', 'Jinhua maintenance'],
  ['扬州服务', 'Yangzhou services'],
  ['湖州物料', 'Huzhou materials'],
  ['绍兴培训', 'Shaoxing training'],
  ['徐州售后', 'Xuzhou after-sales'],
]
const owners: Pair[] = [
  ['林敏', 'Min Lin'],
  ['陈航', 'Hang Chen'],
  ['赵宁', 'Ning Zhao'],
  ['高悦', 'Yue Gao'],
]
const budgetTotals = [0, 0, 0, 0, 0]
departments.forEach(([zh, en], i) => {
  const r = i + 1
  put(budget, r, 0, zh, en)
  code(budget, r, 1, 'EC-' + (4101 + i), i === 1 ? 'EC-4012' : 'EC-' + (4101 + i))
  const plan = 120 - 5 * i
  const actual = Math.round(plan * (0.87 + (i % 4) * 0.025) * 10) / 10
  const values = [plan, actual, plan + 8, actual + 5, 2 * actual + 5]
  values.forEach((x, n) => {
    amount(budget, r, n + 2, x, 'wan_yuan')
    budgetTotals[n] += x
  })
  code(budget, r, 7, ((100 * values[4]) / (plan * 2 + 8)).toFixed(1) + '%')
  put(budget, r, 8, ...owners[i % 4])
  if (i % 4 === 0 || i === 1)
    status(budget, r, 9, '待审批', i === 4 ? 'Awaiting Review' : 'Pending Approval', 'amber')
  else status(budget, r, 9, '已报销', 'Reimbursed', 'green')
})
const sumRow = departments.length + 1
put(budget, sumRow, 0, '合计', 'Total', { role: 'total', colSpan: 2 })
budgetTotals.forEach((v, i) => amount(budget, sumRow, i + 2, v, 'wan_yuan', 'total'))
put(budget, sumRow, 7, '区域合计', 'Regional total', { role: 'total', colSpan: 3 })
comment(budget, 4, 3, '含质检抽样与复核费用。', 'Includes sampling and follow-up inspection costs.')
comment(
  budget,
  1,
  2,
  '预算含仓储租赁的季节性调整。',
  'The plan includes seasonal adjustments to warehouse rent.'
)
budget.recommend = 'Translate the quarterly spend chart and its labels.'
budget.charts.push({
  id: 'spend',
  sourceRegionId: 'budget_spend',
  strategy: 'chart_to_chart',
  title: ['季度费用趋势', 'Quarterly operating spend'],
  xAxis: ['季度', 'Quarter'],
  yAxis: ['万元', 'CNY 10,000'],
  series: ['实际费用', 'Actual spend'],
  categories: [
    ['一季度', 'Q1'],
    ['二季度', 'Q2'],
    ['三季度', 'Q3'],
    ['四季度', 'Q4'],
  ],
  values: [Number(budgetTotals[1].toFixed(1)), Number(budgetTotals[3].toFixed(1)), 1346.8, 1402.5],
  scale: 'wan_yuan',
})

const claims = sheet(
  'claims',
  '费用报销明细',
  'Expense Claim Details',
  [147, 155, 178, 154, 160, 170]
)
pairs(
  claims,
  0,
  [
    ['单据编号', 'Claim ID'],
    ['申请日期', 'Submitted'],
    ['部门', 'Department'],
    ['金额（元）', 'Amount (CNY)'],
    ['类别', 'Category'],
    ['状态', 'Status'],
  ],
  'header'
)
claims.cells[3].currencyHeader = 'yuan'
for (let i = 0; i < 12; i++) {
  const r = i + 1
  code(claims, r, 0, 'BX-2604-' + String(51 + i).padStart(3, '0'))
  code(claims, r, 1, '2026-04-' + String(i + 2).padStart(2, '0'))
  put(claims, r, 2, ...departments[i])
  amount(claims, r, 3, 1380 + i * 215.6, 'yuan')
  put(
    claims,
    r,
    4,
    ...(
      [
        ['差旅交通', 'Business travel'],
        ['仓储用品', 'Warehouse supplies'],
        ['培训费', 'Training'],
      ] as Pair[]
    )[i % 3]
  )
  if (i % 3 === 0) status(claims, r, 5, '待审批', 'Pending Approval', 'amber')
  else status(claims, r, 5, '已报销', 'Reimbursed', 'green')
}
claims.hiddenRows = [5, 8]
const lookup = sheet('codes', '内部编码对照', 'Internal Code Lookup', [170, 210, 180])
lookup.hidden = true
pairs(
  lookup,
  0,
  [
    ['成本中心', 'Cost center'],
    ['责任部门', 'Department'],
    ['区域', 'Region'],
  ],
  'header'
)
departments.slice(0, 6).forEach((d, i) => {
  code(lookup, i + 1, 0, 'EC-' + (4101 + i))
  put(lookup, i + 1, 1, ...d)
  put(lookup, i + 1, 2, '华东区', 'East China')
})

const form = sheet(
  'evaluation',
  '供应商评估表',
  'Supplier Eval Form',
  [164, 161, 134, 166, 158, 142]
)
form.kind = 'form'
form.freezeCols = 0
form.recommend = 'Reconstruct the merged supplier profile and its two assessment tables.'
put(form, 0, 0, '供应商准入与合规评审表', 'Supplier onboarding and compliance evaluation', {
  role: 'title',
  colSpan: 6,
})
put(form, 1, 0, '供应商档案', 'Supplier profile', { role: 'section', colSpan: 4 })
put(form, 1, 4, '受控文件 · 禁止外传', '', {
  role: 'stamp',
  colSpan: 2,
  suggested: 'Controlled document · Internal use only',
})
const profile: [Pair, Pair, Pair, Pair][] = [
  [
    ['供应商名称', 'Supplier name'],
    ['苏州明远精工', 'Suzhou Mingyuan Precision'],
    ['审核编号', 'Review ID'],
    ['SUP-2026-041', 'SUP-2026-041'],
  ],
  [
    ['主营产品', 'Product line'],
    ['精密紧固件', 'Precision fasteners'],
    ['准入等级', 'Tier'],
    ['A级', 'Tier A'],
  ],
  [
    ['评审负责人', 'Review lead'],
    ['沈嘉', 'Jia Shen'],
    ['评审日期', 'Review date'],
    ['2026-06-18', '2026-06-18'],
  ],
]
profile.forEach((items, i) => {
  const r = i + 2
  put(form, r, 0, ...items[0], { role: 'header', plainCol: 0 })
  put(form, r, 1, ...items[1], { colSpan: 2, plainCol: 3 })
  put(form, r, 3, ...items[2], { role: 'header', plainCol: 1 })
  put(form, r, 4, ...items[3], { colSpan: 2, plainCol: 4, invariant: i !== 1 })
})
put(form, 5, 0, '准入评审结果', 'Admission review', { colSpan: 6, role: 'section' })
put(form, 6, 0, '资质与证照', 'Qualifications and licenses', { colSpan: 3, role: 'section' })
put(form, 6, 3, '现场风险评估', 'Site risk assessment', { colSpan: 3, role: 'section' })
pairs(
  form,
  7,
  [
    ['审核项目', 'Criterion'],
    ['凭证', 'Evidence'],
    ['状态', 'Status'],
    ['风险项', 'Risk'],
    ['负责人', 'Owner'],
    ['评级', 'Rating'],
  ],
  'header'
)
const reviews: [Pair, Pair, Pair, Pair, Pair, Pair][] = [
  [
    ['质量体系', 'Quality system'],
    ['ISO9001', 'ISO9001'],
    ['有效', 'Valid'],
    ['消防通道', 'Fire access'],
    ['沈嘉', 'Jia Shen'],
    ['低风险', 'Low risk'],
  ],
  [
    ['环保许可', 'Environmental permit'],
    ['环许-219', 'Permit 219'],
    ['待审批', 'Pending Approval'],
    ['危废处置', 'Waste disposal'],
    ['周颖', 'Ying Zhou'],
    ['高风险', 'High risk'],
  ],
  [
    ['营业执照', 'Business license'],
    ['登记-804', 'Reg. 804'],
    ['有效', 'Valid'],
    ['交付能力', 'Delivery capacity'],
    ['林敏', 'Min Lin'],
    ['中风险', 'Medium risk'],
  ],
]
reviews.forEach((items, i) =>
  items.forEach(([zh, en], c) =>
    put(form, i + 8, c, zh, en, {
      fill:
        c === 2
          ? i === 1
            ? 'amber'
            : 'green'
          : c === 5
            ? (['green', 'red', 'amber'] as Fill[])[i]
            : undefined,
      categorical: c === 2 || c === 5,
    })
  )
)
put(form, 11, 0, '复核意见', 'Review decision', { role: 'header', rowSpan: 2 })
put(
  form,
  11,
  1,
  '有条件准入；危废处置整改后复查。',
  'Conditional approval. Reassess after the waste disposal corrective action.',
  { colSpan: 5, rowSpan: 2 }
)
put(form, 13, 0, '注：A级供应商需每半年复审一次ISO9001资质', '', {
  role: 'footnote',
  colSpan: 6,
  suggested: 'Tier A suppliers must renew their ISO9001 qualification review every six months.',
})
form.sections = [
  { headingId: cellKey(form.id, 1, 0), mode: 'kv', rows: [2, 3, 4], start: 0, end: 5 },
  { headingId: cellKey(form.id, 6, 0), mode: 'table', rows: [7, 8, 9, 10], start: 0, end: 2 },
  { headingId: cellKey(form.id, 6, 3), mode: 'table', rows: [7, 8, 9, 10], start: 3, end: 5 },
  { headingId: cellKey(form.id, 11, 0), mode: 'kv', rows: [11], start: 0, end: 5 },
]
const log = sheet('approvals', '审批记录', 'Approval Log', [158, 155, 174, 150])
pairs(
  log,
  0,
  [
    ['审批日期', 'Review date'],
    ['步骤', 'Review step'],
    ['审批人', 'Reviewer'],
    ['状态', 'Status'],
  ],
  'header'
)
;(
  [
    ['初审', 'Initial screening'],
    ['资质核验', 'License verification'],
    ['现场复核', 'Site assessment'],
    ['最终确认', 'Final sign-off'],
  ] as Pair[]
).forEach((p, i) => {
  code(log, i + 1, 0, '2026-06-' + (15 + i))
  put(log, i + 1, 1, ...p)
  put(log, i + 1, 2, ...owners[i])
  status(
    log,
    i + 1,
    3,
    i < 2 ? '已完成' : '待审批',
    i < 2 ? 'Completed' : 'Pending Approval',
    i < 2 ? 'green' : 'amber'
  )
})

const kpi = sheet('kpi', '履约指标看板', 'Fulfillment KPI Dashboard', [188, 154, 154, 154, 159])
kpi.kind = 'dashboard'
kpi.recommend = 'Summarize the dual-axis delay and cost chart.'
pairs(
  kpi,
  0,
  [
    ['指标', 'Metric'],
    ['一季度', 'Q1'],
    ['二季度', 'Q2'],
    ['三季度', 'Q3'],
    ['四季度', 'Q4'],
  ],
  'header'
)
const metrics: [Pair, string[]][] = [
  [
    ['平均延迟（小时）', 'Average delay (hours)'],
    ['4.2', '3.5', '2.7', '2.1'],
  ],
  [
    ['单票成本（元）', 'Cost per shipment (CNY)'],
    ['18.4', '17.6', '16.8', '15.9'],
  ],
  [
    ['按时履约率', 'On-time fulfillment'],
    ['92.3%', '94.5%', '96.1%', '97.8%'],
  ],
  [
    ['订单量', 'Order volume'],
    ['18600', '21100', '23800', '26400'],
  ],
]
metrics.forEach(([p, values], i) => {
  put(kpi, i + 1, 0, ...p, { currencyHeader: i === 1 ? 'yuan' : undefined })
  values.forEach((v, c) =>
    i === 1 ? amount(kpi, i + 1, c + 1, Number(v), 'yuan') : code(kpi, i + 1, c + 1, v)
  )
})
comment(
  kpi,
  2,
  4,
  '四季度汇总已含旺季临时调仓成本。',
  'The Q4 average includes peak-season warehouse transfers.'
)
kpi.charts.push({
  id: 'delay',
  sourceRegionId: 'kpi_delay',
  strategy: 'text_summary',
  title: ['季度延迟与单票成本', 'Delivery delays and shipment costs'],
  xAxis: ['季度', 'Quarter'],
  yAxis: ['小时', 'Hours'],
  series: ['平均延迟', 'Average delay'],
  categories: [
    ['一季度', 'Q1'],
    ['二季度', 'Q2'],
    ['三季度', 'Q3'],
    ['四季度', 'Q4'],
  ],
  values: [4.2, 3.5, 2.7, 2.1],
  second: {
    series: ['单票成本', 'Shipment cost'],
    values: [18.4, 17.6, 16.8, 15.9],
    axis: ['元 / 票', 'CNY / shipment'],
  },
  summary: [
    ['延迟与成本连续四个季度下降。', 'Delays and unit costs fell across all four quarters.'],
    [
      '最高：一季度为4.2小时，每票18.4元。',
      'Peak · Q1 averaged 4.2 hours and CNY 18.4 per shipment.',
    ],
    [
      '最低：四季度为2.1小时，每票15.9元。',
      'Low · Q4 averaged 2.1 hours and CNY 15.9 per shipment.',
    ],
    [
      '旺季订单增长，履约延迟仍减半。',
      'Takeaway · Average delays halved as peak-season volume grew.',
    ],
  ],
})

const warehouses = sheet(
  'warehouses',
  '区域仓明细',
  'Regional Warehouse Details',
  [170, 135, 154, 159, 154, 155, 140, 158]
)
pairs(
  warehouses,
  0,
  [
    ['区域仓', 'Warehouse'],
    ['仓库编码', 'Warehouse ID'],
    ['出库订单', 'Shipments'],
    ['运输费用（元）', 'Freight (CNY)'],
    ['仓储费用（元）', 'Storage (CNY)'],
    ['按时履约率', 'On-time rate'],
    ['延迟（小时）', 'Delay (hours)'],
    ['负责人', 'Owner'],
  ],
  'header'
)
warehouses.cells.slice(3, 5).forEach((c) => (c.currencyHeader = 'yuan'))
const sites: Pair[] = [
  ['广州东仓', 'Guangzhou East'],
  ['深圳南仓', 'Shenzhen South'],
  ['佛山北仓', 'Foshan North'],
  ['珠海保税仓', 'Zhuhai Bonded'],
  ['东莞中心仓', 'Dongguan Central'],
  ['惠州西仓', 'Huizhou West'],
  ['江门配送仓', 'Jiangmen Depot'],
  ['中山港仓', 'Zhongshan Port'],
]
sites.forEach((p, i) => {
  const r = i + 1
  put(warehouses, r, 0, ...p)
  code(warehouses, r, 1, 'SC-' + (201 + i))
  code(warehouses, r, 2, String(3210 + i * 240))
  amount(warehouses, r, 3, 34000 + i * 1350, 'yuan')
  amount(warehouses, r, 4, 12200 + i * 755, 'yuan')
  code(warehouses, r, 5, (97.8 - i * 0.36).toFixed(1) + '%')
  code(warehouses, r, 6, (1.2 + i * 0.2).toFixed(1))
  put(warehouses, r, 7, ...owners[i % 4])
})
const serviceChart: Chart = {
  id: 'sla',
  sourceRegionId: 'warehouse_sla',
  strategy: 'chart_to_chart',
  title: ['区域仓按时履约率', 'On-time fulfillment by warehouse'],
  xAxis: ['仓库', 'Warehouse'],
  yAxis: ['百分比', 'Percent'],
  series: ['按时率', 'On-time rate'],
  categories: [
    ['广州', 'Guangzhou'],
    ['深圳', 'Shenzhen'],
    ['佛山', 'Foshan'],
    ['珠海', 'Zhuhai'],
  ],
  values: [97.8, 97.4, 97.1, 96.7],
}
warehouses.charts.push(serviceChart)
warehouses.recommend = 'Translate warehouse performance labels and chart data.'

export const workbooks: WorkbookData[] = [
  {
    id: '67ad2026-0001-4000-8000-000000000001',
    shortName: 'Budget tracker',
    filename: '2026_华东区季度预算与费用追踪.xlsx',
    titleZh: '华东区季度预算与费用追踪',
    titleEn: 'East China Quarterly Budget & Expense Tracker',
    description:
      'Review quarterly budgets, expense claims and cost centers across a wide financial table.',
    sheets: [budget, claims, lookup],
  },
  {
    id: '67ad2026-0002-4000-8000-000000000002',
    shortName: 'Supplier evaluation',
    filename: '供应商准入与合规评审表.xlsx',
    titleZh: '供应商准入与合规评审表',
    titleEn: 'Supplier Onboarding & Compliance Evaluation Form',
    description:
      'Review a merged supplier form with paired assessment tables, risk ratings and a compliance footnote.',
    sheets: [form, log],
  },
  {
    id: '67ad2026-0003-4000-8000-000000000003',
    shortName: 'Logistics dashboard',
    filename: '华南物流履约效能分析.xlsx',
    titleZh: '华南物流履约效能分析',
    titleEn: 'South China Logistics Fulfillment Analytics',
    description:
      'Compare warehouse service levels and reconstruct the relationship between delays and shipping costs.',
    sheets: [kpi, warehouses],
  },
]
