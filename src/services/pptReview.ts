import JSZip from 'jszip'
import { formatFeedback, type FeedbackEntry } from '../review/model'

export interface SlideFeedback {
  slide: number
  x: number
  y: number
  entry: FeedbackEntry
}

const presentation = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const officeRelations = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/'
const mime = 'application/vnd.openxmlformats-officedocument.presentationml.'
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

function child(parent: Element, name: string, attributes: Record<string, string | number> = {}) {
  const element = parent.ownerDocument.createElementNS(parent.namespaceURI, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  return parent.appendChild(element)
}

async function readPart(zip: JSZip, path: string) {
  const xml = await zip.file(path)?.async('string')
  if (!xml) throw new Error('The PowerPoint package is missing ' + path)
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Invalid XML in ' + path)
  return doc.documentElement
}

function writePart(zip: JSZip, path: string, root: Element) {
  zip.file(path, declaration + new XMLSerializer().serializeToString(root))
}

function relationship(rels: Element, type: string, target: string) {
  const used = new Set(Array.from(rels.children, (el) => el.getAttribute('Id')))
  let id = 1
  while (used.has('rId' + id)) id++
  child(rels, 'Relationship', { Id: 'rId' + id, Type: officeRelations + type, Target: target })
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
}

function xmlText(text: string) {
  // The browser accepts pasted control characters that XML 1.0 cannot represent.
  return text.replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '�')
}

/** Add native PresentationML comments to a freshly generated deck, retaining its notes and graphics. */
export async function addPowerPointFeedback(
  bytes: ArrayBuffer,
  feedback: SlideFeedback[]
): Promise<Blob> {
  if (!feedback.length) return new Blob([bytes], { type: mime + 'presentation' })
  const zip = await JSZip.loadAsync(bytes)
  const [types, presentationRels] = await Promise.all([
    readPart(zip, '[Content_Types].xml'),
    readPart(zip, 'ppt/_rels/presentation.xml.rels'),
  ])
  const authorList = document.implementation.createDocument(
    presentation,
    'p:cmAuthorLst',
    null
  ).documentElement
  const authors = new Map<string, { id: number; count: number }>()
  const bySlide = new Map<number, SlideFeedback[]>()
  for (const item of feedback) {
    const group = bySlide.get(item.slide)
    if (group) group.push(item)
    else bySlide.set(item.slide, [item])
  }

  for (const [slide, group] of bySlide) {
    const root = document.implementation.createDocument(
      presentation,
      'p:cmLst',
      null
    ).documentElement
    for (const { entry, x, y } of group) {
      const name = xmlText(entry.author)
      let author = authors.get(name)
      if (!author) {
        author = { id: authors.size, count: 0 }
        authors.set(name, author)
      }
      const cm = child(root, 'p:cm', {
        authorId: author.id,
        dt: entry.timestamp,
        idx: ++author.count,
      })
      // Classic PowerPoint comment positions use eighths of a point (576 per inch).
      child(cm, 'p:pos', { x: Math.round(x * 576), y: Math.round(y * 576) })
      child(cm, 'p:text').textContent = xmlText(formatFeedback(entry))
    }
    const commentPath = 'ppt/comments/comment' + slide + '.xml'
    const relPath = 'ppt/slides/_rels/slide' + slide + '.xml.rels'
    const slideRels = await readPart(zip, relPath)
    relationship(slideRels, 'comments', '../comments/comment' + slide + '.xml')
    child(types, 'Override', { PartName: '/' + commentPath, ContentType: mime + 'comments+xml' })
    writePart(zip, commentPath, root)
    writePart(zip, relPath, slideRels)
  }
  for (const [name, { id, count }] of authors) {
    child(authorList, 'p:cmAuthor', {
      id,
      name,
      initials: initials(name),
      lastIdx: count,
      clrIdx: id,
    })
  }
  relationship(presentationRels, 'commentAuthors', 'commentAuthors.xml')
  child(types, 'Override', {
    PartName: '/ppt/commentAuthors.xml',
    ContentType: mime + 'commentAuthors+xml',
  })
  writePart(zip, 'ppt/commentAuthors.xml', authorList)
  writePart(zip, 'ppt/_rels/presentation.xml.rels', presentationRels)
  writePart(zip, '[Content_Types].xml', types)
  return zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    mimeType: mime + 'presentation',
  })
}
