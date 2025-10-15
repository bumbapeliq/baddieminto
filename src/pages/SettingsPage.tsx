import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { State } from '@/types'

export default function SettingsPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  const [t1,setT1]=useState<number|string>(state.settings.promotionThresholds[0])
  const [t2,setT2]=useState<number|string>(state.settings.promotionThresholds[1])
  const [t3,setT3]=useState<number|string>(state.settings.promotionThresholds[2])
  const [recent,setRecent]=useState<number|string>(state.settings.recentPairLimit ?? 5)
  const [rest,setRest]=useState<number|string>(state.settings.minRestMatches ?? 2)

  function save(){
    const a=parseInt(String(t1))||1
    const b=parseInt(String(t2))||a+1
    const c=parseInt(String(t3))||b+1
    const arr=[a,b,c].sort((x,y)=>x-y) as [number,number,number]
    const r=Math.max(0, parseInt(String(recent))||0)
    const restGap=Math.max(0, parseInt(String(rest))||0)
    setState(s=> ({
      ...s,
      settings: { ...s.settings, promotionThresholds: arr, recentPairLimit: r, minRestMatches: restGap },
      players: s.players.map(p=> ({...p, rank: (p.wins>=arr[2]?3:(p.wins>=arr[1]?2:(p.wins>=arr[0]?1:0)))}))
    }))
    alert('Pengaturan disimpan. Peringkat dihitung ulang.')
  }

  return (
    <Card>
      <CardHeader><CardTitle>Pengaturan Sistem</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-5">
          <div>
            <label className="mb-1 block text-sm text-slate-700">Pemula → Menengah (wins)</label>
            <Input type="number" min={1} step={1} value={t1} onChange={e=>setT1(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-700">Menengah → Lumayan (wins)</label>
            <Input type="number" min={1} step={1} value={t2} onChange={e=>setT2(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-700">Lumayan → Master (wins)</label>
            <Input type="number" min={1} step={1} value={t3} onChange={e=>setT3(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-700">Cooldown Pasangan (match)</label>
            <Input type="number" min={0} step={1} value={recent} onChange={e=>setRecent(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-slate-700">Jeda Minimum Pemain (match)</label>
            <Input type="number" min={0} step={1} value={rest} onChange={e=>setRest(e.target.value)} />
          </div>
        </div>
        <div className="mt-3"><Button onClick={save}>Simpan</Button></div>
        <div className="mt-2 text-sm text-slate-600">Cooldown pasangan mencegah dua pemain berpasangan lagi dalam N match terakhir. Jeda minimum pemain memastikan pemain tidak main lagi dalam N match terakhir (lintas lapangan). Set 0 untuk menonaktifkan.</div>
      </CardContent>
    </Card>
  )
}
