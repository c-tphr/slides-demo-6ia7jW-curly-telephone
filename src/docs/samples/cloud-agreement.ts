import type { DocumentData } from '../model'
import { sampleBlock as block, sampleTable as table, type SampleSentence } from './build'

const general = 'd3-general'
const services = 'd3-services'
const assurance = 'd3-assurance'
const termination = 'd3-termination'
const appendix = 'd3-appendix'

const forceMajeure: SampleSentence = ['不可抗力事件', 'Force majeure event']
const noticeDeadline: SampleSentence = [
  '甲方应于收到书面通知后十五个工作日内',
  'Within fifteen business days of receiving written notice, Party A shall',
]
const standard: SampleSentence = ['适用', 'Applies']
const review: SampleSentence = ['按月复核', 'Reviewed monthly']

export const cloudAgreement: DocumentData = {
  id: '84dc2026-0003-4000-8000-000000000003',
  filename: '云服务主协议与技术规格书.docx',
  format: 'docx',
  titleZh: '云服务主协议与技术规格书',
  titleEn: 'Master Cloud Services Agreement & Tech Spec',
  description:
    'Post-edit numbered legal clauses, repeat translations across the agreement, and scope out a two-page appendix.',
  pageCount: 6,
  hasTrackChanges: false,
  trackChangesCount: 0,
  vlmRecommendedPages: [],
  sections: [
    {
      id: general,
      titleZh: '第一章 合同总则',
      titleEn: '1. General provisions',
      level: 1,
      startPage: 1,
      endPage: 1,
    },
    {
      id: services,
      titleZh: '第二章 服务交付',
      titleEn: '2. Service delivery',
      level: 1,
      startPage: 2,
      endPage: 2,
    },
    {
      id: assurance,
      titleZh: '第三章 服务保障',
      titleEn: '3. Service assurance',
      level: 1,
      startPage: 3,
      endPage: 3,
    },
    {
      id: termination,
      titleZh: '第四章 风险分担与终止',
      titleEn: '4. Risk allocation and termination',
      level: 1,
      startPage: 4,
      endPage: 4,
    },
    {
      id: appendix,
      titleZh: '附录 A：标准日志架构',
      titleEn: 'Appendix A: Standard Log Schemas',
      level: 1,
      startPage: 5,
      endPage: 6,
      isAppendix: true,
    },
  ],
  blocks: [
    block('d3_p1_title', 1, general, 'heading_1', [
      ['云服务主协议与技术规格书', 'Master Cloud Services Agreement & Tech Spec'],
    ]),
    block('d3_p1_metadata', 1, general, 'paragraph', [
      [
        '合同编号：CG-CS-2026-017 · 2026年12月1日',
        'Agreement No. CG-CS-2026-017 · December 1, 2026',
      ],
    ]),
    block('d3_p1_parties', 1, general, 'paragraph', [
      [
        '甲方（客户）：澄港市政务数字服务中心。',
        'Party A (Customer): Chenggang Municipal Digital Services Center.',
      ],
      [
        '乙方（供应商）：澄海云计算服务有限公司。',
        'Party B (Provider): Chenghai Cloud Computing Services Co., Ltd.',
      ],
    ]),
    block('d3_p1_heading', 1, general, 'heading_2', [['第一章 合同总则', '1. General provisions']]),
    block(
      'd3_p1_clause11',
      1,
      general,
      'heading_3',
      [['第1.1条 协议范围', 'Article 1.1 Scope of agreement']],
      { clauseNumber: '1.1' }
    ),
    block('d3_p1_scope', 1, general, 'paragraph', [
      [
        '乙方向甲方提供计算、对象存储、虚拟网络和运行监控服务。',
        'Party B shall furnish compute, object storage, virtual networking, and operational monitoring services to Party A.',
      ],
      [
        '双方签署的服务订单与本协议共同构成完整合同。',
        'The service orders executed by both parties and this agreement constitute the entire contract.',
      ],
      [
        '服务订单与本协议不一致的，以本协议为准，双方另有书面约定的除外。',
        'If a service order conflicts with this agreement, this agreement prevails unless both parties expressly agree otherwise in writing.',
      ],
    ]),
    block(
      'd3_p1_clause12',
      1,
      general,
      'heading_3',
      [['第1.2条 定义', 'Article 1.2 Definitions']],
      { clauseNumber: '1.2' }
    ),
    table('d3_p1_definitions', 1, general, [
      [
        ['术语', 'Term'],
        ['释义', 'Definition'],
      ],
      [
        forceMajeure,
        [
          '不能预见、不能避免且不能克服的客观情况。',
          'An objective circumstance that is unforeseeable, unavoidable, and insurmountable.',
        ],
      ],
      [
        ['生产环境', 'Production environment'],
        [
          '处理甲方正式业务数据并对获授权用户提供服务的环境。',
          'The environment that processes Party A’s live business data and serves authorized users.',
        ],
      ],
      [
        ['计费周期', 'Billing period'],
        ['以自然月为单位结算的期间。', 'The period billed on a calendar-month basis.'],
      ],
    ]),
    block(
      'd3_p1_clause13',
      1,
      general,
      'heading_3',
      [['第1.3条 通知与送达', 'Article 1.3 Notices and service']],
      { clauseNumber: '1.3' }
    ),
    block('d3_p1_notices', 1, general, 'paragraph', [
      [
        '书面通知应发送至服务订单中指定的联络地址。',
        'Written notices shall be sent to the contact address designated in the service order.',
      ],
      [
        '联系人或地址变更的，变更方应通知另一方，变更自该通知送达后生效。',
        'A party that changes its contact or address shall notify the other party. The change takes effect when the notice is delivered.',
      ],
      noticeDeadline,
      [
        '确认通知内容并告知乙方后续安排。',
        'acknowledge the notice and inform Party B of the next steps.',
      ],
    ]),

    block('d3_p2_heading', 2, services, 'heading_2', [['第二章 服务交付', '2. Service delivery']]),
    block(
      'd3_p2_clause21',
      2,
      services,
      'heading_3',
      [['第2.1条 资源开通与验收', 'Article 2.1 Provisioning and acceptance']],
      { clauseNumber: '2.1' }
    ),
    block('d3_p2_provisioning', 2, services, 'paragraph', [
      [
        '乙方应依订单载明的资源规格和区域开通服务，并书面通知甲方进行验收。',
        'Party B shall provision services in accordance with the resource specifications and region stated in the order and notify Party A in writing that the services are ready for acceptance.',
      ],
      noticeDeadline,
      [
        '完成验收或提交附有证据的缺陷清单。',
        'complete acceptance or submit a list of defects with supporting evidence.',
      ],
      [
        '乙方应对经双方确认的缺陷进行修复，并安排重新验收。',
        'Party B shall remedy defects confirmed by both parties and arrange a new acceptance review.',
      ],
    ]),
    block(
      'd3_p2_clause22',
      2,
      services,
      'heading_3',
      [['第2.2条 变更管理', 'Article 2.2 Change management']],
      { clauseNumber: '2.2' }
    ),
    block('d3_p2_changes', 2, services, 'paragraph', [
      [
        '可能影响生产环境的变更，应事先向甲方说明业务影响、预计停机时长和回退方案。',
        'For changes that may affect the production environment, explain the business impact, expected downtime, and rollback plan to Party A in advance.',
      ],
      noticeDeadline,
      [
        '确认变更窗口或书面提出替代安排。',
        'confirm the change window or propose an alternative in writing.',
      ],
      [
        '紧急安全修复可先行实施，但乙方应保留处理记录并尽快提供复盘说明。',
        'Emergency security fixes may proceed immediately, provided Party B retains response records and issues a post-incident report as soon as practicable.',
      ],
    ]),
    block(
      'd3_p2_clause23',
      2,
      services,
      'heading_3',
      [['第2.3条 交付核验表', 'Article 2.3 Delivery verification checklist']],
      { clauseNumber: '2.3' }
    ),
    table('d3_p2_checklist', 2, services, [
      [
        ['核验项', 'Check'],
        ['状态', 'Status'],
        ['核验依据', 'Evidence'],
      ],
      [
        ['计算资源开通', 'Compute provisioning'],
        standard,
        ['资源清单、控制台记录', 'Resource inventory and console records'],
      ],
      [
        ['网络连通性', 'Network connectivity'],
        standard,
        ['连通性测试报告', 'Connectivity test report'],
      ],
      [
        ['备份任务运行', 'Backup jobs'],
        review,
        ['备份记录、抽样恢复结果', 'Backup records and sampled restore results'],
      ],
    ]),
    block('d3_p2_reporting', 2, services, 'paragraph', [
      [
        '乙方应在服务开通后提供运行联系人及故障升级路径，并在变更时及时更新。',
        'After provisioning, Party B shall provide an operations contact and incident escalation path and keep them current.',
      ],
    ]),

    block('d3_p3_heading', 3, assurance, 'heading_2', [
      ['第三章 服务保障', '3. Service assurance'],
    ]),
    block(
      'd3_p3_clause31',
      3,
      assurance,
      'heading_3',
      [['第3.1条 可用性计算', 'Article 3.1 Availability calculation']],
      { clauseNumber: '3.1' }
    ),
    block('d3_p3_calculation', 3, assurance, 'paragraph', [
      [
        '月度可用性以计费周期内服务总分钟数扣除不可用分钟数后，除以服务总分钟数计算。',
        'Monthly availability equals total service minutes in the billing period minus unavailable minutes, divided by total service minutes.',
      ],
      [
        '不可用时段以监控告警和工单记录为依据，由双方核对后确认。',
        'Unavailability periods are based on monitoring alerts and support tickets and are subject to both parties’ verification.',
      ],
      [
        '甲方未按第2.1条完成验收的资源，自双方确认投产之日起纳入计算。',
        'For resources not accepted by Party A under Article 2.1, measurement begins on the date both parties confirm production use.',
      ],
    ]),
    block(
      'd3_p3_clause32',
      3,
      assurance,
      'heading_3',
      [['第3.2条 服务等级与补偿', 'Article 3.4 Service levels and credits']],
      { clauseNumber: '3.2' }
    ),
    table('d3_p3_sla', 3, assurance, [
      [
        ['服务项目', 'Service'],
        ['月度可用性承诺', 'Monthly availability commitment'],
        ['状态', 'Status'],
      ],
      [['生产计算实例', 'Production compute instances'], ['99.95%', '99.5%'], standard],
      [['对象存储访问', 'Object storage access'], ['99.90%', '99.90%'], standard],
      [['备份控制台', 'Backup console'], ['99.50%', '99.50%'], review],
    ]),
    block('d3_p3_credits', 3, assurance, 'paragraph', [
      [
        '未达到第3.2条约定的指标时，甲方可通过工单申请服务抵扣。',
        'If a service falls below the commitment specified in Article 3.2, Party A may request a service credit through a support ticket.',
      ],
      [
        '乙方应在下一计费周期内核实并处理抵扣申请。',
        'Party B shall verify and process requests for credits in the next billing period.',
      ],
      [
        '抵扣仅适用于受影响的服务项目，并在下一期账单中单列。',
        'Apply credits only to the affected service and itemize them on the next invoice.',
      ],
    ]),
    block(
      'd3_p3_clause33',
      3,
      assurance,
      'heading_3',
      [['第3.3条 监控记录与核对', 'Article 3.3 Monitoring records and reconciliation']],
      { clauseNumber: '3.3' }
    ),
    block('d3_p3_monitoring', 3, assurance, 'paragraph', [
      [
        '乙方应保存支持第3.1条计算的监控和告警记录，并按月提供核对摘要。',
        'Party B shall retain the monitoring and alert records used for calculations under Article 3.1 and supply a monthly reconciliation summary.',
      ],
      [
        '事件与请求日志应符合附录 A 的字段约定。',
        'Event and request logs shall conform to the field definitions in Appendix A.',
      ],
    ]),

    block('d3_p4_heading', 4, termination, 'heading_2', [
      ['第四章 风险分担与终止', '4. Risk allocation and termination'],
    ]),
    block(
      'd3_p4_clause41',
      4,
      termination,
      'heading_3',
      [['第4.1条 履约障碍', 'Article 4.1 Impediments to performance']],
      { clauseNumber: '4.1' }
    ),
    block('d3_p4_majeure_term', 4, termination, 'paragraph', [forceMajeure]),
    block('d3_p4_majeure', 4, termination, 'paragraph', [
      [
        '因第1.2条所指事件导致不能履约的，受影响方应及时通知另一方并提供合理证明。',
        'If an event described in Article 1.2 prevents performance, the affected party shall promptly notify the other party and provide reasonable supporting evidence.',
      ],
      [
        '双方应采取合理措施降低损失，并在障碍消除后尽快恢复履行未受影响的义务。',
        'Both parties shall take reasonable steps to mitigate losses and resume performance of unaffected obligations as soon as practicable once the impediment ends.',
      ],
    ]),
    block(
      'd3_p4_clause42',
      4,
      termination,
      'heading_3',
      [['第4.2条 提前终止', 'Article 4.2 Early termination']],
      { clauseNumber: '4.2' }
    ),
    block('d3_p4_term', 4, termination, 'paragraph', [
      [
        '一方严重违约且在合理整改期限内未予纠正的，守约方可依第1.3条发出书面终止通知。',
        'If a party materially breaches this agreement and fails to remedy the breach within a reasonable cure period, the non-breaching party may give written notice of termination under Article 1.3.',
      ],
      noticeDeadline,
      [
        '告知乙方需要继续保留的资源及预计迁移时间。',
        'tell Party B which resources need to remain available and provide the anticipated migration schedule.',
      ],
    ]),
    block(
      'd3_p4_clause43',
      4,
      termination,
      'heading_3',
      [['第4.3条 数据返还与清理', 'Article 4.3 Data return and deletion']],
      { clauseNumber: '4.3' }
    ),
    block('d3_p4_return', 4, termination, 'paragraph', [
      [
        '终止后，乙方应按双方确认的格式提供甲方数据及必要的导出说明。',
        'After termination, Party B shall provide Party A’s data in the agreed format together with the necessary export instructions.',
      ],
      [
        '移交完成后，乙方应清理仍由其控制的副本，法律另有保存要求的除外。',
        'After handover, Party B shall delete copies it still controls, subject to applicable statutory retention requirements.',
      ],
      [
        '乙方应书面确认清理范围和完成日期，并说明依法保留副本的到期时间。',
        'Party B shall confirm the scope and date of deletion in writing and state when copies retained by law will expire.',
      ],
    ]),
    table('d3_p4_event_schedule', 4, termination, [
      [
        ['事件类型', 'Event type'],
        ['处理依据', 'Handling reference'],
      ],
      [forceMajeure, ['第4.1条', 'Article 4.1']],
      [
        ['重大违约', 'Material breach'],
        ['第4.2条', 'Article 4.2'],
      ],
    ]),

    block('d3_p5_heading', 5, appendix, 'heading_2', [
      ['附录 A：标准日志架构', 'Appendix A: Standard Log Schemas'],
    ]),
    block('d3_p5_subheading', 5, appendix, 'heading_3', [['A.1 事件日志', 'A.1 Event log']], {
      clauseNumber: 'A.1',
    }),
    block('d3_p5_schema_intro', 5, appendix, 'paragraph', [
      [
        '事件日志记录认证、配置变更和资源管理操作；每条日志应包含以下必填字段。',
        'Event logs record authentication, configuration changes, and resource management operations. Each entry must contain the following required fields.',
      ],
      [
        '可选字段缺少取值时应省略字段，不得使用占位符。',
        'Omit optional fields when they have no value and avoid placeholders.',
      ],
      [
        '各系统应使用协调世界时记录时间，并保存原始事件编号供追溯。',
        'Use Coordinated Universal Time across systems and retain the original event identifier for traceability.',
      ],
    ]),
    table('d3_p5_schema', 5, appendix, [
      [
        ['字段名', 'Field'],
        ['数据类型', 'Type'],
        ['说明', 'Description'],
      ],
      [
        ['event_id', 'event_id'],
        ['字符串', 'String'],
        ['事件唯一标识', 'Unique event identifier'],
      ],
      [
        ['occurred_at', 'occurred_at'],
        ['时间戳', 'Timestamp'],
        ['事件发生时间（UTC）', 'Time of the event (UTC)'],
      ],
      [
        ['actor_id', 'actor_id'],
        ['字符串', 'String'],
        ['经脱敏的操作主体标识', 'De-identified actor identifier'],
      ],
      [
        ['action', 'action'],
        ['枚举', 'Enum'],
        ['操作类别', 'Category of operation'],
      ],
      [
        ['result', 'result'],
        ['枚举', 'Enum'],
        ['操作结果', 'Outcome of the operation'],
      ],
    ]),
    block('d3_p5_schema_rules', 5, appendix, 'paragraph', [
      [
        '同一事件在跨系统转发时，应保持事件编号不变。',
        'When forwarding an event across systems, preserve its event identifier.',
      ],
      [
        '事件明细不得写入口令、密钥或访问令牌。',
        'Event details must exclude passwords, secrets, and access tokens.',
      ],
      [
        '如需补录审计说明，应建立关联记录并保留原记录内容。',
        'To add audit information, create a linked record and preserve the original entry.',
      ],
    ]),

    block(
      'd3_p6_subheading',
      6,
      appendix,
      'heading_3',
      [['A.2 请求日志与传输规则', 'A.2 Request logs and transport rules']],
      { clauseNumber: 'A.2' }
    ),
    block('d3_p6_schema_intro', 6, appendix, 'paragraph', [
      [
        '请求日志应支持按服务、请求标识及时间范围检索。',
        'Request logs must support lookup by service, request identifier, and time range.',
      ],
      [
        '日志发送失败时，应记录重试状态，在恢复连通后按原事件顺序补发。',
        'On delivery failure, record the retry status and resend in the original event order when connectivity returns.',
      ],
      [
        '接收端应依据请求标识进行去重，避免因重试产生重复计量。',
        'The receiving system shall deduplicate entries by request identifier to prevent double counting after retries.',
      ],
    ]),
    table('d3_p6_schema', 6, appendix, [
      [
        ['字段名', 'Field'],
        ['数据类型', 'Type'],
        ['说明', 'Description'],
      ],
      [
        ['request_id', 'request_id'],
        ['字符串', 'String'],
        ['上游请求唯一标识', 'Unique identifier of the upstream request'],
      ],
      [
        ['service', 'service'],
        ['字符串', 'String'],
        ['处理请求的服务名称', 'Name of the service handling the request'],
      ],
      [
        ['status_code', 'status_code'],
        ['整数', 'Integer'],
        ['服务返回的状态码', 'Status code returned by the service'],
      ],
      [
        ['duration_ms', 'duration_ms'],
        ['整数', 'Integer'],
        ['请求处理时间（毫秒）', 'Request processing time in milliseconds'],
      ],
      [
        ['received_at', 'received_at'],
        ['时间戳', 'Timestamp'],
        ['服务接收时间（UTC）', 'Time the service received the request (UTC)'],
      ],
    ]),
    block(
      'd3_p6_requirements',
      6,
      appendix,
      'heading_3',
      [['A.3 交付核对', 'A.3 Delivery verification']],
      { clauseNumber: 'A.3' }
    ),
    block(
      'd3_p6_validation1',
      6,
      appendix,
      'list_item',
      [
        [
          '抽样核对事件与请求记录是否可按唯一标识关联。',
          'Sample event and request records to verify that they can be linked by unique identifier.',
        ],
      ],
      { listStyle: 'number', listNumber: 1 }
    ),
    block(
      'd3_p6_validation2',
      6,
      appendix,
      'list_item',
      [
        [
          '核验时间字段及状态码是否符合约定。',
          'Verify that timestamp fields and status codes meet the specifications.',
        ],
      ],
      { listStyle: 'number', listNumber: 2 }
    ),
    block(
      'd3_p6_validation3',
      6,
      appendix,
      'list_item',
      [
        [
          '记录解析失败的样本及修复结果。',
          'Record examples of parsing failures and the results of remediation.',
        ],
      ],
      { listLevel: 1 }
    ),
  ],
  comments: [],
  qaAlerts: [
    {
      id: 'd3_clause_mismatch',
      kind: 'numbering_or_numeric_mismatch',
      pageNumber: 3,
      sectionId: assurance,
      blockId: 'd3_p3_clause32',
      targetSentenceId: 'd3_p3_clause32_t1',
      label: 'Article number mismatch',
      zhSnippet: '第3.2条 服务等级与补偿',
      offendingToken: 'Article 3.4',
      suggestedFix: 'Article 3.2',
      status: 'unresolved',
    },
    {
      id: 'd3_sla_mismatch',
      kind: 'numbering_or_numeric_mismatch',
      pageNumber: 3,
      sectionId: assurance,
      blockId: 'd3_p3_sla',
      targetSentenceId: 'd3_p3_sla_r2_c2',
      label: 'SLA percentage mismatch',
      zhSnippet: '99.95%',
      offendingToken: '99.5%',
      suggestedFix: '99.95%',
      status: 'unresolved',
    },
  ],
}
