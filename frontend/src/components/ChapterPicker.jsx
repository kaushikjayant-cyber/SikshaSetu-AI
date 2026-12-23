import { useEffect, useId } from 'react'
import { useApi } from '../hooks/useApi'
import { defaultChapterId, noNotes } from './doubts/format'

// Dropdown of every chapter (grouped by subject). Calls onChange(chapterId) with the first chapter that has notes.
// Used by teacher pages (question bank, materials) and the student doubt launcher.
export default function ChapterPicker({ value, onChange, label = 'Chapter', compact = false, fullWidth = false, className = '' }) {
  const { data: subjects } = useApi('/subjects')
  const first = subjects ? defaultChapterId(subjects) : null
  const id = useId()

  useEffect(() => {
    if (!value && first) onChange(first)
  }, [value, first, onChange])

  return (
    <div className={`${fullWidth ? 'flex w-full' : 'inline-flex w-full max-w-full sm:w-auto'} items-center gap-2 text-sm ${className}`}>
      <label htmlFor={id} className={`shrink-0 font-medium text-slate-700 ${compact ? 'text-xs' : ''}`}>{label}</label>
      <select
        id={id}
        value={value || ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`min-w-0 max-w-full ${fullWidth ? 'flex-1' : 'w-full sm:w-auto'} rounded-lg border border-slate-300 bg-white text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 ${compact ? 'px-2.5 py-1.5 text-sm' : 'px-3 py-2'}`}
      >
        {!subjects && <option value="">Loading chapters…</option>}
        {subjects?.map((s) => (
          <optgroup key={s.id} label={`${s.name} (Class ${s.grade})`}>
            {s.chapters.map((c) => <option key={c.id} value={c.id}>{c.number}. {c.title}{noNotes(c)}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  )
}
