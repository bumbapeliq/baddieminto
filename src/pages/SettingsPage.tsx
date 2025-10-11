import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import type { State } from '@/types'

export default function SettingsPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  const [t1,setT1]=useState<number|string>(state.settings.promotionThresholds[0])
  const [t2,setT2]=useState<number|string>(state.settings.promotionThresholds[1])
  const [t3,setT3]=useState<number|string>(state.settings.promotionThresholds[2])
  function save(){ const a=parseInt(String(t1))||1; const b=parseInt(String(t2))||a+1; const c=parseInt(String(t3))||b+1; const arr=[a,b,c].sort((x,y)=>x-y) as [number,number,number]; setState(s=> ({...s, settings:{...s.settings, promotionThresholds: arr}, players: s.players.map(p=>({...p, rank: (p.wins>=arr[2]?3:(p.wins>=arr[1]?2:(p.wins>=arr[0]?1:0)))})) })); alert('Threshold disimpan dan peringkat dihitung ulang.') }
  return (
    <Card>
      <CardHeader><CardTitle>Pengaturan Sistem</CardTitle></CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
          <div><label className="mb-1 block text-sm text-slate-700">Pemula → Menengah (menang ≥)</label><Input type="number" min={1} step={1} value={t1} onChange={e=>setT1(e.target.value)} /></div>
          <div><label className="mb-1 block text-sm text-slate-700">Menengah → Lumayan Jago (menang ≥)</label><Input type="number" min={1} step={1} value={t2} onChange={e=>setT2(e.target.value)} /></div>
          <div><label className="mb-1 block text-sm text-slate-700">Lumayan Jago → Master (menang ≥)</label><Input type="number" min={1} step={1} value={t3} onChange={e=>setT3(e.target.value)} /></div>
        </div>
        <div className="mt-3"><Button onClick={save}>Simpan</Button></div>
        <div className="mt-2 text-sm text-slate-600">Kenaikan otomatis berdasarkan total menang. Tidak ada penurunan otomatis, kecuali data/history dihapus.</div>
      </CardContent>
    </Card>
  )
}

