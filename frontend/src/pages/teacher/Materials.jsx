import { useEffect, useState } from 'react'
import Layout from '../../components/Layout'
import ChapterPicker from '../../components/ChapterPicker'
import { ErrorBox, Loading } from '../../components/Status'
import { api, BASE, errorText, tokenStore } from '../../api/client'
import { useApi } from '../../hooks/useApi'
import { btnPrimary, Icon, PageHeader } from '../../components/ui'
import { EmptyState, Pill } from '../../components/teacher/kit'

const BADGE = { ready: ['green', '✓', 'Ready'], processing: ['amber', '●', 'Processing…'], failed: ['red', '!', 'Failed'] }
const inputCls = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500'

export default function Materials() {
  const [chapterId, setChapterId] = useState(null)
  const [version, setVersion] = useState(0)
  const [title, setTitle] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState({ type: '', text: '' })
  const list = useApi(chapterId ? `/teacher/materials?chapter_id=${chapterId}` : null, version)

  // While anything is still being processed, check again every 2 seconds.
  const processing = list.data?.some((m) => m.status === 'processing')
  useEffect(() => {
    if (!processing) return
    const t = setInterval(() => setVersion((v) => v + 1), 2000)
    return () => clearInterval(t)
  }, [processing])

  async function upload(e) {
    e.preventDefault()
    setBusy(true)
    setMsg({ type: '', text: '' })
    try {
      const form = new FormData()
      form.append('chapter_id', chapterId)
      form.append('title', title)
      form.append('file', file)
      const res = await fetch(`${BASE}/teacher/materials`, { method: 'POST', headers: { Authorization: `Bearer ${tokenStore.get()}` }, body: form })
      const data = await res.json().catch(() => null)
      if (res.status === 401) { tokenStore.clear(); window.location.assign('/login'); return }
      if (!res.ok) throw new Error(res.status === 413 ? 'File is too large (limit 4 MB)' : errorText(data?.detail))
      setTitle(''); setFile(null); e.target.reset()
      setMsg(data?.status === 'failed'
        ? { type: 'error', text: 'Uploaded, but no readable text was found. Scanned pages do not work; use a PDF with selectable text.' }
        : { type: 'ok', text: 'Uploaded. The AI tutor can use it now.' })
      setVersion((v) => v + 1)
    } catch (err) {
      setMsg({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  async function open(m) {
    const res = await fetch(`${BASE}/materials/${m.id}/file`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } })
    if (!res.ok) return setMsg({ type: 'error', text: 'Could not open this file.' })
    const url = URL.createObjectURL(await res.blob())
    window.open(url, '_blank')
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  async function remove(m) {
    if (!window.confirm(`Delete "${m.title}"? The AI tutor will stop using it.`)) return
    setMsg({ type: '', text: '' })
    try {
      await api(`/teacher/materials/${m.id}`, { method: 'DELETE' })
      setMsg({ type: 'ok', text: 'File deleted.' })
      setVersion((v) => v + 1)
    } catch (err) {
      setMsg({ type: 'error', text: err.message })
    }
  }

  return (
    <Layout title="Teacher">
      <div className="space-y-6">
        <PageHeader title="Study materials" subtitle="The AI tutor answers student doubts from these files." />

        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <ChapterPicker value={chapterId} onChange={setChapterId} />
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          <form onSubmit={upload} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon name="download" className="h-4 w-4 rotate-180" /></span>
              <h2 className="font-display text-base font-semibold text-slate-900">Upload material</h2>
            </div>
            <label className="text-sm font-medium text-slate-700">Title
              <input required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
            </label>
            <label className="text-sm font-medium text-slate-700">File (.pdf or .txt, up to 4 MB)
              <input required type="file" accept=".pdf,.txt" onChange={(e) => setFile(e.target.files[0])}
                className="mt-1 block w-full rounded-lg border border-dashed border-slate-300 bg-white p-2 text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100" />
            </label>
            <button type="submit" disabled={busy || !chapterId || !file} className={`${btnPrimary} self-start`}>
              {busy ? 'Uploading…' : 'Upload'}
            </button>
            <div aria-live="polite">
              {msg.text && (msg.type === 'error'
                ? <ErrorBox message={msg.text} />
                : <p className="flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800 ring-1 ring-inset ring-green-200"><Icon name="check" className="h-4 w-4" />{msg.text}</p>)}
            </div>
          </form>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7" aria-labelledby="mat-h">
            <header className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
              <h2 id="mat-h" className="font-display text-base font-semibold text-slate-900">Files for this chapter</h2>
              {list.data && <span className="text-sm tabular-nums text-slate-500">{list.data.length} file{list.data.length === 1 ? '' : 's'}</span>}
            </header>
            {list.loading && <div className="px-5"><Loading /></div>}
            <ul className="divide-y divide-slate-100">
              {list.data?.map((m) => {
                const [tone, icon, label] = BADGE[m.status] || ['neutral', '–', m.status]
                return (
                  <li key={m.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Icon name="file" className="h-4 w-4" /></span>
                      <span className="truncate font-medium text-slate-900" title={m.title}>{m.title}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-3 text-sm">
                      <Pill tone={tone} icon={icon}>{label}</Pill>
                      {m.status === 'ready' && <button type="button" onClick={() => open(m)} className="rounded font-semibold text-brand-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" aria-label={`Open ${m.title}`}>Open</button>}
                      {m.status !== 'processing' && <button type="button" onClick={() => remove(m)} className="rounded font-semibold text-red-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" aria-label={`Delete ${m.title}`}>Delete</button>}
                    </span>
                  </li>
                )
              })}
            </ul>
            {list.error && <div className="p-5"><ErrorBox message={list.error} /></div>}
            {list.data?.length === 0 && <div className="p-5"><EmptyState icon="file" title="No files for this chapter yet" /></div>}
          </section>
        </div>
      </div>
    </Layout>
  )
}
