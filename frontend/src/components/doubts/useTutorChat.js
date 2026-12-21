import { useCallback, useRef, useState } from 'react'
import { api } from '../../api/client'
import { lastChapter, tutorErrorText, tutorLanguage } from './format'

// State + actions for one tutor conversation. Used by the full tutor page, the chapter page and the launcher.
// Messages: {key, role:'user', text, chapter} | {key, role:'bot', answer, grounded, sources, mode, degraded,
// doubtId, helpful, chapter, fromHistory, createdAt} | {key, role:'error', text, question, chapter} | {key, role:'divider', text}
export function useTutorChat({ onAsked, onFeedback } = {}) {
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false)
  const [language, setLang] = useState(tutorLanguage.get)
  const [highlight, setHighlight] = useState(null)
  const counter = useRef(0)
  const nextKey = () => `m${++counter.current}`

  const setLanguage = useCallback((l) => { tutorLanguage.set(l); setLang(l) }, [])

  const ask = useCallback(async (text, chapter) => {
    const question = (text || '').trim()
    if (question.length < 2 || busy || !chapter?.id) return false
    setBusy(true)
    setHighlight(null)
    lastChapter.set(chapter.id)
    setMessages((m) => [...m, { key: nextKey(), role: 'user', text: question, chapter }])
    try {
      const r = await api('/tutor/ask', { method: 'POST', body: { chapter_id: chapter.id, question, language } })
      setMessages((m) => [...m, {
        key: nextKey(), role: 'bot', answer: r.answer, grounded: r.grounded, sources: r.sources || [], mode: r.mode,
        degraded: r.degraded, doubtId: r.doubt_id, helpful: null, chapter,
      }])
      onAsked?.(r)
      return true
    } catch (err) {
      setMessages((m) => [...m, { key: nextKey(), role: 'error', text: tutorErrorText(err), question, chapter }])
      return false
    } finally {
      setBusy(false)
    }
  }, [busy, language, onAsked])

  // Re-sends the question from an error message (and removes that error).
  const retry = useCallback((msg) => {
    setMessages((m) => {
      const i = m.findIndex((x) => x.key === msg.key)
      // Drop the error and the user bubble right before it; ask() adds the question again.
      return i > 0 && m[i - 1].role === 'user' ? [...m.slice(0, i - 1), ...m.slice(i + 1)] : m.filter((x) => x.key !== msg.key)
    })
    return ask(msg.question, msg.chapter)
  }, [ask])

  // Helpful / not helpful. Clicking the selected choice again clears it.
  const setFeedback = useCallback(async (doubtId, value) => {
    const current = messages.find((m) => m.role === 'bot' && m.doubtId === doubtId)?.helpful ?? null
    const next = current === value ? null : value
    const apply = (v) => setMessages((m) => m.map((x) => (x.role === 'bot' && x.doubtId === doubtId ? { ...x, helpful: v } : x)))
    apply(next)
    try {
      await api(`/me/doubts/${doubtId}/feedback`, { method: 'POST', body: { helpful: next } })
      onFeedback?.(doubtId, next)
    } catch {
      apply(current)
    }
  }, [messages, onFeedback])

  // Puts a saved doubt (from history) back into the thread, or highlights it if it is already there.
  const openDoubt = useCallback((d) => {
    const existing = messages.find((m) => m.role === 'bot' && m.doubtId === d.id)
    if (existing) { setHighlight(existing.key); return }
    const chapter = { id: d.chapter_id, title: d.chapter, subject: d.subject }
    const botKey = nextKey()
    setMessages((m) => [...m,
      { key: nextKey(), role: 'user', text: d.question, chapter, fromHistory: true, createdAt: d.created_at },
      { key: botKey, role: 'bot', answer: d.answer, grounded: d.grounded, sources: d.sources || [], doubtId: d.id,
        helpful: d.helpful ?? null, chapter, fromHistory: true, createdAt: d.created_at },
    ])
    setHighlight(botKey)
  }, [messages])

  const addDivider = useCallback((text) => {
    setMessages((m) => {
      if (!m.length) return m
      const divider = { key: nextKey(), role: 'divider', text }
      return m[m.length - 1].role === 'divider' ? [...m.slice(0, -1), divider] : [...m, divider]
    })
  }, [])

  const clear = useCallback(() => { setMessages([]); setHighlight(null) }, [])

  return { messages, busy, language, setLanguage, ask, retry, setFeedback, openDoubt, addDivider, clear, highlight }
}
