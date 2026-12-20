/**
 * Convert the stored Plate document (a JSON array of blocks, each shaped
 * `{ type, children: [{ text }] }`) into the plain shapes the public reader UI
 * expects (poem lines, paragraph strings, typed content blocks).
 *
 * Nothing here invents text — an empty paragraph is preserved as an empty
 * string so the reader can keep its stanza / paragraph spacing.
 */

/** Flatten all text carried by one Plate block. */
function blockText(block) {
  if (!block || typeof block !== 'object') return ''
  if (Array.isArray(block.children)) {
    return block.children
      .map((child) => (child && typeof child.text === 'string' ? child.text : ''))
      .join('')
  }
  return typeof block.text === 'string' ? block.text : ''
}

/**
 * One reader line per authored line. A single block often holds a whole stanza
 * whose lines are joined by soft line breaks (`\n`), so each block is split on
 * newlines. Empty entries stay as '' so the reader keeps its stanza spacing.
 */
export function toLines(doc) {
  if (!Array.isArray(doc)) return []
  return doc.flatMap((block) => blockText(block).split(/\r?\n/))
}

/** Non-empty paragraphs only — one per block, so a soft break never splits a paragraph. */
export function toParagraphs(doc) {
  if (!Array.isArray(doc)) return []
  return doc.map(blockText).filter((text) => text.trim() !== '')
}

/* Plate block type → reader content block type (see StoryModal ContentBlock). */
const BLOCK_TYPE = {
  p: 'paragraph',
  paragraph: 'paragraph',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  heading: 'heading',
  blockquote: 'blockquote',
  quote: 'blockquote',
}

/** Typed content blocks `{ type, text }`; unsupported blocks are dropped. */
export function toBlocks(doc) {
  if (!Array.isArray(doc)) return []
  return doc
    .map((block) => {
      const type = BLOCK_TYPE[block?.type]
      if (!type) return null
      return { type, text: blockText(block) }
    })
    .filter(Boolean)
}

/* =============================================================
   Rich content — the reader-side shapes that keep the authored
   formatting (inline marks, alignment, lists, tables, images)
   instead of flattening it to plain text.
   ============================================================= */

/** Inline marks a Slate text node can carry. */
const RUN_MARKS = [
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'code',
  'highlight',
  'color',
  'fontFamily',
  'fontSize',
]

/** One Slate text node → a run carrying only the marks it actually has. */
function toRun(node) {
  const run = { text: typeof node.text === 'string' ? node.text : '' }
  for (const mark of RUN_MARKS) {
    const value = node[mark]
    if (value !== undefined && value !== null && value !== false) run[mark] = value
  }
  return run
}

/** The inline runs of one block, marks preserved. */
function toRuns(block) {
  if (!Array.isArray(block?.children)) return []
  return block.children
    .filter((child) => child && typeof child === 'object' && typeof child.text === 'string')
    .map(toRun)
}

/** `align` / `indent` / `listStyleType`, returned only when the block has them. */
function blockLayout(block) {
  const align = typeof block?.align === 'string' && block.align ? block.align : undefined
  const indent = Number.isInteger(block?.indent) && block.indent > 0 ? block.indent : undefined
  const listStyleType =
    typeof block?.listStyleType === 'string' && block.listStyleType ? block.listStyleType : undefined
  return { align, indent, listStyleType }
}

/** One Slate block → one reader block (lists, tables and images included). */
function toRichBlock(block) {
  if (!block || typeof block !== 'object') return null
  const type = String(block.type ?? 'p')
  const { align, indent, listStyleType } = blockLayout(block)

  if (type === 'table') {
    const rows = (Array.isArray(block.children) ? block.children : []).map((row) => ({
      cells: (Array.isArray(row?.children) ? row.children : []).map((cell) => ({
        header: cell?.type === 'th',
        blocks: toRichBlocks(cell?.children),
      })),
    }))
    return { type: 'table', rows }
  }

  if (type === 'img' || type === 'image') {
    return { type: 'image', url: block.url ?? '', alt: block.alt ?? '', caption: block.caption ?? '' }
  }

  const runs = toRuns(block)
  if (listStyleType) return { type: 'list-item', listStyleType, indent, align, runs }
  if (type === 'blockquote' || type === 'quote') return { type: 'blockquote', align, runs }
  if (/^h[1-6]$/.test(type)) return { type: 'heading', level: Number(type[1]), align, runs }
  if (type === 'heading') return { type: 'heading', level: 3, align, runs }
  return { type: 'paragraph', align, runs }
}

/** The whole document as reader blocks, formatting preserved. */
export function toRichBlocks(doc) {
  if (!Array.isArray(doc)) return []
  return doc.map(toRichBlock).filter(Boolean)
}

/**
 * The document as rich lines — one entry per authored line. Each line is a
 * list of inline runs; an empty list is a blank line, so the reader keeps its
 * stanza spacing.
 */
export function toRichLines(doc) {
  if (!Array.isArray(doc)) return []
  const lines = []
  for (const block of doc) {
    let line = []
    const flush = () => {
      lines.push(line)
      line = []
    }
    const runs = toRuns(block)
    if (runs.length === 0) {
      flush()
      continue
    }
    for (const run of runs) {
      run.text.split(/\r?\n/).forEach((part, index) => {
        if (index > 0) flush()
        if (part !== '') line.push({ ...run, text: part })
      })
    }
    flush()
  }
  return lines
}
