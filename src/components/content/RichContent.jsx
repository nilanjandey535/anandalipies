import './RichContent.css'

/**
 * Reader-side rendering of the authored content.
 *
 * The API delivers the stored document as blocks / lines whose inline runs
 * still carry every mark the author applied (bold, italic, underline,
 * strikethrough, code, highlight, colour, font family, font size), plus block
 * alignment, lists, tables and images. These components turn that model back
 * into elements so the reader shows exactly what was written instead of
 * flattened plain text.
 *
 * `classNames` lets each reader keep its own look — every class is optional and
 * falls back to the shared `rich-content__*` styling.
 */

/** One run of text plus the inline marks it carries. */
function RichRun({ run }) {
  const text = typeof run?.text === 'string' ? run.text : ''
  if (text === '') return null

  const decoration = [run.underline ? 'underline' : null, run.strikethrough ? 'line-through' : null]
    .filter(Boolean)
    .join(' ')

  const style = {}
  if (run.bold) style.fontWeight = 700
  if (run.italic) style.fontStyle = 'italic'
  if (decoration) style.textDecoration = decoration
  if (run.color) style.color = run.color
  if (run.fontFamily) style.fontFamily = run.fontFamily
  if (run.fontSize) style.fontSize = run.fontSize

  if (run.highlight) {
    style.background = typeof run.highlight === 'string' ? run.highlight : 'rgba(214, 175, 101, 0.4)'
  }
  if (run.code) style.fontFamily = "'Courier New', monospace"

  const className = run.code ? 'rich-content__code' : undefined
  return (
    <span className={className} style={Object.keys(style).length ? style : undefined}>
      {text}
    </span>
  )
}

function RichRuns({ runs }) {
  if (!Array.isArray(runs) || runs.length === 0) return null
  return runs.map((run, index) => <RichRun run={run} key={index} />)
}

/* Runs of a block — the rich model uses `runs`, the legacy fixtures use `text`. */
function runsOf(block) {
  if (Array.isArray(block?.runs)) return block.runs
  if (typeof block?.text === 'string') return [{ text: block.text }]
  return []
}

function alignStyle(align) {
  return typeof align === 'string' && align ? { textAlign: align } : undefined
}

/* Split a block's inline runs on soft line breaks — one entry per authored line. */
function linesOf(block) {
  const runs = runsOf(block)
  const lines = []
  let line = []
  const flush = () => {
    lines.push(line)
    line = []
  }
  if (runs.length === 0) {
    flush()
    return lines
  }
  for (const run of runs) {
    run.text.split(/\r?\n/).forEach((part, index) => {
      if (index > 0) flush()
      if (part !== '') line.push({ ...run, text: part })
    })
  }
  flush()
  return lines
}

function RichTable({ rows }) {
  return (
    <table className="rich-content__table">
      <tbody>
        {(rows || []).map((row, rowIndex) => (
          <tr key={rowIndex}>
            {(row?.cells || []).map((cell, cellIndex) => {
              const Tag = cell?.header ? 'th' : 'td'
              return (
                <Tag key={cellIndex}>
                  <RichBlocks blocks={cell?.blocks} />
                </Tag>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RichBlock({ block, classNames }) {
  if (!block || typeof block !== 'object') return null

  switch (block.type) {
    case 'heading': {
      const Tag = `h${Math.min(Math.max(Number(block.level) || 3, 1), 6)}`
      return (
        <Tag className={classNames.heading || 'rich-content__heading'} style={alignStyle(block.align)}>
          <RichRuns runs={runsOf(block)} />
        </Tag>
      )
    }
    case 'blockquote':
      return (
        <blockquote className={classNames.blockquote || 'rich-content__quote'} style={alignStyle(block.align)}>
          <RichRuns runs={runsOf(block)} />
        </blockquote>
      )
    case 'image':
      return (
        <figure className={classNames.image || 'rich-content__figure'}>
          <img src={block.url} alt={block.alt || ''} loading="lazy" />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      )
    case 'table':
      return <RichTable rows={block.rows} />
    case 'list-item':
      return null /* handled by RichBlocks so items group into a list */
    default:
      return (
        <p className={classNames.paragraph} style={alignStyle(block.align)}>
          <RichRuns runs={runsOf(block)} />
        </p>
      )
  }
}

/**
 * Render a document as blocks. Consecutive list items are grouped into a
 * single `<ul>` / `<ol>` so they render as a real list.
 *
 * With `splitParagraphs` each paragraph is split on its soft line breaks into
 * separate lines (poems), while tables, lists and images still render normally.
 */
export default function RichBlocks({ blocks, classNames = {}, splitParagraphs = false, breakClassName }) {
  if (!Array.isArray(blocks) || blocks.length === 0) return null

  const out = []
  let list = null

  const flushList = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    out.push(
      <Tag className="rich-content__list" key={`list-${out.length}`}>
        {list.items}
      </Tag>
    )
    list = null
  }

  blocks.forEach((block, index) => {
    if (block && block.type === 'list-item') {
      const ordered = block.listStyleType === 'decimal'
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      list.items.push(
        <li
          key={index}
          className="rich-content__li"
          style={{
            ...alignStyle(block.align),
            listStyleType: block.listStyleType,
            marginLeft: block.indent ? `${(block.indent - 1) * 1.6}em` : undefined,
          }}
        >
          <RichRuns runs={runsOf(block)} />
        </li>
      )
      return
    }

    flushList()

    if (splitParagraphs && block && block.type === 'paragraph') {
      linesOf(block).forEach((line, lineIndex) => {
        if (!line || line.length === 0) {
          out.push(
            <div
              className={breakClassName || 'rich-content__stanza'}
              aria-hidden="true"
              key={`${index}-${lineIndex}`}
            />
          )
        } else {
          out.push(
            <p className={classNames.paragraph} style={alignStyle(block.align)} key={`${index}-${lineIndex}`}>
              <RichRuns runs={line} />
            </p>
          )
        }
      })
      return
    }

    out.push(<RichBlock block={block} classNames={classNames} key={index} />)
  })

  flushList()
  return out
}

/**
 * Render a poem as lines. Each line is a list of runs; an empty line is a
 * blank line, kept so the stanza spacing survives.
 */
export function RichLines({ lines, lineClassName, breakClassName }) {
  if (!Array.isArray(lines) || lines.length === 0) return null
  return lines.map((line, index) =>
    !line || line.length === 0 ? (
      <div className={breakClassName || 'rich-content__stanza'} aria-hidden="true" key={index} />
    ) : (
      <p className={lineClassName} key={index}>
        <RichRuns runs={line} />
      </p>
    )
  )
}
