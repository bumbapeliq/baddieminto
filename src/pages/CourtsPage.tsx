import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { State } from '@/types'
import { uid } from '@/lib/core'

export default function CourtsPage({ state, setState, onStart, onFinish, onCancel }: { state: State, setState: React.Dispatch<React.SetStateAction<State>>, onStart:(id:string)=>void, onFinish:(id:string,w:'A'|'B')=>void, onCancel:(id:string)=>void }){
  const [name,setName]=useState('')
  function addCourt(){ const n=name.trim(); if(!n) return; setState(s=>({...s, courts:[...s.courts, {id:uid(), name:n, currentMatchId:null}]})); setName('') }
  function deleteCourt(id:string){ const c=state.courts.find(x=>x.id===id); if(!c) return; const m=state.matches.find(m=>m.id===c.currentMatchId); if(m&&m.status==='ongoing'){ alert('Tidak bisa hapus: ada pertandingan berjalan.'); return } if(!confirm('Hapus lapangan ini?')) return; setState(s=>({...s, courts:s.courts.filter(x=>x.id!==id)})) }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 auto-rows-fr">
      <Card className="h-full">
        <CardHeader><CardTitle>Tambah Lapangan</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center gap-3"><Input placeholder="Nama lapangan (mis. Court 1)" value={name} onChange={e=>setName(e.target.value)} onKeyDown={e=> e.key==='Enter' && addCourt()} /><Button onClick={addCourt}>Tambah</Button></div>
        </CardContent>
      </Card>
      <Card className="h-full">
        <CardHeader><CardTitle>Daftar Lapangan</CardTitle></CardHeader>
        <CardContent>
          {state.courts.length===0? <div className="text-slate-600">Belum ada lapangan.</div> : (
            <div className="space-y-2">
              {state.courts.map((c, idx)=>{ const ongoing = c.currentMatchId? state.matches.find(m=>m.id===c.currentMatchId): null; return (
                <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-7 w-7 place-items-center rounded-full bg-emerald-100 text-emerald-700 text-sm font-semibold">{idx+1}</div>
                    <div>
                      <div className="flex items-center gap-2"><span className="font-semibold">{c.name}</span>{ongoing? <Badge variant="yellow">Sedang main</Badge> : <Badge>Kosong</Badge>}</div>
                      <div className="text-xs text-slate-600">ID: {c.id}</div>
                    </div>
                  </div>
                  <Button variant="destructive" onClick={()=>deleteCourt(c.id)}>Hapus</Button>
                </div>
              )})}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
