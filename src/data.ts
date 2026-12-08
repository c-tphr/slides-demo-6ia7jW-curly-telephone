import type {
  Asset,
  BlockType,
  Box,
  DeckData,
  DropAlert,
  SlideData,
  SourceShape,
  TargetBlock,
} from './model'

type Pair = [zh: string, en: string]
type Bounds = [x: number, y: number, w: number, h: number]
const box = ([x, y, w, h]: Bounds): Box => ({ x, y, w, h })

// Construct individual addressable source cells and list items as well as the
// semantic group containing their English equivalents.
class Slide {
  shapes: SourceShape[] = []
  blocks: TargetBlock[] = []
  alerts: DropAlert[] = []
  notes = { zh: '', en: '' }
  variant?: TargetBlock[]
  reason?: string
  constructor(
    readonly number: number,
    readonly title: Pair,
    cover = false
  ) {
    this.text('heading', title, cover ? [7, 27, 62, 30] : [6, 10, 88, 16])
  }
  private addSource(
    type: SourceShape['type'],
    zhContent: string,
    bounds: Bounds,
    more: Partial<SourceShape> = {}
  ) {
    const id = 's' + this.number + '_shape_' + (this.shapes.length + 1)
    this.shapes.push({ id, type, zhContent, box: box(bounds), ...more })
    return id
  }
  private addBlock(
    type: BlockType,
    enContent: TargetBlock['enContent'],
    sourceShapeIds: string[],
    more: Partial<TargetBlock> = {}
  ) {
    this.blocks.push({
      id: 's' + this.number + '_block_' + (this.blocks.length + 1),
      type,
      enContent,
      sourceShapeIds,
      ...more,
    })
    return this
  }
  text(type: 'heading' | 'subheading' | 'callout', [zh, en]: Pair, b: Bounds) {
    const sourceType = { heading: 'title', subheading: 'subtitle', callout: 'callout' } as const
    return this.addBlock(type, en, [this.addSource(sourceType[type], zh, b)])
  }
  list(rows: Pair[], [x, y, w, h]: Bounds, levels = rows.map(() => 0)) {
    const ids = rows.map(([zh], i) =>
      this.addSource(
        'bullets',
        zh,
        [x + levels[i] * 3, y + (i * h) / rows.length, w - levels[i] * 3, h / rows.length],
        { level: levels[i] }
      )
    )
    return this.addBlock(
      'bullets',
      rows.map((r) => r[1]),
      ids,
      { levels }
    )
  }
  table(rows: Pair[][], [x, y, w, h]: Bounds) {
    const ids = rows.flatMap((row, r) =>
      row.map(([zh], c) =>
        this.addSource(
          'table',
          zh,
          [x + (c * w) / row.length, y + (r * h) / rows.length, w / row.length, h / rows.length],
          { header: r === 0 }
        )
      )
    )
    return this.addBlock(
      'table',
      rows.map((row) => row.map((cell) => cell[1])),
      ids
    )
  }
  visual(asset: Asset, zh: string, caption: string, b: Bounds, code?: string, summary?: string[]) {
    const id = this.addSource('image', zh, b, { assetSvgKey: asset })
    return this.addBlock(
      code ? 'mermaid' : summary ? 'visual_summary' : 'visual',
      summary ?? '',
      [id],
      {
        assetSvgKey: asset,
        caption,
        mermaidCode: code,
        visualStrategy: code
          ? 'mermaid_reconstruction'
          : summary
            ? 'text_summary'
            : 'keep_original_with_caption',
      }
    )
  }
  omission(label: string, pair: Pair, b: Bounds, footer = false) {
    const sourceShapeId = this.addSource(footer ? 'footer' : 'callout', pair[0], b)
    this.alerts.push({
      id: sourceShapeId + '_drop',
      sourceShapeId,
      label,
      zhSnippet: pair[0],
      suggestedEnTranslation: pair[1],
      suggestedBlockType: footer ? 'subheading' : 'callout',
      status: 'unresolved',
    })
    return this
  }
  withNotes([zh, en]: Pair) {
    this.notes = { zh, en }
    return this
  }
  layout(reason: string, standardOrder: number[], groups: Record<number, string>) {
    this.reason = reason
    this.variant = this.blocks.map((b, i) => ({ ...b, group: groups[i] }))
    this.blocks = standardOrder.map((i) => this.blocks[i])
    return this
  }
  done(): SlideData {
    return {
      index: this.number,
      titleEn: this.title[1],
      vlmRecommended: !!this.variant,
      vlmReason: this.reason,
      sourceShapes: this.shapes,
      targetBlocksDefault: this.blocks,
      targetBlocksVlm: this.variant,
      dropAlerts: this.alerts,
      speakerNotes: this.notes,
    }
  }
}
const strategy: DeckData = {
  id: '9a1f1d22-80bc-4bc9-8b1e-c7d602260001',
  theme: 'strategy',
  category: 'Strategy',
  titleZh: '2026 华东区市场战略复盘',
  titleEn: 'Regional Market Strategy Review',
  description: 'Regional comparisons, revenue trends, and executive commentary.',
  slides: [
    new Slide(1, ['2026 华东区\n市场战略复盘', '2026 East China Market Strategy Review'], true)
      .text(
        'subheading',
        ['区域经营委员会 · 2026 年上半年', 'Regional Operating Committee · First half of 2026'],
        [7, 62, 60, 14]
      )
      .withNotes([
        '开场先交代口径：本次复盘覆盖上海、江苏和浙江，以净收入及续约率衡量战略成效。',
        'Open by defining the scope. This review covers Shanghai, Jiangsu, and Zhejiang and measures performance through net revenue and renewal rates.',
      ])
      .done(),
    new Slide(2, ['增长来自哪里？', 'Where did growth come from?'])
      .text('subheading', ['经营摘要', 'Operating summary'], [6, 28, 86, 9])
      .list(
        [
          [
            '重点客户续约拉动存量增长。',
            'Renewals among strategic accounts drove growth from existing customers.',
          ],
          [
            '上海大客户续约率达到 92%。',
            'In Shanghai, 92% of enterprise accounts renewed their contracts.',
          ],
          [
            '渠道下沉带动新增签约。',
            'Expanding the partner network into secondary cities increased new contract signings.',
          ],
          ['浙江新增 12 家认证合作伙伴。', 'Zhejiang added 12 certified partners.'],
        ],
        [7, 39, 85, 42],
        [0, 1, 0, 1]
      )
      .omission(
        'Unmapped Footer Shape',
        ['内部机密 · 仅供管理层审阅', 'Internal and confidential · For management review only'],
        [58, 86, 35, 6],
        true
      )
      .withNotes([
        '说明续约率按客户数计算，不按合同金额加权。请将伙伴新增与收入贡献区分开。',
        'Renewal rate is calculated by account count without weighting by contract value. Distinguish partner recruitment from realized revenue.',
      ])
      .done(),
    new Slide(3, ['三个市场，两种增长路径', 'Three markets, two paths to growth'])
      .table(
        [
          [
            ['区域', 'Region'],
            ['核心驱动因素', 'Main growth driver'],
            ['下一步重点', 'Next priority'],
          ],
          [
            ['上海', 'Shanghai'],
            ['重点客户续约', 'Enterprise renewals'],
            ['推动跨部门增购', 'Expand sales across departments'],
          ],
          [
            ['江苏', 'Jiangsu'],
            ['制造业试点转化', 'Manufacturing pilot conversions'],
            ['缩短验证周期', 'Shorten the validation cycle'],
          ],
          [
            ['浙江', 'Zhejiang'],
            ['伙伴渠道拓展', 'Partner channel expansion'],
            ['提高交付覆盖率', 'Extend local delivery coverage'],
          ],
        ],
        [6, 33, 88, 48]
      )
      .text(
        'callout',
        [
          '共性要求：以交付能力作为扩张前提。',
          'Across all three regions, expand only where local delivery capacity can support demand.',
        ],
        [6, 84, 88, 10]
      )
      .done(),
    new Slide(4, ['区域净收入走势', 'Regional net revenue trends'])
      .visual(
        'revenue',
        '2025年区域季度净收入（百万元），由一季度的36升至四季度的58。',
        '2025 quarterly net revenue rose from RMB 36 million in Q1 to RMB 58 million in Q4.',
        [6, 30, 88, 49]
      )
      .text(
        'callout',
        [
          '四季度增速最快，续约与伙伴签约共同拉动。',
          'Q4 posted the fastest growth, driven by renewals and partner-led signings.',
        ],
        [6, 82, 88, 12]
      )
      .withNotes([
        '图表保留中文季度标签。指出季度间增长而非简单比较区域规模。',
        'The original chart retains its Chinese quarter labels. Emphasize quarter-over-quarter growth over comparisons of market size.',
      ])
      .done(),
    new Slide(5, ['下半年行动重点', 'Priorities for the second half'])
      .list(
        [
          [
            '巩固存量：建立重点客户续约预警机制。',
            'Protect the installed base by introducing early renewal alerts for strategic accounts.',
          ],
          [
            '跟进使用活跃度并每月复盘客户健康度。',
            'Track product adoption and review account health each month.',
          ],
          [
            '加速转化：为制造业试点制定统一验收标准。',
            'Accelerate conversion with consistent acceptance criteria for manufacturing pilots.',
          ],
          [
            '优化渠道：按交付能力配置合作伙伴培训资源。',
            'Allocate partner training resources according to local implementation capacity.',
          ],
        ],
        [6, 32, 86, 53],
        [0, 1, 0, 0]
      )
      .text(
        'callout',
        [
          '责任人：区域销售总监 · 9 月复核',
          'Owner: Regional Sales Director · Review progress in September.',
        ],
        [6, 86, 87, 9]
      )
      .done(),
  ],
}
const operations: DeckData = {
  id: 'fa47c032-a6ed-4a66-b154-c7d602260002',
  theme: 'operations',
  category: 'Operations',
  titleZh: '供应链风控系统架构',
  titleEn: 'Supply Chain Risk Architecture',
  description: 'Risk signals, layered architecture, and complex reading order.',
  slides: [
    new Slide(1, ['供应链风控\n系统架构', 'Supply Chain Risk Architecture'], true)
      .text(
        'subheading',
        ['供应链韧性项目 · 架构评审', 'Supply chain resilience program · Architecture review'],
        [7, 62, 64, 15]
      )
      .done(),
    new Slide(2, ['风险信号处理链路', 'Risk signal processing pipeline'])
      .text('subheading', ['① 信号接入', '1. Signal intake'], [6, 30, 41, 11])
      .text(
        'callout',
        [
          '汇集采购订单与物流事件，统一供应商标识。',
          'Combine purchase orders and logistics events under a common supplier identifier.',
        ],
        [6, 44, 41, 28]
      )
      .text('subheading', ['② 规则评估', '2. Rule evaluation'], [53, 30, 41, 11])
      .text(
        'callout',
        [
          '先去重，再按时效和影响范围评定风险等级。',
          'Deduplicate events before assigning severity based on urgency and operational impact.',
        ],
        [53, 44, 41, 28]
      )
      .text(
        'callout',
        [
          '例外：跨境事件需先完成时区归一。',
          'Exception: normalize time zones for cross-border events before evaluation.',
        ],
        [52, 76, 42, 17]
      )
      .layout(
        'Separate the two processing stages and attach the exception to rule evaluation.',
        [0, 4, 1, 5, 3, 2],
        { 1: 'Intake', 2: 'Intake', 3: 'Evaluation', 4: 'Evaluation', 5: 'Evaluation' }
      )
      .done(),
    new Slide(3, ['风险分层与响应时限', 'Risk tiers and response times'])
      .table(
        [
          [
            ['风险等级', 'Severity'],
            ['响应时限', 'Response window'],
            ['触发条件', 'Trigger'],
          ],
          [
            ['高', 'High'],
            ['2 小时', '2 hours'],
            ['关键部件断供', 'Critical component outage'],
          ],
          [
            ['中', 'Medium'],
            ['24 小时', '24 hours'],
            ['交付延迟超 3 天', 'Delivery delayed over 3 days'],
          ],
          [
            ['低', 'Low'],
            ['5 个工作日', '5 business days'],
            ['非核心指标偏离', 'Noncritical metric deviation'],
          ],
        ],
        [6, 28, 88, 38]
      )
      .text(
        'subheading',
        [
          '2025年Q4纳入统计的告警：高风险18起、中风险64起、低风险126起。',
          'Q4 2025 alerts in scope: 18 high, 64 medium, and 126 low.',
        ],
        [6, 67, 88, 11]
      )
      .omission(
        'Unmapped Footnote',
        [
          '注：以上数据不含海外子公司2025年Q4调整项',
          'Note: These figures exclude Q4 2025 adjustments for overseas subsidiaries.',
        ],
        [46, 79, 48, 15]
      )
      .done(),
    new Slide(4, ['多层防线与人工复核', 'Layered controls and human review'])
      .text('subheading', ['① 自动拦截', '1. Automated screening'], [6, 30, 42, 12])
      .text(
        'callout',
        [
          '命中黑名单的交易进入隔离队列。',
          'Transactions matching the blocklist enter a quarantine queue.',
        ],
        [6, 47, 42, 22]
      )
      .text('subheading', ['② 人工复核', '2. Human review'], [53, 30, 41, 12])
      .text(
        'callout',
        [
          '二线分析员核查证据并记录放行依据。',
          'A second-line analyst checks evidence and records the reason for release.',
        ],
        [53, 47, 41, 22]
      )
      .text(
        'callout',
        [
          '升级：重复告警转交区域风控负责人。',
          'Escalation: route repeat alerts to the regional risk lead.',
        ],
        [52, 75, 42, 17]
      )
      .layout(
        'Reconnect each overlapping annotation to its corresponding control.',
        [0, 5, 4, 1, 3, 2],
        { 1: 'Screening', 2: 'Screening', 3: 'Review', 4: 'Review', 5: 'Review' }
      )
      .done(),
    new Slide(5, ['从告警到闭环', 'Closing the alert loop'])
      .visual(
        'risk',
        '监测 → 分级 → 处置 → 复盘',
        'Original response loop: monitor, classify, respond, then review.',
        [6, 33, 88, 43]
      )
      .text(
        'callout',
        [
          '将处置结果回写规则库，每月复核误报率。',
          'Feed response outcomes back into the rule library and review false-positive rates monthly.',
        ],
        [6, 81, 88, 13]
      )
      .done(),
  ],
}
const technology: DeckData = {
  id: '78bf7b59-9afd-43c7-9851-c7d602260003',
  theme: 'technology',
  category: 'Technology',
  titleZh: '智能客服多代理工作流',
  titleEn: 'AI Agent Workflow & Metrics',
  description: 'Editable flowcharts, service metrics, and visual reconstruction.',
  slides: [
    new Slide(1, ['智能客服\n多代理工作流', 'Multi-agent Customer Support Workflow'], true)
      .text(
        'subheading',
        [
          '服务智能团队 · 流程与成效评估',
          'Service Intelligence Team · Workflow and performance review',
        ],
        [7, 63, 64, 14]
      )
      .withNotes([
        '本次评审聚焦分流、知识检索和人工升级。指标来自客服平台的四周灰度试点。',
        'Focus on routing, knowledge retrieval, and human escalation. Metrics come from a four-week support pilot.',
      ])
      .done(),
    new Slide(2, ['多代理协同与人工升级', 'Agent coordination and escalation'])
      .visual(
        'flow',
        '识别意图 → 检索知识 → 置信度判定 → 自动答复或人工复核',
        'Low-confidence requests are escalated to a human reviewer.',
        [6, 31, 88, 57],
        'flowchart LR\n  A[Identify intent] --> B[Retrieve knowledge]\n  B --> C{Confidence meets threshold?}\n  C -->|Yes| D[Automatic reply]\n  C -->|No| E[Human review]'
      )
      .done(),
    new Slide(3, ['试点成效：服务指标', 'Pilot outcomes: service metrics'])
      .visual(
        'metrics',
        '服务指标：意图识别 92%，检索命中 84%，自助解决 71%。',
        'Results from a four-week pilot. Each metric uses its own denominator.',
        [6, 30, 88, 52],
        'xychart-beta\n  title "Service metrics (%)"\n  x-axis ["Intent recognition", "Retrieval hit rate", "Self-service resolution"]\n  y-axis "Percent" 0 --> 100\n  bar [92, 84, 71]'
      )
      .text(
        'callout',
        [
          '优先提升自助解决率。',
          'Prioritize self-service resolution, the lowest of the three measures.',
        ],
        [6, 84, 88, 10]
      )
      .withNotes([
        '三个指标的分母不同，不应当作单一漏斗的连续环节。',
        'The three measures use different denominators and should be interpreted independently.',
      ])
      .done(),
    new Slide(4, ['服务系统的三层架构', 'Three layers of the service system'])
      .visual(
        'layers',
        '交互层：识别意图、原渠道答复。编排层：代理协同，低置信度转人工。知识层：索引已审核资料，检索答复依据。跨层审计决策，反馈迭代知识库。',
        'System architecture',
        [6, 29, 88, 62],
        undefined,
        [
          'Interaction layer — capture intent and return responses in the customer’s channel.',
          'Orchestration layer — route tasks among agents and escalate uncertain requests.',
          'Knowledge layer — index approved material and retrieve evidence for each answer.',
          'Across all layers — audit decisions and use feedback to improve the knowledge base.',
        ]
      )
      .done(),
  ],
}
export const decks: DeckData[] = [strategy, operations, technology]
