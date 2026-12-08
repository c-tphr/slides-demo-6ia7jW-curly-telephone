import type { DocBlock, DocumentData } from '../model'
import { sampleBlock as block, type SampleSentence } from './build'

const notice = 'd2-notice'
const regional = 'd2-regional'
const operations = 'd2-operations'
const implementation = 'd2-implementation'

function pdfVariant(
  id: string,
  pageNumber: number,
  sectionId: string,
  type: DocBlock['type'],
  cleanLines: SampleSentence[],
  extraction: string[],
  metadata: Parameters<typeof block>[5]
): DocBlock {
  const base = block(id, pageNumber, sectionId, type, cleanLines, metadata)
  return {
    ...base,
    targetSentencesVlm: base.targetSentencesDefault,
    targetSentencesDefault: base.targetSentencesDefault.map((sentence, index) => ({
      ...sentence,
      enText: extraction[index],
    })),
  }
}

const runningHeaders = [notice, regional, operations, implementation].map((sectionId, index) =>
  block(
    `d2_p${index + 1}_running`,
    index + 1,
    sectionId,
    'paragraph',
    [[`内部传阅 · 第${index + 1}页`, `For internal circulation · Page ${index + 1}`]],
    { isRunningHeaderFooter: true, targetSentencesDefault: [], baselineOrder: 0 }
  )
)
const sidebarNoteZh = '本页所称“可调度容量”，指已完成接入验收、可由市级平台统一分配的可用算力。'
const sidebarNoteEn =
  '“Dispatchable capacity” means available compute capacity that has passed onboarding acceptance and can be allocated centrally by the municipal platform.'

export const computeNotice: DocumentData = {
  id: '84dc2026-0002-4000-8000-000000000002',
  filename: '关于推进算力基础设施建设的通知.pdf',
  format: 'pdf',
  titleZh: '关于推进算力基础设施建设的通知',
  titleEn: 'Official Policy Notice on Compute Infrastructure',
  description:
    'Inspect a red-header policy notice with two-column pages, a capacity diagram, and an official seal.',
  pageCount: 4,
  hasTrackChanges: false,
  trackChangesCount: 0,
  vlmRecommendedPages: [2, 3, 4],
  sections: [
    {
      id: notice,
      titleZh: '一、总体安排',
      titleEn: '1. Overall arrangements',
      level: 1,
      startPage: 1,
      endPage: 1,
    },
    {
      id: regional,
      titleZh: '二、统筹规划与建设',
      titleEn: '2. Planning and construction',
      level: 1,
      startPage: 2,
      endPage: 2,
    },
    {
      id: operations,
      titleZh: '三、接入验收与运行调度',
      titleEn: '3. Onboarding, acceptance, and dispatch',
      level: 1,
      startPage: 3,
      endPage: 3,
    },
    {
      id: implementation,
      titleZh: '四、组织实施',
      titleEn: '4. Implementation',
      level: 1,
      startPage: 4,
      endPage: 4,
    },
  ],
  blocks: [
    runningHeaders[0],
    block('d2_p1_masthead', 1, notice, 'heading_1', [
      [
        '澄港市工业和信息化局文件',
        'Chenggang Municipal Bureau of Industry and Information Technology',
      ],
    ]),
    block('d2_p1_reference', 1, notice, 'paragraph', [
      ['澄工信发〔2026〕18号', 'Chenggang Industry and IT Notice No. 18 [2026]'],
    ]),
    block('d2_p1_title', 1, notice, 'heading_1', [
      [
        '关于推进算力基础设施建设的通知',
        'Notice on Advancing the Development of Compute Infrastructure',
      ],
    ]),
    block('d2_p1_recipients', 1, notice, 'paragraph', [
      [
        '各区人民政府，市有关单位，各算力服务运营单位：',
        'To all district governments, relevant municipal bodies, and compute service operators:',
      ],
    ]),
    block('d2_p1_context', 1, notice, 'paragraph', [
      [
        '为提升全市算力资源的使用效率，推动公共服务和产业应用共享基础设施，现就有关事项通知如下。',
        'To improve the use of citywide compute resources and promote shared infrastructure for public services and industry, the Bureau issues the following requirements.',
      ],
      [
        '各单位应依据实际业务负载安排项目建设，避免同类设施重复投入。',
        'Plan new facilities around actual workloads and avoid duplicate investment in equivalent infrastructure.',
      ],
    ]),
    block('d2_p1_heading', 1, notice, 'heading_2', [['一、总体安排', '1. Overall arrangements']]),
    block('d2_p1_objective', 1, notice, 'paragraph', [
      [
        '建立覆盖资源登记、需求撮合和使用核验的全市统一工作机制。',
        'Establish a citywide process for registering resources, matching demand to capacity, and verifying usage.',
      ],
      [
        '优先接入已建成并具备服务能力的节点，统筹安排新建、改造和扩容项目。',
        'Prioritize onboarding existing nodes that are ready to provide services, and coordinate construction, retrofit, and expansion projects.',
      ],
      [
        '涉及跨区调用的资源，由运营单位通过市级调度平台发布可用时段和服务条件。',
        'For resources available to other districts, operators should publish availability windows and service conditions through the municipal scheduling platform.',
      ],
    ]),

    runningHeaders[1],
    block(
      'd2_p2_heading',
      2,
      regional,
      'heading_2',
      [['二、统筹规划与建设', '2. Planning and construction']],
      { baselineOrder: 1 }
    ),
    block(
      'd2_p2_inventory_heading',
      2,
      regional,
      'heading_3',
      [['（一）存量资源摸底', '(1) Inventory of existing resources']],
      { sourceColumn: 1, baselineOrder: 2 }
    ),
    block(
      'd2_p2_inventory',
      2,
      regional,
      'paragraph',
      [
        [
          '各区应梳理已投运的通用算力、智能算力和存储资源，核对设备台账、峰值负载和可服务时段。',
          'Districts should inventory operational general-purpose compute, accelerated compute, and storage, verifying equipment records, peak loads, and service windows.',
        ],
        [
          '在建项目应单独填报，明确预计投运时间及主要服务对象。',
          'Report projects under construction separately, with the planned in-service date and intended users.',
        ],
        [
          '同一机房由多个主体运营的，由场地管理单位牵头汇总。',
          'Where several operators share a facility, its manager should consolidate their submissions.',
        ],
      ],
      { sourceColumn: 1, baselineOrder: 4 }
    ),
    block(
      'd2_p2_capacity',
      2,
      regional,
      'paragraph',
      [
        [
          '资源台账应区分已承诺容量和可调度容量。',
          'The resource register must distinguish committed capacity from dispatchable capacity.',
        ],
        [
          '运营单位应按月更新资源可用情况，数据以调度平台确认结果为准。',
          'Operators should update availability monthly, using the figures confirmed by the scheduling platform.',
        ],
      ],
      { sourceColumn: 1, baselineOrder: 6 }
    ),
    block(
      'd2_p2_construction_heading',
      2,
      regional,
      'heading_3',
      [['（二）增量建设与审查', '(2) New capacity and project review']],
      { sourceColumn: 2, baselineOrder: 3 }
    ),
    block(
      'd2_p2_construction',
      2,
      regional,
      'paragraph',
      [
        [
          '确需新建的项目，应说明现有资源不能满足需求的原因，并提供网络接入、电力保障及能效测算方案。',
          'For new facilities, explain why existing resources cannot meet demand and provide network access, power supply, and estimated energy efficiency plans.',
        ],
        [
          '可依托现有设施扩容的，应优先复用机房、电力和运维能力。',
          'Where an existing site can be expanded, give priority to reusing its facility, power, and operations capacity.',
        ],
        [
          '纳入计划的项目应同步明确验收指标和运行责任。',
          'For projects accepted into the plan, specify acceptance criteria and operating responsibilities at the same time.',
        ],
      ],
      { sourceColumn: 2, baselineOrder: 5 }
    ),
    pdfVariant(
      'd2_p2_sidebar',
      2,
      regional,
      'callout_sidebar',
      [
        [
          '填报口径｜可调度容量',
          'Reporting standard · Dispatchable capacity',
          { footnoteRefs: [1] },
        ],
        [
          '报送台账时须注明测算日期、主要负载和容量计量单位。',
          'Include the calculation date, principal workload, and unit of capacity in each register submission.',
        ],
        [
          '已预留但尚未验收的容量不得计入。',
          'Exclude reserved capacity that has yet to pass acceptance.',
        ],
      ],
      [
        'Reporting | capacity dispatch calculation —',
        'Major load / register, unit dates submitted.',
        'Reserved acceptance pending into capacity excluded.',
      ],
      { sourceColumn: 2, baselineOrder: 7 }
    ),
    block('d2_p2_note', 2, regional, 'footnote', [[sidebarNoteZh, sidebarNoteEn]], {
      footnoteIndex: 1,
      targetSentencesDefault: [],
      baselineOrder: 8,
    }),

    runningHeaders[2],
    block(
      'd2_p3_heading',
      3,
      operations,
      'heading_2',
      [['三、接入验收与运行调度', '3. Onboarding, acceptance, and dispatch']],
      { baselineOrder: 1 }
    ),
    block(
      'd2_p3_accept_heading',
      3,
      operations,
      'heading_3',
      [['（一）接入与验收', '(1) Onboarding and acceptance']],
      { sourceColumn: 1, baselineOrder: 2 }
    ),
    block(
      'd2_p3_onboard',
      3,
      operations,
      'paragraph',
      [
        [
          '运营单位申请接入时，应提交资源说明、服务等级承诺和应急联系人。',
          'At onboarding, operators must submit a resource description, service-level commitments, and emergency contact details.',
        ],
        [
          '市级平台组织连通性测试及负载试运行，通过验收后方可发布资源。',
          'The municipal platform conducts connectivity tests and trial runs under load. Resources can be listed once they pass acceptance.',
        ],
        [
          '验收材料由平台按节点归档，并纳入例行抽查。',
          'The platform files acceptance records by node for routine spot checks.',
        ],
      ],
      { sourceColumn: 1, baselineOrder: 4 }
    ),
    block(
      'd2_p3_dispatch_heading',
      3,
      operations,
      'heading_3',
      [['（二）调度与回传', '(2) Dispatch and reporting']],
      { sourceColumn: 2, baselineOrder: 3 }
    ),
    block(
      'd2_p3_dispatch',
      3,
      operations,
      'paragraph',
      [
        [
          '申请单位在市级平台提交负载类型、时段和预计用量，由平台匹配符合服务条件的节点。',
          'Applicants submit workload type, time window, and estimated usage, and the municipal platform matches them to eligible nodes.',
        ],
        [
          '运营单位须反馈任务受理、资源交付和实际用量，供结算与调度评估使用。',
          'Operators must report job acceptance, capacity delivered, and actual usage for billing and dispatch review.',
        ],
        [
          '供需不匹配时，平台应提示申请单位调整时段或配置。',
          'If available capacity cannot meet demand, the platform should prompt applicants to adjust their time window or configuration.',
        ],
      ],
      { sourceColumn: 2, baselineOrder: 5 }
    ),
    pdfVariant(
      'd2_p3_architecture',
      3,
      operations,
      'visual_summary',
      [
        [
          '图 1 · 市级算力资源接入与调度架构',
          'Figure 1. Municipal compute onboarding and dispatch',
        ],
        [
          '资源池：通用算力、智能算力和存储资源统一登记。',
          'Register general-purpose compute, accelerated compute, and storage in a shared resource pool.',
        ],
        [
          '市级调度平台：先验收，再按负载、优先级和时间窗口分配容量。',
          'Validate each resource before allocating capacity by workload, priority, and time window.',
        ],
        [
          '服务端：将分配结果下发给运营单位，并回收交付和用量记录。',
          'Send allocations to operators and collect delivery and usage records.',
        ],
      ],
      [
        'Figure 1 · Dispatch onboarding resources / municipal',
        'General-purpose, accelerated, storage — resource pool registered.',
        'Service allocation load priority window acceptance city.',
        'Delivery usage feedback sent back — operators.',
      ],
      {
        baselineOrder: 6,
        visualMeta: {
          assetSvgKey: 'architecture',
          captionZh: '图 1 · 市级算力资源接入与调度架构',
          captionEn: 'Figure 1. Municipal compute onboarding and dispatch',
        },
      }
    ),

    runningHeaders[3],
    block(
      'd2_p4_heading',
      4,
      implementation,
      'heading_2',
      [['四、组织实施', '4. Implementation']],
      { baselineOrder: 1 }
    ),
    block(
      'd2_p4_roles',
      4,
      implementation,
      'paragraph',
      [
        [
          '市工业和信息化局负责政策统筹和执行监督，市级调度平台承担技术支撑和日常运营。',
          'The Municipal Bureau of Industry and Information Technology coordinates policy and oversees implementation. The municipal scheduling platform provides technical support and runs day-to-day operations.',
        ],
        [
          '各区应明确牵头部门，汇总辖区项目进展和资源接入情况。',
          'Districts should designate a lead department to consolidate project progress and onboarding status in their area.',
        ],
        [
          '各运营单位应及时报告节点停运、资源变化和可能影响跨区调度的重大事项。',
          'Operators should promptly report node outages, changes to resources, and major issues that may affect scheduling across districts.',
        ],
      ],
      { baselineOrder: 2 }
    ),
    block(
      'd2_p4_submission',
      4,
      implementation,
      'paragraph',
      [
        [
          '请各区于2026年11月20日前将首批算力资源台账及项目清单报送市工业和信息化局。',
          'Submit the first resource inventory and project list to the Municipal Bureau of Industry and Information Technology by November 20, 2026.',
        ],
        ['本通知自印发之日起施行。', 'This notice takes effect on the date of issuance.'],
      ],
      { baselineOrder: 3 }
    ),
    block(
      'd2_p4_signature',
      4,
      implementation,
      'paragraph',
      [
        [
          '澄港市工业和信息化局',
          'Chenggang Municipal Bureau of Industry and Information Technology',
        ],
        ['2026年10月14日', 'October 14, 2026'],
      ],
      { baselineOrder: 4 }
    ),
    pdfVariant(
      'd2_p4_seal',
      4,
      implementation,
      'official_seal',
      [
        [
          '澄港市工业和信息化局公章 · 2026年10月14日',
          'Official Red Seal: Chenggang Municipal Bureau of Industry and Information Technology — dated October 14, 2026',
        ],
      ],
      ['Seal / industry / Chenggang / information 2026 10 14'],
      {
        baselineOrder: 5,
        visualMeta: {
          assetSvgKey: 'seal',
          sealTranscriptionEn:
            'Official Red Seal: Chenggang Municipal Bureau of Industry and Information Technology — dated October 14, 2026',
        },
      }
    ),
  ],
  comments: [],
  qaAlerts: [
    {
      id: 'd2_omitted_sidebar_note',
      kind: 'omitted_block',
      pageNumber: 2,
      sectionId: regional,
      blockId: 'd2_p2_note',
      label: 'Sidebar footnote omitted',
      zhSnippet: sidebarNoteZh,
      suggestedFix: sidebarNoteEn,
      status: 'unresolved',
    },
    ...runningHeaders.map((header) => ({
      id: `${header.id}_omitted`,
      kind: 'omitted_block' as const,
      pageNumber: header.pageNumber,
      sectionId: header.sectionId,
      blockId: header.id,
      label: 'Running header omitted',
      zhSnippet: header.sourceSentences[0].zhText,
      suggestedFix: `For internal circulation · Page ${header.pageNumber}`,
      status: 'unresolved' as const,
    })),
  ],
}
