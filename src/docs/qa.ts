import { newRevision, editReviewedItem } from './review'
import type { DocQaAlert, DocState, LiveBlock } from './model'
import { docIngestionService, replaceSegments, segmentsOf } from './services'

export interface Issue extends DocQaAlert {
  replacementText?: string
}
const chinese = /[\u4e00-\u9fff]+/g
const month =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
const numbers = new RegExp(
  '\\b(?:' +
    month +
    '\\.?\\s+(?:\\d{1,2}(?:st|nd|rd|th)?,?\\s+)?\\d{4}|\\d{1,2}\\s+' +
    month +
    '\\.?\\s+\\d{4})\\b|\\d{4}-\\d{2}-\\d{2}|\\d+(?:[.,]\\d+)*(?:\\s*%)?',
  'gi'
)
function tokenKey(value: string) {
  if (/[A-Za-z]/.test(value) || /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const time = Date.parse(value.replace(/(\d)(st|nd|rd|th)/gi, '$1') + ' UTC')
    if (Number.isFinite(time)) return new Date(time).toISOString().slice(0, 10)
  }
  return value.replaceAll(' ', '')
}
const dictionary: Record<string, string> = {
  数据分类分级: 'data classification and grading',
  数据: 'data',
  安全: 'security',
  测试: 'test',
  中文: 'Chinese',
  中文测试: 'Chinese test',
  上海: 'Shanghai',
  北京: 'Beijing',
  不可抗力事件: 'force majeure event',
  合规: 'compliance',
  中华人民共和国: 'People’s Republic of China',
}
function tokens(text: string) {
  return text.match(numbers)?.map((t) => t.trim()) ?? []
}

export function issuesFor(state: DocState): Issue[] {
  const issues: Issue[] = []
  const fixtureDoc = docIngestionService.loadDocument(state.id)
  for (const block of state.blocks) {
    if (block.dismissed) continue
    const seeds = fixtureDoc.qaAlerts.filter((q) => q.blockId === block.id)
    const common = {
      blockId: block.id,
      pageNumber: block.pageNumber,
      sectionId: block.sectionId,
      status: 'unresolved' as const,
    }
    const entries = segmentsOf(block)
    if (!entries.length && !block.tableRows) {
      const seed = seeds.find((q) => q.kind === 'omitted_block')
      issues.push({
        ...common,
        id: 'missing/' + block.id,
        kind: 'omitted_block',
        label: block.isRunningHeaderFooter
          ? 'Unmapped running header'
          : 'Omitted ' + (block.type === 'footnote' ? 'footnote' : 'block'),
        zhSnippet: block.sourceSentences.map((s) => s.zhText).join(''),
        ...seed,
        suggestedFix:
          seed?.suggestedFix ?? block.targetSentencesDefault.map((s) => s.enText).join(' '),
      })
      continue
    }
    for (const e of entries) {
      if (!e.en.trim()) {
        const seed = seeds.find((q) => q.kind === 'omitted_block' && q.targetSentenceId === e.id)
        issues.push({
          ...common,
          kind: 'omitted_block',
          id: 'missing/' + e.id,
          targetSentenceId: e.id,
          label: block.tableRows ? 'Omitted table cell' : 'Omitted sentence',
          zhSnippet: e.zh,
          ...seed,
          suggestedFix:
            seed?.suggestedFix ??
            block.targetSentencesDefault.find((s) => s.id === e.id)?.enText ??
            fixtureDoc.blocks
              .find((b) => b.id === block.id)
              ?.tableRows?.flatMap((r) => r.cells)
              .find((c) => c.id === e.id)?.enText ??
            '',
        })
        continue
      }
      for (const term of new Set(e.en.match(chinese) ?? [])) {
        const seed = seeds.find((q) => q.kind === 'cjk_residue' && q.offendingToken?.includes(term))
        const token =
          seed?.offendingToken && e.en.includes(seed.offendingToken) ? seed.offendingToken : term
        const phrase =
          dictionary[term] ??
          state.blocks
            .flatMap(segmentsOf)
            .find((s) => s.zh.replace(/[。；，]/g, '') === term && !s.en.match(chinese))?.en
        issues.push({
          ...common,
          kind: 'cjk_residue',
          id: 'cjk/' + e.id + '/' + token,
          targetSentenceId: e.id,
          label: 'Untranslated Chinese',
          zhSnippet: e.zh,
          offendingToken: token,
          suggestedFix: seed?.suggestedFix ?? phrase,
        })
      }
    }
    // Compare numbers across each alignment group so a split or merge keeps its original evidence.
    const pending = entries.slice()
    while (pending.length) {
      const group = [pending.shift()!]
      for (let i = 0; i < group.length; i++) {
        for (let j = pending.length - 1; j >= 0; j--) {
          if (pending[j].sourceIds.some((id) => group[i].sourceIds.includes(id)))
            group.push(pending.splice(j, 1)[0])
        }
      }
      if (group.every((e) => !e.en.trim())) continue
      const ids = new Set(group.flatMap((e) => e.sourceIds))
      const fixture =
        (state.options.vlmPages.includes(block.pageNumber) && block.targetSentencesVlm) ||
        block.targetSentencesDefault
      const originals = fixture.filter((s) => s.sourceSentenceIds.some((id) => ids.has(id)))
      const cell = block.tableRows?.flatMap((r) => r.cells).find((c) => ids.has(c.id))
      // Fixture English supplies localized dates/units. Its known mistranslations are corrected
      // against the Chinese evidence before comparing the current live translation.
      let reference = cell?.zhText ?? originals.map((s) => s.enText).join(' ')
      for (const q of seeds.filter((s) => s.kind === 'numbering_or_numeric_mismatch')) {
        if (q.offendingToken && q.suggestedFix)
          reference = reference.replace(q.offendingToken, q.suggestedFix)
      }
      const expected = tokens(reference)
      const actual = group.flatMap((e) => tokens(e.en).map((token) => ({ token, e })))
      const unmatched = actual.slice(),
        missing: string[] = []
      for (const n of expected) {
        const at = unmatched.findIndex((v) => tokenKey(v.token) === tokenKey(n))
        if (at >= 0) unmatched.splice(at, 1)
        else missing.push(n)
      }
      const count = Math.max(unmatched.length, missing.length)
      for (let i = 0; i < count; i++) {
        const bad = unmatched[i],
          expectedToken = missing[i] ?? '',
          e = bad?.e ?? group[0]
        const seed = seeds.find(
          (s) =>
            s.kind === 'numbering_or_numeric_mismatch' &&
            s.offendingToken &&
            e.en.includes(s.offendingToken) &&
            s.suggestedFix &&
            tokens(s.suggestedFix).includes(expectedToken)
        )
        const offendingToken = seed?.offendingToken ?? bad?.token ?? '',
          suggestedFix = seed?.suggestedFix ?? expectedToken
        let replacementText = offendingToken ? e.en.replace(offendingToken, suggestedFix) : e.en
        if (!offendingToken) {
          // Reinsert the missing token beside its original word when that context survives.
          const at = reference.indexOf(expectedToken),
            nextWord = reference.slice(at + expectedToken.length).match(/^\s*([A-Za-z]+)/)?.[1]
          const loc = nextWord ? e.en.indexOf(nextWord) : -1
          replacementText =
            loc >= 0
              ? e.en.slice(0, loc) + expectedToken + ' ' + e.en.slice(loc)
              : e.en.trimEnd() + ' ' + expectedToken
        }
        issues.push({
          ...common,
          kind: 'numbering_or_numeric_mismatch',
          id: 'number/' + e.id + '/' + i,
          targetSentenceId: e.id,
          label: seed?.label ?? 'Numeric mismatch',
          zhSnippet: e.zh,
          offendingToken,
          suggestedFix,
          replacementText,
        })
      }
    }
  }
  return issues.filter((a) => !state.dismissedAlerts.includes(a.id))
}

export function resolveIssue(
  state: DocState,
  issue: Issue,
  dismiss = false,
  custom?: string
): DocState {
  const block = state.blocks.find((b) => b.id === issue.blockId)
  if (!block) return state
  if (dismiss) {
    if (issue.kind === 'omitted_block' && !issue.targetSentenceId)
      return {
        ...state,
        blocks: state.blocks.map((b) => (b.id === block.id ? { ...b, dismissed: true } : b)),
      }
    return { ...state, dismissedAlerts: [...state.dismissedAlerts, issue.id] }
  }
  const fix = custom ?? issue.suggestedFix ?? ''
  const entry = segmentsOf(block).find((s) => s.id === issue.targetSentenceId)
  if (entry) {
    const text =
      issue.replacementText ??
      (issue.offendingToken ? entry.en.replaceAll(issue.offendingToken, fix) : fix)
    return replaceSegments(state, new Set([entry.id]), text)
  }
  if (issue.kind !== 'omitted_block') return state
  const restored: LiveBlock = {
    ...block,
    targetSentences: [
      editReviewedItem(
        {
          id: block.id + '-restored',
          enText: '',
          sourceSentenceIds: block.sourceSentences.map((s) => s.id),
        },
        fix,
        state.reviewer.tracking ? newRevision(state.reviewer.author) : undefined
      ),
    ],
  }
  return { ...state, blocks: state.blocks.map((b) => (b.id === block.id ? restored : b)) }
}
