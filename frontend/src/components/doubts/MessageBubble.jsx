import { Icon } from '../ui'
import AnswerText from './AnswerText'
import { dateGroupLabel, isExtractive, stripExtractiveLead } from './format'

export function BotAvatar({ size = 'h-9 w-9' }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-accent-100 text-accent-700 ring-4 ring-white`} aria-hidden="true">
      <Icon name="bot" className="h-5 w-5" />
    </span>
  )
}

export function UserBubble({ msg, compact }) {
  return (
    <div className="flex justify-end">
      <div className={`max-w-[85%] ${compact ? '' : 'sm:max-w-xl'}`}>
        <p className="sr-only">You asked:</p>
        <p className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand-600 px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-sm">{msg.text}</p>
        {msg.fromHistory && msg.createdAt && (
          <p className="mt-1 text-right text-xs text-slate-500">From your doubts · {dateGroupLabel(msg.createdAt)}</p>
        )}
      </div>
    </div>
  )
}

function SourcesBox({ sources, compact }) {
  if (!sources?.length) return null
  return (
    <div className="rounded-xl border border-accent-600/20 bg-accent-50 p-3.5">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-accent-700">
        <Icon name="book" className="h-4 w-4" />Sources
      </p>
      <ul className="mt-2 space-y-2">
        {sources.map((s, i) => (
          <li key={i} className="text-sm text-slate-700">
            <span className="font-medium text-slate-900">{s.material}</span>
            <span className="ml-1.5 inline-flex rounded-md bg-white px-1.5 py-px text-xs font-semibold text-accent-700 ring-1 ring-accent-600/20">page {s.page}</span>
            {!compact && s.snippet && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{s.snippet}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function FeedbackButtons({ msg, onFeedback }) {
  const btn = (value, icon, label) => {
    const on = msg.helpful === value
    const tone = value ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-amber-600 bg-amber-50 text-amber-900'
    return (
      <button type="button" aria-pressed={on} onClick={() => onFeedback(msg.doubtId, value)}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${on ? tone : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}`}>
        <Icon name={icon} className="h-3.5 w-3.5" />{label}
      </button>
    )
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500">Was this helpful?</span>
      {btn(true, 'thumbUp', 'Helpful')}
      {btn(false, 'thumbDown', 'Not helpful')}
      {msg.helpful !== null && msg.helpful !== undefined && <span className="text-xs text-slate-500" role="status">Thanks.</span>}
    </div>
  )
}

export function TutorBubble({ msg, onFeedback, compact, highlighted }) {
  const extractive = msg.mode === 'extractive' || isExtractive(msg.answer)
  const text = extractive ? stripExtractiveLead(msg.answer) : msg.answer
  return (
    <div className={`flex items-start gap-3 rounded-2xl transition-colors ${highlighted ? 'bg-brand-50/70 p-2 ring-2 ring-brand-100' : ''}`}>
      {!compact && <BotAvatar />}
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold text-slate-900">AI Tutor</span>
          {msg.chapter?.title && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{msg.chapter.title}</span>}
        </div>

        {msg.grounded === false ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5">
            <p className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
              <Icon name="search" className="h-3.5 w-3.5" />Not found in your notes
            </p>
            <AnswerText text={text} className="mt-2" />
            <p className="mt-2 text-sm text-amber-900">Try rephrasing, pick another chapter, or ask your teacher.</p>
          </div>
        ) : (
          <>
            {extractive && (
              <p className="flex items-start gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-900">
                <Icon name="sparkle" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                <span>Showing the most relevant passages from your notes.</span>
              </p>
            )}
            <AnswerText text={text} />
            <SourcesBox sources={msg.sources} compact={compact || extractive} />
          </>
        )}

        {msg.doubtId && onFeedback && <FeedbackButtons msg={msg} onFeedback={onFeedback} />}
      </div>
    </div>
  )
}

export function ErrorBubble({ msg, onRetry, busy }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">
        <p>{msg.text}</p>
        {onRetry && msg.question && (
          <button type="button" onClick={() => onRetry(msg)} disabled={busy}
            className="mt-2 inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500">
            <Icon name="history" className="h-3.5 w-3.5" />Try again
          </button>
        )}
      </div>
    </div>
  )
}

export function Divider({ text }) {
  return (
    <div className="flex items-center gap-3 text-xs font-medium text-slate-500" role="separator">
      <span className="h-px flex-1 bg-slate-200" />{text}<span className="h-px flex-1 bg-slate-200" />
    </div>
  )
}
