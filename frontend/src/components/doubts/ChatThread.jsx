import { useEffect, useRef } from 'react'
import { BotAvatar, Divider, ErrorBubble, TutorBubble, UserBubble } from './MessageBubble'

function Thinking({ compact }) {
  return (
    <div className="flex items-center gap-3" role="status">
      {!compact && <BotAvatar />}
      <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3 text-sm text-slate-600">
        <span className="flex gap-1" aria-hidden="true">
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-500" />
        </span>
        Thinking…
      </div>
    </div>
  )
}

// Scrollable conversation. `chat` is the object returned by useTutorChat.
export default function ChatThread({ chat, empty, compact = false, className = '' }) {
  const boxRef = useRef(null)
  const { messages, busy, highlight } = chat

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    if (highlight) {
      box.querySelector(`[data-key="${highlight}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' })
    }
  }, [messages.length, busy, highlight])

  return (
    <div ref={boxRef} className={`overflow-y-auto overscroll-contain ${className}`}>
      {messages.length === 0 && !busy && empty}
      <ol className="space-y-5" aria-live="polite" aria-relevant="additions" aria-label="Conversation with the AI tutor">
        {messages.map((m) => (
          <li key={m.key} data-key={m.key} className="scroll-mt-4">
            {m.role === 'user' && <UserBubble msg={m} compact={compact} />}
            {m.role === 'bot' && <TutorBubble msg={m} compact={compact} onFeedback={chat.setFeedback} highlighted={highlight === m.key} />}
            {m.role === 'error' && <ErrorBubble msg={m} onRetry={chat.retry} busy={busy} />}
            {m.role === 'divider' && <Divider text={m.text} />}
          </li>
        ))}
      </ol>
      {busy && <div className="mt-5"><Thinking compact={compact} /></div>}
    </div>
  )
}
