import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './ui'
import ChatThread from './doubts/ChatThread'
import ChatComposer, { PromptChips } from './doubts/ChatComposer'
import LanguageToggle from './doubts/LanguageToggle'
import { BotAvatar } from './doubts/MessageBubble'
import { useTutorChat } from './doubts/useTutorChat'

// Embedded tutor chat for one chapter (used on the chapter page). Built from the shared doubts/* pieces.
export default function TutorChat({ chapter, chapterId, chapterTitle }) {
  const ch = chapter || { id: chapterId, title: chapterTitle }
  const chat = useTutorChat()
  const inputRef = useRef(null)

  const empty = (
    <div className="flex flex-col items-center px-2 py-6 text-center">
      <BotAvatar size="h-12 w-12" />
      <p className="mt-3 font-display text-base font-bold text-slate-900">Stuck on something?</p>
      <PromptChips chapter={ch} onPick={(q) => chat.ask(q, ch)} disabled={chat.busy} className="mt-4 justify-center" />
    </div>
  )

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Ask the AI tutor">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-100 text-accent-700"><Icon name="bot" className="h-5 w-5" /></span>
          <h2 className="text-base font-semibold text-slate-900">Ask the AI tutor</h2>
        </div>
        <LanguageToggle value={chat.language} onChange={chat.setLanguage} size="sm" />
      </div>
      <ChatThread chat={chat} empty={empty} className="max-h-[28rem] min-h-[14rem] px-5 py-4" />
      <ChatComposer chat={chat} chapter={ch} inputRef={inputRef} showChips={chat.messages.length > 0} compact />
      <Link to={`/student/tutor?chapter=${ch.id}`}
        className="flex items-center justify-center gap-1.5 border-t border-slate-200 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500">
        Open full tutor <Icon name="arrow" className="h-4 w-4" />
      </Link>
    </section>
  )
}
