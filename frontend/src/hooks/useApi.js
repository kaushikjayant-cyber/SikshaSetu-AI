import { useEffect, useState } from 'react'
import { api } from '../api/client'

// Loads a GET endpoint (pass path=null to skip). Change `version` to reload. Returns { data, error, loading }.
// A reload of the same path keeps the old data on screen; a different path never shows the previous path's data.
export function useApi(path, version = 0) {
  const [state, setState] = useState({ path, data: null, error: '', loading: !!path })
  useEffect(() => {
    if (!path) return
    let cancelled = false
    api(path)
      .then((data) => !cancelled && setState({ path, data, error: '', loading: false }))
      .catch((e) => !cancelled && setState({ path, data: null, error: e.message, loading: false }))
    return () => { cancelled = true }
  }, [path, version])
  if (state.path !== path) return path ? LOADING : IDLE
  return state
}

const LOADING = Object.freeze({ data: null, error: '', loading: true })
const IDLE = Object.freeze({ data: null, error: '', loading: false })
