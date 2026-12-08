import './review.css'

export function SegmentContext({ source, target }: { source: string; target: string }) {
  return (
    <dl className="segment-context" aria-label="Full segment context">
      <div>
        <dt>Chinese source</dt>
        <dd lang="zh-CN">{source || 'No source text'}</dd>
      </div>
      <div>
        <dt>English translation</dt>
        <dd lang="en">{target || 'Empty translation'}</dd>
      </div>
    </dl>
  )
}
