import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { BasicBlocksPlugin, BasicMarksPlugin, HighlightPlugin } from '@platejs/basic-nodes/react'
import { FontColorPlugin, FontFamilyPlugin, FontSizePlugin, TextAlignPlugin } from '@platejs/basic-styles/react'
import { ListPlugin, useListToolbarButton, useListToolbarButtonState } from '@platejs/list/react'
import { TableCellHeaderPlugin, TableCellPlugin, TablePlugin, TableRowPlugin } from '@platejs/table/react'
import { Plate, PlateContent, PlateElement, useEditorRef, useEditorSelector, usePlateEditor } from 'platejs/react'

/* A Slate value must always hold at least one block. */
const emptyPlateValue = () => [{ type: 'p', children: [{ text: '' }] }]

/*
 * `@platejs/table` ships the table logic and hooks but no React components, so
 * the semantic elements are wired here. `PlateElement` renders the requested tag
 * and forwards the `colSpan` / `rowSpan` attributes the table plugins inject.
 */
const TableElement = (props) => <PlateElement as="table" {...props} />
const TableRowElement = (props) => <PlateElement as="tr" {...props} />
const TableCellElement = (props) => <PlateElement as="td" {...props} />
const TableCellHeaderElement = (props) => <PlateElement as="th" {...props} />

/*
 * Registration order matters: each table plugin is listed *after* its parent so
 * the plugin carrying the element component wins when the duplicate key merges.
 */
const TABLE_PLUGINS = [
  TablePlugin.withComponent(TableElement),
  TableRowPlugin.withComponent(TableRowElement),
  TableCellPlugin.withComponent(TableCellElement),
  TableCellHeaderPlugin.withComponent(TableCellHeaderElement),
]

/* Blocks that accept a text-align value. */
const ALIGN_BLOCKS = ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote']

const FONT_FAMILIES = [
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: '"Times New Roman", serif', label: 'Times New Roman' },
  { value: 'Garamond, "Times New Roman", serif', label: 'Garamond' },
  { value: 'Arial, Helvetica, sans-serif', label: 'Arial' },
  { value: '"Helvetica Neue", Helvetica, sans-serif', label: 'Helvetica Neue' },
  { value: '"Courier New", monospace', label: 'Courier New' },
]

const FONT_SIZES = ['12px', '14px', '16px', '18px', '20px', '24px', '28px', '36px']

/**
 * Reusable Plate editor with a formatting toolbar and .docx / .pdf import.
 *
 * It owns its Slate editor and exposes an imperative handle so a parent form
 * can read the value on submit and reset / preload it:
 *   - getValue()  → the current Slate value (array of nodes)
 *   - setValue(nodes) → replace the document (used to load saved content)
 *   - clear()     → reset to a single empty paragraph
 *
 * Originally lived inside AdminPublications; extracted so the chapters /
 * sections editors can reuse the exact same authoring experience.
 */
const PublicationContentEditor = forwardRef(function PublicationContentEditor(
  {
    label = 'Content',
    placeholder = 'Write here, or import a file above…',
    initialValue = emptyPlateValue,
    readOnly = false,
  },
  ref
) {
  const [importStatus, setImportStatus] = useState(null)
  const fileRef = useRef(null)

  const editor = usePlateEditor({
    plugins: [
      BasicBlocksPlugin,
      BasicMarksPlugin,
      HighlightPlugin,
      FontColorPlugin,
      FontFamilyPlugin,
      FontSizePlugin,
      TextAlignPlugin.configure({ inject: { targetPlugins: ALIGN_BLOCKS } }),
      ListPlugin,
      ...TABLE_PLUGINS,
    ],
    value: initialValue,
  })

  useImperativeHandle(
    ref,
    () => ({
      getValue: () => editor.children,
      setValue: (nodes) => {
        editor.tf.setValue(nodes)
        setImportStatus(null)
      },
      clear: () => {
        editor.tf.setValue(emptyPlateValue())
        setImportStatus(null)
      },
    }),
    [editor]
  )

  function applyImportedNodes(nodes, warnings, kind) {
    const usable = Array.isArray(nodes) ? nodes.filter((node) => node && typeof node === 'object') : []
    if (!usable.length) {
      setImportStatus({ type: 'error', message: `No readable text could be extracted from that ${kind} file.` })
      return
    }
    editor.tf.setValue(usable)
    const extra = warnings?.length ? ` ${warnings.length} conversion warning${warnings.length === 1 ? '' : 's'}.` : ''
    setImportStatus({
      type: 'ok',
      message: `Imported the ${kind} file into the editor. Review the formatting and edit before saving.${extra}`,
    })
  }

  async function extractPdfNodes(file) {
    const pdfjs = await import('pdfjs-dist')
    const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

    const data = new Uint8Array(await file.arrayBuffer())
    const pdf = await pdfjs.getDocument({ data }).promise
    const nodes = []

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber)
      const textContent = await page.getTextContent()
      let line = ''
      let lineY = null

      const flush = () => {
        const text = line.replace(/\s+/g, ' ').trim()
        if (text) nodes.push({ type: 'p', children: [{ text }] })
        line = ''
      }

      for (const item of textContent.items) {
        if (typeof item.str !== 'string') continue
        if (item.str === '') continue
        const y = Array.isArray(item.transform) ? item.transform[5] : null
        if (lineY === null || (y !== null && Math.abs(y - lineY) > 2)) {
          flush()
          lineY = y
        }
        if (line && !/\s$/.test(line) && !/^\s/.test(item.str)) line += ' '
        line += item.str
        if (item.hasEOL) {
          flush()
          lineY = null
        }
      }
      flush()
    }

    return nodes
  }

  async function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setImportStatus({ type: 'info', message: `Reading ${file.name}…` })
    try {
      const lower = file.name.toLowerCase()
      if (lower.endsWith('.docx')) {
        const { docxToHtml } = await import('../../lib/docxToHtml')
        const html = await docxToHtml(await file.arrayBuffer())
        const nodes = editor.api.html.deserialize({ element: html })
        applyImportedNodes(nodes, [], 'DOCX')
      } else if (lower.endsWith('.pdf')) {
        applyImportedNodes(await extractPdfNodes(file), [], 'PDF')
      } else {
        throw new Error('Unsupported file type. Choose a .docx or .pdf file.')
      }
    } catch (err) {
      setImportStatus({ type: 'error', message: err?.message ?? 'Import failed.' })
    }
  }

  function handleClear() {
    editor.tf.setValue(emptyPlateValue())
    setImportStatus(null)
  }

  /* Read-only mode renders the document without toolbar or import controls. */
  const editorBlock = (
    <div className={`admin-editor${readOnly ? ' admin-editor--readonly' : ''}`}>
      <Plate editor={editor} readOnly={readOnly}>
        {!readOnly && <EditorToolbar />}
        <PlateContent className="admin-editor__content" placeholder={readOnly ? undefined : placeholder} />
      </Plate>
    </div>
  )

  if (readOnly) return editorBlock

  return (
    <div className="admin-field">
      <div className="admin-editor__head">
        <span className="admin-field__label">{label}</span>
        <div className="admin-inline">
          <button className="admin-btn admin-btn--ghost" type="button" onClick={() => fileRef.current?.click()}>
            Import .docx / .pdf
          </button>
          <button className="admin-btn admin-btn--ghost" type="button" onClick={handleClear}>
            Clear
          </button>
        </div>
      </div>
      <input
        ref={fileRef}
        className="admin-file-input"
        type="file"
        accept=".docx,.pdf"
        onChange={handleFile}
      />

      {importStatus && (
        <p
          className={`admin-alert admin-alert--${importStatus.type === 'error' ? 'error' : importStatus.type === 'ok' ? 'ok' : 'info'}`}
          role={importStatus.type === 'error' ? 'alert' : 'status'}
        >
          {importStatus.message}
        </p>
      )}

      {editorBlock}
    </div>
  )
})

export default PublicationContentEditor

/**
 * Editor toolbar. Must live inside <Plate> so it can read the current selection.
 * Block buttons use `editor.tf.toggleBlock`, marks use the `editor.tf.<mark>.toggle`
 * transforms and lists come from the @platejs/list toolbar hooks.
 */
function EditorToolbar() {
  const editor = useEditorRef()
  const marksKey = useEditorSelector((e) => Object.keys(e.api.marks() ?? {}).sort().join(' '), [])
  const blockType = useEditorSelector((e) => {
    const entry = e.api.block()
    return entry ? String(entry[0].type ?? '') : ''
  }, [])
  // Current font color of the selection, if any (FontColorPlugin key is `color`).
  const textColor = useEditorSelector((e) => {
    const value = e.api.marks()?.color
    return typeof value === 'string' ? value : ''
  }, [])
  const fontSize = useEditorSelector((e) => {
    const value = e.api.marks()?.fontSize
    return typeof value === 'string' ? value : ''
  }, [])
  const fontFamily = useEditorSelector((e) => {
    const value = e.api.marks()?.fontFamily
    return typeof value === 'string' ? value : ''
  }, [])
  // TextAlignPlugin stores the value on the block as `align`.
  const textAlign = useEditorSelector((e) => {
    const value = e.api.block()?.[0]?.align
    return typeof value === 'string' ? value : ''
  }, [])
  const inTable = useEditorSelector((e) => Boolean(e.api.above({ match: { type: 'table' } })), [])

  const bulleted = useListToolbarButton(useListToolbarButtonState({ nodeType: 'disc' }))
  const numbered = useListToolbarButton(useListToolbarButtonState({ nodeType: 'decimal' }))

  const marks = marksKey.split(' ')

  return (
    <div className="admin-editor__toolbar" role="toolbar" aria-label="Formatting">
      <ToolbarButton title="Bold" active={marks.includes('bold')} onClick={() => editor.tf.bold.toggle()}>
        <strong>B</strong>
      </ToolbarButton>
      <ToolbarButton title="Italic" active={marks.includes('italic')} onClick={() => editor.tf.italic.toggle()}>
        <em>I</em>
      </ToolbarButton>
      <ToolbarButton title="Underline" active={marks.includes('underline')} onClick={() => editor.tf.underline.toggle()}>
        <span style={{ textDecoration: 'underline' }}>U</span>
      </ToolbarButton>
      <ToolbarButton title="Strikethrough" active={marks.includes('strikethrough')} onClick={() => editor.tf.strikethrough.toggle()}>
        <span style={{ textDecoration: 'line-through' }}>S</span>
      </ToolbarButton>
      <ToolbarButton title="Highlight" active={marks.includes('highlight')} onClick={() => editor.tf.highlight.toggle()}>
        <span style={{ background: 'rgba(214,175,101,0.35)', padding: '0 3px', borderRadius: 3 }}>H</span>
      </ToolbarButton>
      <ToolbarButton title="Inline code" active={marks.includes('code')} onClick={() => editor.tf.code.toggle()}>
        {'</>'}
      </ToolbarButton>

      <label className="admin-editor__color" title="Text color">
        <span
          className="admin-editor__color-dot"
          style={textColor ? { background: textColor } : undefined}
        />
        <input
          type="color"
          value={textColor || '#111111'}
          onChange={(event) => editor.tf.color.addMark(event.target.value)}
          aria-label="Text color"
        />
      </label>
      <ToolbarButton title="Clear color" active={!textColor} onClick={() => editor.tf.removeMarks('color')}>
        <span style={{ textDecoration: textColor ? 'line-through' : 'none' }}>A</span>
      </ToolbarButton>

      <select
        className="admin-editor__select"
        title="Font family"
        aria-label="Font family"
        value={fontFamily}
        onChange={(event) => {
          const value = event.target.value
          if (value) editor.tf.fontFamily.addMark(value)
          else editor.tf.removeMarks('fontFamily')
        }}
      >
        <option value="">Font</option>
        {FONT_FAMILIES.map((font) => (
          <option key={font.value} value={font.value}>{font.label}</option>
        ))}
      </select>

      <select
        className="admin-editor__select"
        title="Font size"
        aria-label="Font size"
        value={fontSize}
        onChange={(event) => {
          const value = event.target.value
          if (value) editor.tf.fontSize.addMark(value)
          else editor.tf.removeMarks('fontSize')
        }}
      >
        <option value="">Size</option>
        {FONT_SIZES.map((size) => (
          <option key={size} value={size}>{size.replace('px', '')}</option>
        ))}
      </select>

      <span className="admin-editor__sep" />

      <ToolbarButton title="Paragraph" active={blockType === 'p'} onClick={() => editor.tf.toggleBlock('p')}>¶</ToolbarButton>
      <ToolbarButton title="Heading 1" active={blockType === 'h1'} onClick={() => editor.tf.toggleBlock('h1')}>H1</ToolbarButton>
      <ToolbarButton title="Heading 2" active={blockType === 'h2'} onClick={() => editor.tf.toggleBlock('h2')}>H2</ToolbarButton>
      <ToolbarButton title="Heading 3" active={blockType === 'h3'} onClick={() => editor.tf.toggleBlock('h3')}>H3</ToolbarButton>
      <ToolbarButton title="Quote" active={blockType === 'blockquote'} onClick={() => editor.tf.toggleBlock('blockquote')}>❝</ToolbarButton>

      <span className="admin-editor__sep" />

      <ToolbarButton title="Align left" active={textAlign === '' || textAlign === 'start' || textAlign === 'left'} onClick={() => editor.tf.textAlign.setNodes('start')}>←</ToolbarButton>
      <ToolbarButton title="Align center" active={textAlign === 'center'} onClick={() => editor.tf.textAlign.setNodes('center')}>↔</ToolbarButton>
      <ToolbarButton title="Align right" active={textAlign === 'right' || textAlign === 'end'} onClick={() => editor.tf.textAlign.setNodes('right')}>→</ToolbarButton>
      <ToolbarButton title="Justify" active={textAlign === 'justify'} onClick={() => editor.tf.textAlign.setNodes('justify')}>≡</ToolbarButton>

      <span className="admin-editor__sep" />

      <ToolbarButton title="Bulleted list" active={bulleted.pressed} onClick={bulleted.onClick}>• List</ToolbarButton>
      <ToolbarButton title="Numbered list" active={numbered.pressed} onClick={numbered.onClick}>1. List</ToolbarButton>

      <span className="admin-editor__sep" />

      <ToolbarButton
        title="Insert table"
        onClick={() => editor.tf.insert.table({ colCount: 3, header: true, rowCount: 2 })}
      >
        ⊞ Table
      </ToolbarButton>
      {inTable && (
        <>
          <ToolbarButton title="Add row" onClick={() => editor.tf.insert.tableRow()}>+ Row</ToolbarButton>
          <ToolbarButton title="Add column" onClick={() => editor.tf.insert.tableColumn()}>+ Col</ToolbarButton>
          <ToolbarButton title="Delete row" onClick={() => editor.tf.remove.tableRow()}>− Row</ToolbarButton>
          <ToolbarButton title="Delete column" onClick={() => editor.tf.remove.tableColumn()}>− Col</ToolbarButton>
          <ToolbarButton title="Delete table" onClick={() => editor.tf.remove.table()}>× Table</ToolbarButton>
        </>
      )}
    </div>
  )
}

function ToolbarButton({ title, active, onClick, children }) {
  return (
    <button
      type="button"
      title={title}
      aria-pressed={active || undefined}
      className={`admin-editor__btn${active ? ' is-active' : ''}`}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
