// Tiny, safe renderer for tutor answers: paragraphs, line breaks, **bold**, `code`, numbered/bulleted lists,
// "# headings", simple $maths$ (LaTeX turned into readable symbols) and [p.N] page markers (shown as small chips). It only ever creates React elements from text,
// so nothing in an answer can inject HTML.

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\$\$?[^$\n]+\$\$?|\[p\.\s?\d+(?:\s*[,;]\s*p\.\s?\d+)*\])/g
const MATH = /^\$\$?([^$\n]+)\$\$?$/

const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', n: 'ⁿ', '-': '⁻', '+': '⁺' }
const SYMBOLS = { '\\times': '×', '\\cdot': '·', '\\pm': '±', '\\neq': '≠', '\\ne': '≠', '\\geq': '≥', '\\ge': '≥',
  '\\leq': '≤', '\\le': '≤', '\\rightarrow': '→', '\\to': '→', '\\Delta': 'Δ', '\\alpha': 'α', '\\beta': 'β', '\\pi': 'π' }

// Turn the small amount of LaTeX the AI sometimes writes ($b^2 - 4ac$, \frac{-b}{2a}, \sqrt{D}) into plain readable text.
function readableMath(tex) {
  let t = tex
  for (let i = 0; i < 3; i++) {   // innermost first, so nested \sqrt inside \frac works
    t = t.replace(/\\sqrt\{([^{}]*)\}/g, '√($1)')
    t = t.replace(/\\(?:text|mathrm|mathbf)\{([^{}]*)\}/g, '$1')
    t = t.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)')
  }
  for (const [k, v] of Object.entries(SYMBOLS)) t = t.replace(new RegExp(k.replace(/\\/g, '\\\\') + '(?![a-zA-Z])', 'g'), v)
  t = t.replace(/\^\{([0-9n+-]+)\}|\^([0-9n])/g, (_, a, b) => [...(a ?? b)].map((c) => SUP[c] ?? c).join(''))
  t = t.replace(/\\[,;! ]/g, ' ').replace(/[{}]/g, '').replace(/\((\w)\)\/\((\w+)\)/g, '$1/$2')
  return t.replace(/\s+/g, ' ').trim()
}
const PAGE_ONLY = /^\[p\.\s?\d+(?:\s*[,;]\s*p\.\s?\d+)*\]$/

export function PageChip({ pages }) {
  const nums = pages.match(/\d+/g) || []
  return (
    <span className="mx-0.5 inline-flex items-center gap-0.5 whitespace-nowrap rounded-md bg-accent-100 px-1.5 py-px align-baseline text-[11px] font-semibold text-accent-700"
      title={`From page ${nums.join(', ')} of your notes`}>
      <span className="sr-only">Source: </span>p.{nums.join(', ')}
    </span>
  )
}

function Inline({ text }) {
  const parts = text.split(INLINE).filter((p) => p !== '')
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={i} className="font-semibold text-slate-900">{p.slice(2, -2)}</strong>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="rounded bg-slate-100 px-1 font-mono text-[0.9em] text-slate-800">{p.slice(1, -1)}</code>
    if (PAGE_ONLY.test(p)) return <PageChip key={i} pages={p} />
    const math = p.match(MATH)
    if (math) return <span key={i} className="whitespace-nowrap rounded bg-brand-50 px-1 font-medium text-brand-900">{readableMath(math[1])}</span>
    return <span key={i}>{p}</span>
  })
}

const OL = /^\s*(\d+)[.)]\s+(.*)$/
const UL = /^\s*[-*•]\s+(.*)$/
const H = /^\s*#{1,4}\s+(.*)$/
const PASSAGE = /^(\[p\.\s?\d+[^\]]*\])\s*(.*)$/

// Splits text into blocks: paragraphs, lists, headings and quoted note passages.
function toBlocks(text) {
  const blocks = []
  for (const chunk of text.replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = chunk.split('\n').filter((l) => l.trim() !== '')
    if (!lines.length) continue
    const passage = lines[0].match(PASSAGE)
    if (passage && lines.length > 1) {
      blocks.push({ type: 'passage', page: passage[1], title: passage[2], body: lines.slice(1) })
      continue
    }
    let para = []
    const flush = () => { if (para.length) blocks.push({ type: 'p', lines: para }); para = [] }
    for (const line of lines) {
      const ol = line.match(OL)
      const ul = !ol && line.match(UL)
      const h = !ol && !ul && line.match(H)
      const last = blocks[blocks.length - 1]
      if (ol || ul) {
        flush()
        const type = ol ? 'ol' : 'ul'
        const item = ol ? ol[2] : ul[1]
        if (last && last.type === type && !last.closed) last.items.push(item)
        else blocks.push({ type, items: [item], start: ol ? Number(ol[1]) : undefined })
      } else if (h) {
        flush()
        blocks.push({ type: 'h', text: h[1] })
      } else {
        if (last && (last.type === 'ol' || last.type === 'ul')) last.closed = true
        para.push(line)
      }
    }
    flush()
    const last = blocks[blocks.length - 1]
    if (last && (last.type === 'ol' || last.type === 'ul')) last.closed = true
  }
  return blocks
}

export default function AnswerText({ text, className = '' }) {
  const blocks = toBlocks(text || '')
  return (
    <div className={`space-y-3 text-[15px] leading-relaxed text-slate-800 ${className}`}>
      {blocks.map((b, i) => {
        if (b.type === 'h') return <p key={i} className="font-display font-bold text-slate-900"><Inline text={b.text} /></p>
        if (b.type === 'ol') {
          return (
            <ol key={i} start={b.start} className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-brand-600">
              {b.items.map((it, j) => <li key={j} className="pl-1"><Inline text={it} /></li>)}
            </ol>
          )
        }
        if (b.type === 'ul') {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-brand-500">
              {b.items.map((it, j) => <li key={j} className="pl-1"><Inline text={it} /></li>)}
            </ul>
          )
        }
        if (b.type === 'passage') {
          return (
            <blockquote key={i} className="rounded-xl border-l-4 border-accent-600 bg-slate-50 px-4 py-3">
              <p className="font-semibold text-slate-900"><PageChip pages={b.page} /> <Inline text={b.title} /></p>
              {b.body.map((l, j) => <p key={j} className="mt-1.5 text-slate-700"><Inline text={l} /></p>)}
            </blockquote>
          )
        }
        return (
          <p key={i}>
            {b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}<Inline text={l} /></span>)}
          </p>
        )
      })}
    </div>
  )
}
