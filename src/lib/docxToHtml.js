import JSZip from 'jszip'

/*
 * Word (.docx) -> semantic HTML with inline styles.
 *
 * `@platejs/docx-io` delegates to mammoth, which is deliberately semantic and
 * throws away font colour, family, size and cell styling. This converter reads
 * the OOXML parts directly and emits the small set of tags + inline styles that
 * the Plate plugins registered in the admin editor already deserialize:
 *
 *   - h1..h6 / blockquote / p            -> block types (BasicBlocksPlugin)
 *   - strong / em / u / s / mark / sup / sub -> text marks (BasicMarks, Highlight)
 *   - span style="color|font-family|font-size" -> FontColor / FontFamily / FontSize
 *   - p style="text-align:..."           -> TextAlignPlugin
 *   - ul > li[data-indent][data-list-style-type] -> ListPlugin
 *   - table > tr > td/th[colspan][rowspan]       -> TablePlugin
 *
 * The caller feeds the result to `editor.api.html.deserialize({ element })`.
 * Embedded images (word/media/*) are intentionally not handled.
 */

const DOCUMENT_PATH = 'word/document.xml'
const STYLES_PATH = 'word/styles.xml'
const NUMBERING_PATH = 'word/numbering.xml'
const RELS_PATH = 'word/_rels/document.xml.rels'

const HEADING_TAGS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']

const ALIGN_VALUES = {
  center: 'center',
  end: 'right',
  justify: 'justify',
  left: 'left',
  right: 'right',
  start: 'left',
  both: 'justify',
  distribute: 'justify',
}

const CSS_NUMBER_FORMATS = {
  decimal: 'decimal',
  decimalZero: 'decimal-leading-zero',
  lowerLetter: 'lower-alpha',
  lowerRoman: 'lower-roman',
  ordinal: 'decimal',
  upperLetter: 'upper-alpha',
  upperRoman: 'upper-roman',
}

/* ------------------------------- DOM helpers ------------------------------ */

/** Element name without its namespace prefix, e.g. `w:pPr` -> `pPr`. */
function localName(node) {
  const name = node?.nodeName ?? ''
  const index = name.indexOf(':')
  return index === -1 ? name : name.slice(index + 1)
}

const isElement = (node) => Boolean(node) && node.nodeType === 1

const elementChildren = (parent) => Array.from(parent?.childNodes ?? []).filter(isElement)

const firstChild = (parent, name) => elementChildren(parent).find((child) => localName(child) === name)

const childrenNamed = (parent, name) => elementChildren(parent).filter((child) => localName(child) === name)

/** Read an attribute by its local name, ignoring any namespace prefix. */
function getAttr(element, name) {
  if (!element) return undefined
  for (const attribute of Array.from(element.attributes ?? [])) {
    if (localName(attribute) === name) return attribute.value
  }
  return undefined
}

function escapeText(value) {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function escapeAttribute(value) {
  return escapeText(value).replace(/"/g, '&quot;')
}

/* ---------------------------------- props --------------------------------- */

/** Later sources win; only defined values override. */
function mergeProps(...sources) {
  const merged = {}
  for (const source of sources) {
    if (!source) continue
    for (const key of Object.keys(source)) {
      if (source[key] !== undefined) merged[key] = source[key]
    }
  }
  return merged
}

/** `w:b` / `w:i` style toggles: presence means on unless `w:val` says otherwise. */
function readOnOff(element) {
  const value = getAttr(element, 'val')
  if (value === undefined) return true
  return !(value === 'false' || value === '0' || value === 'none' || value === 'off')
}

function readRunProps(rPr) {
  const props = {}
  if (!rPr) return props

  const bold = firstChild(rPr, 'b')
  if (bold) props.bold = readOnOff(bold)

  const italic = firstChild(rPr, 'i')
  if (italic) props.italic = readOnOff(italic)

  const strike = firstChild(rPr, 'strike') ?? firstChild(rPr, 'dstrike')
  if (strike) props.strike = readOnOff(strike)

  const underline = firstChild(rPr, 'u')
  if (underline) {
    const value = getAttr(underline, 'val')
    props.underline = value === undefined ? true : !(value === 'none' || value === '0' || value === 'false')
  }

  const color = firstChild(rPr, 'color')
  if (color) {
    const value = getAttr(color, 'val')
    if (value && value.toLowerCase() !== 'auto') props.color = `#${value.replace(/^#/, '')}`
  }

  const fonts = firstChild(rPr, 'rFonts')
  if (fonts) {
    const family = getAttr(fonts, 'ascii') || getAttr(fonts, 'hAnsi') || getAttr(fonts, 'cs')
    if (family) props.fontFamily = family
  }

  const size = firstChild(rPr, 'sz')
  if (size) {
    const halfPoints = Number(getAttr(size, 'val'))
    if (Number.isFinite(halfPoints) && halfPoints > 0) props.fontSize = `${halfPoints / 2}pt`
  }

  const highlight = firstChild(rPr, 'highlight')
  if (highlight) {
    const value = getAttr(highlight, 'val')
    if (value && value !== 'none') props.highlight = true
  }

  const verticalAlign = getAttr(firstChild(rPr, 'vertAlign'), 'val')
  if (verticalAlign === 'superscript' || verticalAlign === 'subscript') props.verticalAlign = verticalAlign

  return props
}

function readParagraphProps(pPr) {
  const props = {}
  if (!pPr) return props

  const align = ALIGN_VALUES[getAttr(firstChild(pPr, 'jc'), 'val')]
  if (align) props.align = align

  const outline = getAttr(firstChild(pPr, 'outlineLvl'), 'val')
  if (outline !== undefined) props.outline = Number(outline)

  const numPr = firstChild(pPr, 'numPr')
  if (numPr) {
    const numId = getAttr(firstChild(numPr, 'numId'), 'val')
    if (numId !== undefined && numId !== '0') {
      props.numId = numId
      props.ilvl = Number(getAttr(firstChild(numPr, 'ilvl'), 'val') ?? 0) || 0
    }
  }

  return props
}

/* --------------------------------- styles --------------------------------- */

function parseStyles(document) {
  const styles = new Map()
  let defaults = {}

  if (document) {
    const root = document.documentElement

    const docDefaults = firstChild(root, 'docDefaults')
    if (docDefaults) {
      const runDefault = firstChild(firstChild(docDefaults, 'rPrDefault'), 'rPr')
      defaults = readRunProps(runDefault)
    }

    for (const styleElement of childrenNamed(root, 'style')) {
      const styleId = getAttr(styleElement, 'styleId')
      if (styleId == null) continue
      const pPr = firstChild(styleElement, 'pPr')
      styles.set(styleId, {
        basedOn: getAttr(firstChild(styleElement, 'basedOn'), 'val'),
        name: getAttr(firstChild(styleElement, 'name'), 'val') ?? '',
        runProps: readRunProps(firstChild(styleElement, 'rPr')),
        paraProps: readParagraphProps(pPr),
      })
    }
  }

  return { styles, defaults }
}

/** Effective run properties of a style, following its `basedOn` chain. */
function resolveStyleRun(styleId, styles, seen = new Set()) {
  if (!styleId || seen.has(styleId)) return {}
  const style = styles.get(styleId)
  if (!style) return {}
  seen.add(styleId)
  return mergeProps(resolveStyleRun(style.basedOn, styles, seen), style.runProps)
}

/** Effective paragraph properties of a style, following its `basedOn` chain. */
function resolveStylePara(styleId, styles, seen = new Set()) {
  if (!styleId || seen.has(styleId)) return {}
  const style = styles.get(styleId)
  if (!style) return {}
  seen.add(styleId)
  return mergeProps(resolveStylePara(style.basedOn, styles, seen), style.paraProps)
}

function headingLevel(styleId, styles) {
  if (!styleId) return 0
  const name = styles.get(styleId)?.name ?? ''
  const label = `${styleId} ${name}`.toLowerCase().replace(/\s+/g, '')
  const match = label.match(/heading([1-9])/) || label.match(/^h([1-6])$/)
  if (!match) return 0
  return Math.min(Number(match[1]), 6)
}

function isQuoteStyle(styleId, styles) {
  if (!styleId) return false
  const name = (styles.get(styleId)?.name ?? '').toLowerCase().replace(/\s+/g, '')
  return /^(quote|intensequote|blockquote|blocktext)/.test(name)
}

/* -------------------------------- numbering -------------------------------- */

function parseNumbering(document) {
  const byNumId = new Map()
  const byAbstractId = new Map()
  if (!document) return { byNumId, byAbstractId }

  const root = document.documentElement

  for (const abstract of childrenNamed(root, 'abstractNum')) {
    const abstractId = getAttr(abstract, 'abstractNumId')
    if (abstractId == null) continue
    const levels = new Map()
    for (const level of childrenNamed(abstract, 'lvl')) {
      const ilvl = Number(getAttr(level, 'ilvl') ?? 0) || 0
      levels.set(ilvl, getAttr(firstChild(level, 'numFmt'), 'val'))
    }
    byAbstractId.set(abstractId, levels)
  }

  for (const num of childrenNamed(root, 'num')) {
    const numId = getAttr(num, 'numId')
    const abstractId = getAttr(firstChild(num, 'abstractNumId'), 'val')
    if (numId != null) byNumId.set(numId, abstractId)
  }

  return { byNumId, byAbstractId }
}

/** CSS `list-style-type` the ListPlugin expects (`disc`, `decimal`, ...). */
function listStyleType(numbering, numId, ilvl) {
  const abstractId = numbering.byNumId.get(String(numId))
  const levels = abstractId == null ? undefined : numbering.byAbstractId.get(abstractId)
  const format = levels?.get(ilvl)
  if (!format || format === 'bullet' || format === 'none') return 'disc'
  return CSS_NUMBER_FORMATS[format] ?? 'decimal'
}

/* ---------------------------------- runs ---------------------------------- */

function cssFontFamily(family) {
  return /\s/.test(family) ? `"${family}"` : family
}

function convertRun(run, context, inheritedProps) {
  const rPr = firstChild(run, 'rPr')
  const characterStyleId = getAttr(firstChild(rPr, 'rStyle'), 'val')
  const props = mergeProps(
    inheritedProps,
    resolveStyleRun(characterStyleId, context.styles),
    readRunProps(rPr),
  )

  let inner = ''
  for (const child of elementChildren(run)) {
    switch (localName(child)) {
      case 't':
      case 'delText':
      case 'instrText':
        inner += escapeText(child.textContent ?? '')
        break
      case 'br':
        inner += '<br>'
        break
      case 'tab':
        inner += ' '
        break
      case 'noBreakHyphen':
        inner += '-'
        break
      case 'softHyphen':
        inner += '\u00AD'
        break
      default:
        break
    }
  }

  if (!inner) return ''

  if (props.verticalAlign === 'superscript') inner = `<sup>${inner}</sup>`
  else if (props.verticalAlign === 'subscript') inner = `<sub>${inner}</sub>`
  if (props.highlight) inner = `<mark>${inner}</mark>`
  if (props.underline) inner = `<u>${inner}</u>`
  if (props.strike) inner = `<s>${inner}</s>`
  if (props.italic) inner = `<em>${inner}</em>`
  if (props.bold) inner = `<strong>${inner}</strong>`

  const declarations = []
  if (props.color) declarations.push(`color:${props.color}`)
  if (props.fontFamily) declarations.push(`font-family:${cssFontFamily(props.fontFamily)}`)
  if (props.fontSize) declarations.push(`font-size:${props.fontSize}`)
  if (declarations.length) inner = `<span style="${declarations.join(';')}">${inner}</span>`

  return inner
}

/* ------------------------------ inline content ----------------------------- */

function convertInline(parent, context, inheritedProps) {
  let html = ''

  for (const node of elementChildren(parent)) {
    switch (localName(node)) {
      case 'r':
        html += convertRun(node, context, inheritedProps)
        break
      case 'hyperlink': {
        const target = context.rels.get(getAttr(node, 'id'))
        const inner = convertInline(node, context, inheritedProps)
        html += target ? `<a href="${escapeAttribute(target)}">${inner}</a>` : inner
        break
      }
      case 'ins': // tracked insertion: keep the text
      case 'smartTag':
      case 'sdt':
      case 'fldSimple':
        html += convertInline(node, context, inheritedProps)
        break
      default: // `del` (deleted text), `bookmarkStart`, `proofErr`, drawings: skip
        break
    }
  }

  return html
}

/* --------------------------------- blocks --------------------------------- */

function convertParagraph(paragraph, context) {
  const pPr = firstChild(paragraph, 'pPr')
  const styleId = getAttr(firstChild(pPr, 'pStyle'), 'val')

  const paraProps = mergeProps(resolveStylePara(styleId, context.styles), readParagraphProps(pPr))
  const inheritedProps = mergeProps(
    context.defaults,
    resolveStyleRun(styleId, context.styles),
    readRunProps(firstChild(pPr, 'rPr')),
  )
  const inline = convertInline(paragraph, context, inheritedProps)

  const listStyle = paraProps.numId
    ? listStyleType(context.numbering, paraProps.numId, paraProps.ilvl ?? 0)
    : null

  if (listStyle) {
    return {
      list: {
        indent: (paraProps.ilvl ?? 0) + 1,
        listStyleType: listStyle,
        html: inline,
      },
      html: '',
    }
  }

  const level = headingLevel(styleId, context.styles)
  let tag = 'p'
  if (level) tag = HEADING_TAGS[level - 1]
  else if (isQuoteStyle(styleId, context.styles)) tag = 'blockquote'

  const styleAttr = paraProps.align ? ` style="text-align:${paraProps.align}"` : ''
  return { list: null, html: `<${tag}${styleAttr}>${inline}</${tag}>` }
}

function describeCell(cell, context) {
  const tcPr = firstChild(cell, 'tcPr')
  const gridSpan = Number(getAttr(firstChild(tcPr, 'gridSpan'), 'val') ?? 1) || 1
  const mergeElement = firstChild(tcPr, 'vMerge')
  const verticalMerge = mergeElement ? getAttr(mergeElement, 'val') ?? 'continue' : null

  return {
    colSpan: gridSpan,
    html: convertBlocks(elementChildren(cell), context),
    merged: false,
    rowSpan: 1,
    verticalMerge,
  }
}

function convertTable(table, context) {
  const rows = childrenNamed(table, 'tr').map((row) => {
    const rowProps = firstChild(row, 'trPr')
    return {
      cells: childrenNamed(row, 'tc').map((cell) => describeCell(cell, context)),
      isHeader: Boolean(firstChild(rowProps, 'tblHeader')),
    }
  })

  // Resolve vertical merges: a `continue` cell extends the `restart` cell above it.
  const mergeHosts = new Map()
  for (const row of rows) {
    let column = 0
    const visible = []
    for (const cell of row.cells) {
      if (cell.verticalMerge === 'continue') {
        const host = mergeHosts.get(column)
        if (host) {
          host.rowSpan += 1
          cell.merged = true
        }
      } else if (cell.verticalMerge === 'restart') {
        for (let index = column; index < column + cell.colSpan; index += 1) mergeHosts.set(index, cell)
      }
      if (!cell.merged) visible.push(cell)
      column += cell.colSpan
    }
    row.visibleCells = visible
  }

  let html = '<table>'
  for (const row of rows) {
    const cellTag = row.isHeader ? 'th' : 'td'
    html += '<tr>'
    for (const cell of row.visibleCells) {
      const attributes = []
      if (cell.colSpan > 1) attributes.push(` colspan="${cell.colSpan}"`)
      if (cell.rowSpan > 1) attributes.push(` rowspan="${cell.rowSpan}"`)
      html += `<${cellTag}${attributes.join('')}>${cell.html || '<p></p>'}</${cellTag}>`
    }
    html += '</tr>'
  }
  return `${html}</table>`
}

function convertBlocks(children, context) {
  let html = ''
  let listItems = []

  const flushList = () => {
    if (!listItems.length) return
    const items = listItems
      .map(
        (item) =>
          `<li data-indent="${item.indent}" data-list-style-type="${item.listStyleType}" style="list-style-type:${item.listStyleType}">${
            item.html || '<br>'
          }</li>`,
      )
      .join('')
    html += `<ul>${items}</ul>`
    listItems = []
  }

  for (const node of children) {
    const name = localName(node)
    if (name === 'p') {
      const block = convertParagraph(node, context)
      if (block.list) listItems.push(block.list)
      else {
        flushList()
        html += block.html
      }
    } else if (name === 'tbl') {
      flushList()
      html += convertTable(node, context)
    }
  }

  flushList()
  return html
}

/* --------------------------------- entry point ---------------------------- */

async function readPart(zip, path) {
  const file = zip.file(path)
  return file ? file.async('string') : null
}

function parseRels(document) {
  const rels = new Map()
  if (!document) return rels
  for (const relationship of elementChildren(document.documentElement)) {
    const id = getAttr(relationship, 'Id')
    const target = getAttr(relationship, 'Target')
    if (id && target) rels.set(id, target)
  }
  return rels
}

/**
 * Convert a .docx ArrayBuffer into HTML that the admin Plate editor can
 * deserialize while keeping colour, fonts, size, marks, alignment, lists and
 * tables from the original document.
 */
export async function docxToHtml(arrayBuffer) {
  const zip = await JSZip.loadAsync(arrayBuffer)
  const documentXml = await readPart(zip, DOCUMENT_PATH)
  if (!documentXml) throw new Error('This file is not a valid .docx document.')

  const parser = new DOMParser()
  const documentDoc = parser.parseFromString(documentXml, 'application/xml')

  const stylesXml = await readPart(zip, STYLES_PATH)
  const numberingXml = await readPart(zip, NUMBERING_PATH)
  const relsXml = await readPart(zip, RELS_PATH)

  const { styles, defaults } = parseStyles(stylesXml ? parser.parseFromString(stylesXml, 'application/xml') : null)

  const context = {
    defaults,
    numbering: parseNumbering(numberingXml ? parser.parseFromString(numberingXml, 'application/xml') : null),
    rels: parseRels(relsXml ? parser.parseFromString(relsXml, 'application/xml') : null),
    styles,
  }

  const body = firstChild(documentDoc.documentElement, 'body')
  if (!body) return ''
  return convertBlocks(elementChildren(body), context)
}
