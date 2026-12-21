import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'

// Creates a targeted practice quiz for a topic (POST /me/practice) and opens it.
export function usePractice() {
  const navigate = useNavigate()
  const [pendingId, setPendingId] = useState(null)
  const [error, setError] = useState('')

  async function practise(topicId) {
    if (pendingId) return
    setError('')
    setPendingId(topicId)
    try {
      const r = await api('/me/practice', { method: 'POST', body: { topic_id: topicId } })
      navigate(`/student/quizzes/${r.quiz_id}`)
    } catch (e) {
      setError(e.message)
      setPendingId(null)
    }
  }

  return { practise, pendingId, error }
}
