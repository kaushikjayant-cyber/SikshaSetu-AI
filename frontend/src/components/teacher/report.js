import { BASE, tokenStore } from '../../api/client'

/** Downloads the class CSV report with the signed-in teacher's token. Throws an Error with a friendly message on failure. */
export async function downloadClassReport(classId, className) {
  let res
  try {
    res = await fetch(`${BASE}/teacher/classes/${classId}/report.csv`, { headers: { Authorization: `Bearer ${tokenStore.get()}` } })
  } catch {
    throw new Error('Cannot reach the server. Please try again.')
  }
  if (!res.ok) throw new Error('Could not download the report. Please try again.')
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = `class-${className}-report.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
