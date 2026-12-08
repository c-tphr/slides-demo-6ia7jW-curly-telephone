import type { DocumentData } from '../model'
import { sampleBlock as block, sampleTable as table } from './build'

const scope = 'd1-scope'
const classification = 'd1-classification'
const compliance = 'd1-compliance'
const rollout = 'd1-rollout'

const summary = block('d1_p1_summary', 1, scope, 'paragraph', [
  [
    '数据安全治理的首要任务是明确数据资产的责任归属。',
    'The first priority in data security governance is to establish who is accountable for each data asset.',
  ],
  [
    '各单位应建立覆盖采集、存储、使用、共享和销毁的数据台账，并将责任落实到具体岗位。',
    'Each unit should keep a data register that covers collection, storage, use, sharing, and disposal.',
  ],
  [
    '涉及跨部门共享的，还应在交付前确认接收方、处理目的和保存期限。',
    'Before sharing data across departments, confirm the recipient, processing purpose, and retention period.',
  ],
  [
    '核心数据目录由数据治理委员会按季度审定。',
    'The Data Governance Committee approves the catalog of core data quarterly.',
    { commentIds: ['d1_comment_scope'] },
  ],
  [
    '目录调整应同步通知业务负责人。',
    'Business owners should be notified of changes to the catalog.',
  ],
])

const [priority, register, crossDepartment, approval, notification] = summary.targetSentencesDefault
summary.targetSentencesDefault = [
  priority,
  register,
  {
    ...register,
    id: 'd1_p1_summary_t2b',
    enText: 'Assign responsibility for each stage to a designated role.',
  },
  crossDepartment,
  {
    ...approval,
    sourceSentenceIds: [...approval.sourceSentenceIds, ...notification.sourceSentenceIds],
    enText:
      'The Data Governance Committee approves the catalog of core data quarterly and informs business owners when it changes.',
  },
]

export const whitepaper: DocumentData = {
  id: '84dc2026-0001-4000-8000-000000000001',
  filename: '2026_数据安全治理白皮书.docx',
  format: 'docx',
  titleZh: '2026 数据安全治理白皮书',
  titleEn: '2026 Data Security Governance Whitepaper',
  description:
    'Review policy prose, nested controls, a compliance matrix, tracked revisions, and anchored Word comments.',
  pageCount: 4,
  hasTrackChanges: true,
  trackChangesCount: 3,
  vlmRecommendedPages: [],
  sections: [
    {
      id: scope,
      titleZh: '一、治理目标与适用范围',
      titleEn: '1. Objectives and scope',
      level: 1,
      startPage: 1,
      endPage: 1,
    },
    {
      id: classification,
      titleZh: '二、数据分类分级与访问控制',
      titleEn: '2. Data classification and access control',
      level: 1,
      startPage: 2,
      endPage: 2,
    },
    {
      id: compliance,
      titleZh: '三、合规核验与审计',
      titleEn: '3. Compliance verification and audit',
      level: 1,
      startPage: 3,
      endPage: 3,
    },
    {
      id: rollout,
      titleZh: '四、实施计划与持续改进',
      titleEn: '4. Rollout and continual improvement',
      level: 1,
      startPage: 4,
      endPage: 4,
    },
  ],
  blocks: [
    block('d1_p1_title', 1, scope, 'heading_1', [
      ['2026 数据安全治理白皮书', '2026 Data Security Governance Whitepaper'],
    ]),
    block('d1_p1_metadata', 1, scope, 'paragraph', [
      [
        '数据治理委员会 · 政策研究组 · 2026年9月',
        'Data Governance Committee · Policy Research Group · September 2026',
      ],
    ]),
    block('d1_p1_heading', 1, scope, 'heading_2', [
      ['一、治理目标与适用范围', '1. Objectives and scope'],
    ]),
    summary,
    block('d1_p1_subheading', 1, scope, 'heading_3', [
      ['1.1 适用对象', '1.1 Who and what is covered'],
    ]),
    block('d1_p1_scope', 1, scope, 'paragraph', [
      [
        '本白皮书适用于集团总部、所属单位及受托处理集团数据的服务机构。',
        'This whitepaper applies to headquarters, affiliated units, and service providers that process data on behalf of the group.',
      ],
      [
        '涉及个人信息或重要数据的，应同时遵守适用法律和行业监管要求。',
        'Processing of personal information or important data must also meet applicable statutory and sector-specific requirements.',
        { footnoteRefs: [1] },
      ],
      [
        '对无法直接纳入统一平台的业务系统，主管单位应建立本地台账并定期向集团报送。',
        'For business systems that cannot be integrated with the central platform, the responsible unit should maintain a local register and report to the group regularly.',
      ],
    ]),
    block(
      'd1_p1_note',
      1,
      scope,
      'footnote',
      [
        [
          '本白皮书所称“重要数据”，以适用的行业或地区重要数据目录为准。',
          'In this whitepaper, “important data” means data designated as such in the applicable sectoral or regional catalog.',
        ],
      ],
      { footnoteIndex: 1 }
    ),

    block('d1_p2_heading', 2, classification, 'heading_2', [
      ['二、数据分类分级与访问控制', '2. Data classification and access control'],
    ]),
    block('d1_p2_classify', 2, classification, 'paragraph', [
      [
        '各单位应完成分类与定级（数据分类分级），并将结果记录在统一的数据目录中。',
        'Each unit should assign a category and protection level to its data（数据分类分级）and record the results in the central data catalog.',
      ],
      [
        '评估应结合数据的使用场景、影响范围以及泄露、篡改或不可用时可能造成的损害。',
        'The assessment should consider the use case, scope of impact, and potential harm from disclosure, tampering, or unavailability.',
      ],
      [
        '同一数据集确有多种用途的，应按其中风险最高的用途确定保护等级。',
        'Where a dataset serves multiple purposes, apply the protection level associated with the highest-risk use.',
      ],
      [
        '分类结果应随业务场景变化及时复核。',
        'Review classification decisions promptly when business use changes.',
      ],
    ]),
    block('d1_p2_subheading', 2, classification, 'heading_3', [
      ['2.1 访问授权与复核', '2.1 Access authorization and review'],
    ]),
    block('d1_p2_access', 2, classification, 'list_item', [
      [
        '最小权限：按岗位职责授权，临时权限应设置到期时间。',
        'Least privilege. Grant access based on job responsibilities and set an expiry time for temporary access.',
      ],
    ]),
    block(
      'd1_p2_access_nested',
      2,
      classification,
      'list_item',
      [
        [
          '高权限账户须由业务负责人和信息安全负责人双人审批。',
          'Privileged accounts require approval from both the business owner and the information security lead.',
        ],
      ],
      { listLevel: 1 }
    ),
    block('d1_p2_review', 2, classification, 'list_item', [
      [
        '存量权限至少每年复核一次。',
        'Review existing access rights at least once a year.',
        { revisionTag: 'deleted' },
      ],
      [
        '存量权限至少每季度复核一次。',
        'Review existing access rights at least quarterly.',
        { revisionTag: 'inserted' },
      ],
    ]),
    block(
      'd1_p2_review_nested',
      2,
      classification,
      'list_item',
      [
        [
          '离岗、转岗或项目结束后，应及时注销不再需要的账号和访问权限。',
          'When an employee leaves, changes role, or completes a project, promptly revoke accounts and access they no longer need.',
        ],
      ],
      { listLevel: 1 }
    ),
    block('d1_p2_share', 2, classification, 'paragraph', [
      [
        '对外提供数据前，应核验合同约定、接收方防护措施和实际交付范围。',
        'Before transferring data externally, verify the contractual terms, the recipient’s safeguards, and which data will be transferred.',
      ],
      [
        '可使用脱敏数据满足业务需求的，应优先采用脱敏副本；交付方应保留审批和交接记录。',
        'Use a de-identified copy where it meets the business need, and retain approval and handover records.',
      ],
    ]),

    block('d1_p3_heading', 3, compliance, 'heading_2', [
      ['三、合规核验与审计', '3. Compliance verification and audit'],
    ]),
    block('d1_p3_controls', 3, compliance, 'paragraph', [
      [
        '各单位应按下表归集证据，并在检查前向审计组提交可复核的原始记录。',
        'Each unit should gather the evidence listed below and provide the audit team with verifiable original records before inspection.',
      ],
      [
        '证据留存期限从业务记录生成之日起计算。',
        'The retention period starts on the date the business record is created.',
        { commentIds: ['d1_comment_retention'] },
      ],
      [
        '对重复缺陷，应完整记录责任部门、整改期限和复核结果。',
        'For recurring deficiencies, record the department responsible, the remediation deadline, and the verification results.',
      ],
    ]),
    block('d1_p3_subheading', 3, compliance, 'heading_3', [
      ['3.1 合规核验矩阵', '3.1 Compliance verification matrix'],
    ]),
    table('d1_p3_matrix', 3, compliance, [
      [
        ['核验项目', 'Control'],
        ['责任单位', 'Owner'],
        ['复核频次', 'Frequency'],
        ['证据记录', 'Evidence'],
      ],
      [
        ['资产台账', 'Data register'],
        ['业务管理部门', 'Business operations'],
        ['每季度', 'Quarterly'],
        ['资产清单、变更记录', 'Asset inventory and change log'],
      ],
      [
        ['高权限账户', 'Privileged accounts'],
        ['信息安全部', 'Information Security'],
        ['每季度', 'Quarterly'],
        ['授权审批、登录抽查记录', 'Approval records and sampled sign-in logs'],
      ],
      [
        ['对外数据交付', 'External data transfers'],
        ['数据合规组', 'Data Compliance'],
        ['逐笔核验', 'Per transfer'],
        ['交付清单、接收确认', 'Transfer manifest and receipt acknowledgment'],
      ],
      [
        ['备份恢复演练', 'Backup recovery exercise'],
        ['平台运维部', 'Platform Operations'],
        ['每半年', 'Semiannual'],
        ['演练报告、恢复时长', 'Exercise report and time to restore'],
      ],
    ]),
    block('d1_p3_audit', 3, compliance, 'paragraph', [
      [
        '首次发现的低风险问题，可纳入常规整改。',
        'A low-risk finding identified for the first time can follow the standard remediation process.',
      ],
      [
        '发现涉及重要数据的系统性缺陷时，应立即报送数据治理委员会，并暂停受影响的交付活动。',
        'Report systemic weaknesses involving important data to the Data Governance Committee immediately and suspend the affected transfers.',
      ],
    ]),

    block('d1_p4_heading', 4, rollout, 'heading_2', [
      ['四、实施计划与持续改进', '4. Rollout and continual improvement'],
    ]),
    block('d1_p4_rollout', 4, rollout, 'paragraph', [
      [
        '试点单位应于2026年11月30日前完成资产盘点，并将未纳入目录的数据集列入补录清单。',
        'Pilot units should complete their inventories by November 30, 2026, and list datasets still pending entry in the catalog.',
      ],
      [
        '推广阶段由集团统一发布实施模板，所属单位可结合本地职责细化操作流程。',
        'During rollout, the group will issue standard implementation templates for affiliated units to adapt to their local responsibilities.',
      ],
      [
        '委员会应在试点结束后公布共性问题及整改要求。',
        'After the pilot, the Committee should publish the common findings and remediation requirements.',
        { revisionTag: 'inserted' },
      ],
      [
        '下一个评估周期应复核整改效果，并将达标情况纳入年度治理报告。',
        'The next review cycle should verify the effectiveness of remediation and document compliance in the annual governance report.',
      ],
    ]),
    block(
      'd1_p4_cycle',
      4,
      rollout,
      'visual_kept',
      [['图 1 · 数据安全治理实施周期', 'Figure 1. Data security governance implementation cycle']],
      {
        visualMeta: {
          assetSvgKey: 'governance-cycle',
          captionZh: '图 1 · 数据安全治理实施周期',
          captionEn: 'Figure 1. Data security governance implementation cycle',
        },
      }
    ),
    block('d1_p4_subheading', 4, rollout, 'heading_3', [
      ['4.1 事件报告与经验反馈', '4.1 Incident reporting and lessons learned'],
    ]),
    block('d1_p4_incidents', 4, rollout, 'paragraph', [
      [
        '事件发生后，应记录影响范围、处置时间线和剩余风险。',
        'Following an incident, document the impact, response timeline, and residual risk.',
      ],
      [
        '演练和实际事件的复盘成果应进入改进台账。',
        'Record lessons from exercises and incident reviews in the improvement register.',
        { footnoteRefs: [2] },
      ],
      [
        '复盘涉及外部服务方的，应明确双方整改责任及验收标准。',
        'Where a review involves an external service provider, define each party’s remediation responsibilities and the acceptance criteria.',
      ],
    ]),
    block(
      'd1_p4_note',
      4,
      rollout,
      'footnote',
      [
        [
          '改进台账应定期检查，仅在责任部门提交验证证据后方可结项。',
          'Review the improvement register periodically and close an item only after the responsible department supplies verification evidence.',
        ],
      ],
      { footnoteIndex: 2 }
    ),
  ],
  comments: [
    {
      id: 'd1_comment_scope',
      pageNumber: 1,
      blockId: 'd1_p1_summary',
      targetSentenceId: 'd1_p1_summary_t4',
      author: '林晓 · Lin Xiao',
      timestamp: '2026-09-09T02:20:00Z',
      quoteEn: 'approves the catalog of core data quarterly',
      zhText: '请明确这是委员会审定的频次。目录的日常维护仍由各单位负责。',
      enText:
        'Please clarify that this is the frequency of Committee approval. Day-to-day catalog maintenance remains with each unit.',
    },
    {
      id: 'd1_comment_retention',
      pageNumber: 3,
      blockId: 'd1_p3_controls',
      targetSentenceId: 'd1_p3_controls_t2',
      author: '周妍 · Zhou Yan',
      timestamp: '2026-09-11T06:45:00Z',
      quoteEn: 'starts on the date the business record is created',
      zhText: '请与档案管理办法核对起算日期，确认系统导出的副本也适用同一规则。',
      enText:
        'Please check the start date against the records policy and confirm that the same rule applies to copies exported from the system.',
    },
  ],
  qaAlerts: [
    {
      id: 'd1_residue_classification',
      kind: 'cjk_residue',
      pageNumber: 2,
      sectionId: classification,
      blockId: 'd1_p2_classify',
      targetSentenceId: 'd1_p2_classify_t1',
      label: 'Untranslated CJK text',
      zhSnippet: '各单位应完成分类与定级（数据分类分级）',
      offendingToken: '（数据分类分级）',
      suggestedFix: ' (data classification and grading) ',
      status: 'unresolved',
    },
  ],
}
