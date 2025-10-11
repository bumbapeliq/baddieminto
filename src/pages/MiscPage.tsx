import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { State } from '@/types'
import { DefaultState, STORAGE_KEY } from '@/lib/state'
import { rankForWins } from '@/lib/core'

export default function MiscPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  const [t1,setT1]=useState<number|string>(state.settings.promotionThresholds[0])
  const [t2,setT2]=useState<number|string>(state.settings.promotionThresholds[1])
  const [t3,setT3]=useState<number|string>(state.settings.promotionThresholds[2])

  function clearAll(){
    if(!confirm('Hapus semua data? Ini akan menghapus pemain, lapangan, blacklist, pertandingan, dan pengaturan.')) return
    localStorage.removeItem(STORAGE_KEY)
    setState(DefaultState())
    alert('Data dibersihkan.')
  }

  function clearHistory(){
    if(!confirm('Hapus semua history pertandingan? Pertandingan berjalan akan dibatalkan. Statistik pemain tidak otomatis diubah.')) return
    setState(s=>({
      ...s,
      matches: [],
      courts: s.courts.map(c=> ({...c, currentMatchId: null})),
    }))
    alert('History pertandingan dihapus.')
  }

  function resetPlayerStats(){
    if(!confirm('Reset statistik semua pemain (menang/kalah/main) ke 0?')) return
    setState(s=>({
      ...s,
      players: s.players.map(p=> ({...p, wins:0, losses:0, games:0, lastPlayed:0, rank: rankForWins(0, s.settings.promotionThresholds)}))
    }))
    alert('Statistik pemain direset.')
  }

  function saveThresholds(){
    const a=parseInt(String(t1))||1; const b=parseInt(String(t2))||a+1; const c=parseInt(String(t3))||b+1
    const arr=[a,b,c].sort((x,y)=>x-y) as [number,number,number]
    setState(s=> ({
      ...s,
      settings: { ...s.settings, promotionThresholds: arr },
      players: s.players.map(p=> ({...p, rank: rankForWins(p.wins, arr)})),
    }))
    alert('Threshold disimpan dan peringkat dihitung ulang.')
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Clear All Data</CardTitle></CardHeader>
        <CardContent>
          <p className="mb-3 text-sm text-slate-600">Menghapus seluruh data di localStorage (pemain, lapangan, blacklist, pertandingan, pengaturan).</p>
          <Button variant="destructive" onClick={clearAll}>Hapus Semua Data</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>History & Statistik</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          <div>
            <p className="mb-2 text-sm text-slate-600">Hapus semua history pertandingan. Statistik pemain tidak diubah.</p>
            <Button variant="warning" onClick={clearHistory}>Hapus Semua History</Button>
          </div>
          <div>
            <p className="mb-2 text-sm text-slate-600">Reset statistik semua pemain (menang/kalah/main) ke 0.</p>
            <Button variant="secondary" onClick={resetPlayerStats}>Reset Statistik Pemain</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader><CardTitle>Pengaturan Threshold Rank (duplikat)</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm text-slate-700">Pemula → Menengah (menang ≥)</label>
              <Input type="number" min={1} step={1} value={t1} onChange={e=>setT1(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm text-slate-700">Menengah → Lumayan Jago (menang ≥)</label>
              <Input type="number" min={1} step={1} value={t2} onChange={e=>setT2(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-sm text-slate-700">Lumayan Jago → Master (menang ≥)</label>
              <Input type="number" min={1} step={1} value={t3} onChange={e=>setT3(e.target.value)} />
            </div>
          </div>
          <div className="mt-3"><Button onClick={saveThresholds}>Simpan</Button></div>
          <div className="mt-2 text-sm text-slate-600">Pengaturan ini sama dengan tab Pengaturan, disediakan juga di sini untuk kemudahan.</div>
        </CardContent>
      </Card>
    </div>
  )
}
