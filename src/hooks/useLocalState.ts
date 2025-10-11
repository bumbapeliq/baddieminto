import React from 'react'
import type { State } from '@/types'
import { DefaultState, STORAGE_KEY } from '@/lib/state'
import { now } from '@/lib/core'

export function useLocalState(){
  const [state, setState] = React.useState<State>(()=>{
    try{ const raw = localStorage.getItem(STORAGE_KEY); return raw? JSON.parse(raw) as State : DefaultState() }catch{ return DefaultState() }
  })
  React.useEffect(()=>{ localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, meta: { ...state.meta, updatedAt: now() } })) },[state])
  return [state, setState] as const
}

