import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Layout from '../../components/Layout'
import { ErrorBox } from '../../components/Status'
import { Icon } from '../../components/ui'
import { useAuth } from '../../auth/AuthContext'
import { useApi } from '../../hooks/useApi'
import ChatThread from '../../components/doubts/ChatThread'
import ChatComposer from '../../components/doubts/ChatComposer'
import DoubtHistory from '../../components/doubts/DoubtHistory'
import Drawer from '../../components/doubts/Drawer'
import LanguageToggle from '../../components/doubts/LanguageToggle'
import { BotAvatar } from '../../components/doubts/MessageBubble'
import { useTutorChat } from '../../components/doubts/useTutorChat'
import { defaultChapterId, lastChapter, noNotes, suggestedPrompts } from '../../components/doubts/format'
import { firstName } from '../../components/student/theme'

const selectCls = 'h-9 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white pl-2.5 pr-8 text-sm font-medium text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-100'
const iconBtn = 'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'
const PANEL_KEY = 'ss_doubts_panel'
const WIDE = '(min-width: 1280px)'

// Wide screens show the doubts list beside the chat (collapsible); smaller ones slide it in over the page.
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  useEffect(() => {
    const m = window.matchMedia(WIDE)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

function findChapter(subjects, id) {
  for (const s of subjects || []) {
    const c = s.chapters.find((x) => x.id === id)
    if (c) return { ...c, subjectId: s.id, subject: s.name }
  }
  return null
}

function Welcome({ name, chapter, onPick, busy }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
      <BotAvatar size="h-14 w-14" />
      <h2 className="mt-4 font-display text-xl font-bold text-slate-900 sm:text-2xl">Hi {name}, what's your doubt?</h2>
      <p className="mt-1 text-sm text-slate-600">
        {chapter ? <>Chapter: <b className="font-semibold text-slate-900">{chapter.title}</b></> : 'Pick a chapter above to start.'}
      </p>
      {chapter && (
        <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
          {suggestedPrompts(chapter.title).map((p) => (
            <button key={p.label} type="button" disabled={busy} onClick={() => onPick(p.question)}
              className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left text-sm font-medium text-slate-800 shadow-sm transition-colors hover:border-brand-500 hover:bg-brand-50 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
              <span className="flex min-w-0 items-center gap-2"><Icon name="sparkle" className="h-4 w-4 shrink-0 text-brand-500" />{p.label}</span>
              <Icon name="arrow" className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-brand-600" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Tutor() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const subjects = useApi('/subjects')
  const [version, setVersion] = useState(0)
  const wide = useWide()
  const [drawerOpen, setDrawerOpen] = useState(false)                                          // small screens
  const [panelOpen, setPanelOpen] = useState(() => localStorage.getItem(PANEL_KEY) === 'open') // wide screens
  const inputRef = useRef(null)
  const historyBtnRef = useRef(null)
  const chapterSelectId = useId()

  const refresh = useCallback(() => setVersion((v) => v + 1), [])
  const chat = useTutorChat({ onAsked: refresh, onFeedback: refresh })

  // The chapter lives in the URL (?chapter=ID), so links from other pages open the right context.
  const list = subjects.data
  const chapter = useMemo(() => {
    if (!list) return null
    const fromUrl = findChapter(list, Number(params.get('chapter')))
    if (fromUrl) return fromUrl
    const subj = list.find((s) => s.id === Number(params.get('subject')))
    if (subj?.chapters[0]) return findChapter(list, defaultChapterId(list, subj.id))
    return findChapter(list, lastChapter.get()) || findChapter(list, defaultChapterId(list))
  }, [list, params])
  const subject = list?.find((s) => s.id === chapter?.subjectId)

  const doubts = useApi(subject ? `/me/doubts?subject_id=${subject.id}&limit=100` : null, version)
  const openIds = chat.messages.filter((m) => m.role === 'bot' && m.doubtId).map((m) => m.doubtId)

  function selectChapter(id, { announce = true } = {}) {
    const next = findChapter(list, id)
    if (!next || next.id === chapter?.id) return
    if (announce) chat.addDivider(`Now asking about ${next.title}`)
    setParams({ chapter: String(next.id) }, { replace: true })
  }

  function openDoubt(d) {
    if (d.chapter_id !== chapter?.id) selectChapter(d.chapter_id, { announce: false })
    chat.openDoubt(d)
    setDrawerOpen(false)
  }

  function toggleHistory() {
    if (!wide) { setDrawerOpen(true); return }
    const next = !panelOpen
    setPanelOpen(next)
    localStorage.setItem(PANEL_KEY, next ? 'open' : 'closed')
    if (!next) historyBtnRef.current?.focus() // the panel becomes inert, so keep keyboard focus somewhere useful
  }

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])
  const historyShown = wide ? panelOpen : drawerOpen
  const count = doubts.data?.length || 0
  const name = firstName(user?.name)

  const history = (
    <DoubtHistory doubts={doubts.data} loading={doubts.loading} error={doubts.error} onOpen={openDoubt}
      subjectName={subject?.name} openIds={openIds} titleId={wide ? undefined : 'doubt-history-title'} />
  )

  return (
    <Layout fit>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display text-2xl font-bold text-slate-900 md:text-[1.75rem] md:leading-tight">AI Tutor</h1>
        <span className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-xs font-semibold text-accent-700">
          <Icon name="shield" className="h-3.5 w-3.5" />Answers from your notes
        </span>
      </div>

      {subjects.error && <div className="mt-4"><ErrorBox message={subjects.error} /></div>}

      <div className="mt-4 flex h-[calc(100dvh-10rem)] min-h-[28rem]">
        <section aria-label="Chat with the AI tutor" className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 sm:flex-nowrap sm:px-4">
            <label htmlFor={chapterSelectId} className="sr-only">Chapter the tutor answers from</label>
            <select id={chapterSelectId} className={`${selectCls} flex-1 basis-full sm:basis-auto sm:max-w-80`} value={chapter?.id || ''} disabled={!list}
              onChange={(e) => selectChapter(Number(e.target.value))}>
              {!list && <option value="">Loading…</option>}
              {list?.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {s.chapters.map((c) => <option key={c.id} value={c.id}>{s.name} · Ch {c.number}: {c.title}{noNotes(c)}</option>)}
                </optgroup>
              ))}
            </select>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <LanguageToggle value={chat.language} onChange={chat.setLanguage} size="sm" />
              {chat.messages.length > 0 && (
                <button type="button" onClick={chat.clear} className={iconBtn} title="New chat">
                  <Icon name="plus" className="h-4 w-4" /><span className="hidden sm:inline">New chat</span>
                </button>
              )}
              <button ref={historyBtnRef} type="button" onClick={toggleHistory} aria-expanded={historyShown} aria-controls={wide ? 'doubts-panel' : undefined}
                className={`${iconBtn} ${historyShown ? 'bg-brand-50 text-brand-700' : ''}`} title={historyShown ? 'Hide my doubts' : 'Show my doubts'}>
                <Icon name="history" className="h-4 w-4" />
                <span className="hidden sm:inline">My doubts</span>
                {count > 0 && <span className="rounded-full bg-brand-100 px-1.5 text-xs tabular-nums text-brand-700">{count}</span>}
              </button>
            </div>
          </div>
          <ChatThread chat={chat} className="min-h-0 flex-1 px-4 py-5 sm:px-6"
            empty={<Welcome name={name} chapter={chapter} busy={chat.busy} onPick={(q) => chat.ask(q, chapter)} />} />
          <ChatComposer chat={chat} chapter={chapter} inputRef={inputRef} showChips={chat.messages.length > 0} chipsRow />
        </section>

        {wide && (
          <aside id="doubts-panel" aria-label="My doubts" inert={!panelOpen}
            className={`shrink-0 overflow-hidden transition-[width,opacity,margin] duration-300 ease-out motion-reduce:transition-none ${panelOpen ? 'ml-4 w-80 opacity-100' : 'ml-0 w-0 opacity-0'}`}>
            <div className="relative h-full w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <button type="button" onClick={toggleHistory} aria-label="Hide my doubts"
                className="absolute right-2 top-2.5 z-10 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                <Icon name="close" className="h-4 w-4" />
              </button>
              {history}
            </div>
          </aside>
        )}
      </div>

      <Drawer open={!wide && drawerOpen} onClose={closeDrawer} labelledBy="doubt-history-title" widthClass="w-[88%] max-w-sm">
        <button type="button" onClick={closeDrawer} aria-label="Close my doubts"
          className="absolute right-2 top-2.5 z-10 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <Icon name="close" className="h-4 w-4" />
        </button>
        <div className="min-h-0 flex-1">{history}</div>
      </Drawer>
    </Layout>
  )
}
