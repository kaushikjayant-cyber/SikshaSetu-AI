import { useCallback, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '../ui'
import { useApi } from '../../hooks/useApi'
import ChapterPicker from '../ChapterPicker'
import ChatThread from './ChatThread'
import ChatComposer, { PromptChips } from './ChatComposer'
import Drawer from './Drawer'
import LanguageToggle from './LanguageToggle'
import { BotAvatar } from './MessageBubble'
import { useTutorChat } from './useTutorChat'
import { defaultChapterId, lastChapter } from './format'

// Hidden on the full tutor page (it is the chat) and while taking a quiz (keeps quizzes fair, frees the buttons).
const HIDDEN = [/^\/student\/tutor/, /^\/student\/quizzes\//]

// Which chapter the current page is about, if any.
function chapterFromPath(path, subjects) {
  const ch = path.match(/^\/student\/chapters\/(\d+)/)
  if (ch) return Number(ch[1])
  const sub = path.match(/^\/student\/subjects\/(\d+)/)
  if (sub && subjects) return subjects.find((s) => s.id === Number(sub[1]))?.chapters[0]?.id ?? null
  return null
}

// Floating "Ask a doubt" button + slide-over chat, mounted by Layout on every student page.
export default function DoubtLauncher() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null) // { path, id }: a manual choice only counts on the page it was made on
  const subjects = useApi(open ? '/subjects' : null)
  const chat = useTutorChat()
  const inputRef = useRef(null)
  const close = useCallback(() => setOpen(false), [])

  if (HIDDEN.some((re) => re.test(pathname))) return null

  const all = subjects.data
  const known = (id) => all?.some((s) => s.chapters.some((c) => c.id === id))
  const candidates = [picked?.path === pathname ? picked.id : null, chapterFromPath(pathname, all), lastChapter.get()]
  const chapterId = all ? candidates.find((id) => id && known(id)) ?? defaultChapterId(all) : null
  let chapter = null
  for (const s of all || []) {
    const c = s.chapters.find((x) => x.id === chapterId)
    if (c) chapter = { id: c.id, title: c.title, subject: s.name }
  }

  function pick(id) {
    if (id === chapterId) return
    const next = all?.flatMap((s) => s.chapters).find((c) => c.id === id)
    if (next) chat.addDivider(`Now asking about ${next.title}`)
    setPicked({ path: pathname, id })
  }

  const empty = (
    <div className="flex flex-col items-center px-1 py-6 text-center">
      <BotAvatar size="h-12 w-12" />
      <p className="mt-3 font-display text-lg font-bold text-slate-900">What's your doubt?</p>
      {chapter && <PromptChips chapter={chapter} onPick={(q) => chat.ask(q, chapter)} disabled={chat.busy} className="mt-4 justify-center" />}
    </div>
  )

  return (
    <>
      {/* Icon-only circle on phones, labelled pill from sm up. Student pages reserve bottom space (PageBody) for it. */}
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
        aria-label={chat.messages.length > 0 ? 'Ask a doubt (conversation in progress)' : 'Ask a doubt'}
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-brand-600 p-2 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 transition-transform hover:-translate-y-0.5 hover:bg-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/40 sm:bottom-6 sm:right-6 sm:py-2.5 sm:pl-2.5 sm:pr-5">
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
          <Icon name="chat" className="h-5 w-5" />
          {chat.messages.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent-600 ring-2 ring-brand-600" aria-hidden="true" />}
        </span>
        <span className="hidden sm:inline" aria-hidden="true">Ask a doubt</span>
      </button>

      <Drawer open={open} onClose={close} labelledBy="doubt-launcher-title" initialFocusRef={inputRef} widthClass="w-full sm:max-w-md">
        <div className="theme-light flex items-center justify-between gap-3 bg-gradient-to-r from-brand-700 to-brand-600 px-4 py-3 text-white">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><Icon name="bot" className="h-5 w-5" /></span>
            <h2 id="doubt-launcher-title" className="text-base font-semibold">Ask a doubt</h2>
          </div>
          <button type="button" onClick={close} aria-label="Close doubt chat"
            className="rounded-lg p-1.5 text-white/90 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <Icon name="close" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          {all ? (
            <ChapterPicker value={chapterId} onChange={pick} compact fullWidth className="min-w-0 flex-1" />
          ) : (
            <p className="flex-1 text-sm text-slate-500" role="status">{subjects.error || 'Loading chapters…'}</p>
          )}
          <LanguageToggle value={chat.language} onChange={chat.setLanguage} size="sm" />
        </div>

        <ChatThread chat={chat} empty={empty} compact className="min-h-0 flex-1 px-4 py-4" />
        <ChatComposer chat={chat} chapter={chapter} inputRef={inputRef} showChips={false} compact />

        <Link to={chapter ? `/student/tutor?chapter=${chapter.id}` : '/student/tutor'}
          className="flex items-center justify-center gap-1.5 border-t border-slate-200 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
          <Icon name="history" className="h-4 w-4" />Open full tutor <Icon name="arrow" className="h-4 w-4" />
        </Link>
      </Drawer>
    </>
  )
}
