// Plain helpers shared by the tutor chat, the doubt history and the launcher.

// Lead-in lines the backend adds when it falls back to quoting the notes (extractive mode).
const EXTRACTIVE_LEADS = [/^the ai service is busy/i, /^most relevant passages from your approved material/i]

export function isExtractive(answer = '') {
  const first = answer.trim().split('\n')[0] || ''
  return EXTRACTIVE_LEADS.some((re) => re.test(first))
}

// Drops the extractive lead-in paragraph (the UI shows its own friendly note instead).
export function stripExtractiveLead(answer = '') {
  if (!isExtractive(answer)) return answer
  const parts = answer.trim().split(/\n\s*\n/)
  return parts.slice(1).join('\n\n') || answer
}

// Friendly wording for tutor errors (503 = AI resting / rate-limited, 502 = AI hiccup).
export function tutorErrorText(err) {
  if (err?.status === 503) return 'The AI tutor is taking a short break because many students are asking right now. Please try again in a minute.'
  if (err?.status === 502) return 'The AI tutor had a small hiccup. Please try again in a moment.'
  if (err?.status === 0) return err.message
  if (err?.status === 422) return 'Please write a question between 2 and 500 characters.'
  return err?.message || 'Something went wrong. Please try again.'
}

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

// "Today" / "Yesterday" / "Mon, 7 Dec" for grouping the doubt history.
export function dateGroupLabel(iso, now = new Date()) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Earlier'
  if (dayKey(d) === dayKey(now)) return 'Today'
  const y = new Date(now)
  y.setDate(now.getDate() - 1)
  if (dayKey(d) === dayKey(y)) return 'Yesterday'
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function timeLabel(iso) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

// First chapter that has study notes (so the tutor has something to answer from), else the very first chapter.
export function defaultChapterId(subjects, subjectId) {
  const list = subjectId ? (subjects || []).filter((s) => s.id === subjectId) : subjects || []
  const chapters = list.flatMap((s) => s.chapters)
  return (chapters.find((c) => c.has_notes) || chapters[0])?.id ?? null
}

// Option label for a chapter picker: marks a chapter the tutor has no notes for yet.
export const noNotes = (c) => (c.has_notes === false ? ' (no notes yet)' : '')

// Last chapter the student asked about, so the launcher can reopen it.
const LAST_CHAPTER_KEY = 'ss_last_chapter'
export const lastChapter = {
  get: () => Number(localStorage.getItem(LAST_CHAPTER_KEY)) || null,
  set: (id) => id && localStorage.setItem(LAST_CHAPTER_KEY, String(id)),
}

const LANG_KEY = 'ss_tutor_lang'
export const tutorLanguage = {
  get: () => (localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'),
  set: (l) => localStorage.setItem(LANG_KEY, l),
}

// Quick prompts that turn into a full question about the chosen chapter.
export function suggestedPrompts(chapterTitle) {
  const t = chapterTitle || 'this chapter'
  return [
    { label: 'Explain this concept in simple words', question: `Explain the main idea of ${t} in simple words.` },
    { label: 'Show me a worked example', question: `Show me a worked example from ${t}, step by step.` },
    { label: 'Explain step by step', question: `Explain step by step how to solve a typical problem in ${t}.` },
    { label: 'Test my understanding', question: `Ask me 2 quick questions to test my understanding of ${t}, with answers.` },
  ]
}
