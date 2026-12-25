import { useEffect, useState } from 'react'
import { request } from './api'

export function useList(path, updated) {
  const [state, setState] = useState({ path: null, rows: [], error: '' })
  useEffect(() => {
    if (!path) return
    let active = true
    request(path).then(rows => {
      if (active) setState({ path, rows, error: '' })
    }).catch(err => {
      if (active) setState({ path, rows: [], error: err.message })
    })
    return () => { active = false }
  }, [path, updated])
  if (path !== state.path) return { rows: [], error: '', loading: true }
  return state
}
