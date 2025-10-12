import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { State } from '@/types'
import { DefaultState, STORAGE_KEY } from '@/lib/state'
import { rankForWins } from '@/lib/core'

export default function MiscPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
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

      
    </div>
  )
}
