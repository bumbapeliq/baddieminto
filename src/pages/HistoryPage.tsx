import React, { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Calendar, Trash2, Trophy } from 'lucide-react'
import type { State } from '@/types'
import { rankForWins } from '@/lib/core'

export default function HistoryPage({ state, setState }: { state: State, setState: React.Dispatch<React.SetStateAction<State>> }){
  const [q,setQ]=useState('')
  const items=useMemo(()=> state.matches.filter(m=>m.status==='completed').sort((a,b)=>b.ts-a.ts),[state.matches])
  function deleteHistory(id:string){ if(!confirm('Hapus record history ini? Statistik akan di-rollback.')) return; setState(s=>{ const idx=s.matches.findIndex(m=>m.id===id); if(idx===-1) return s; const m=s.matches[idx]; const ns={...s}; if(m.status==='completed'&&m.winner){ const win=m.winner==='A'?m.teamA:m.teamB; const lose=m.winner==='A'?m.teamB:m.teamA; ns.players=ns.players.map(p=>{ if(win.includes(p.id)){ const wins=Math.max(0,p.wins-1); const games=Math.max(0,p.games-1); return {...p, wins, games, rank: rankForWins(wins, ns.settings.promotionThresholds)} } else if(lose.includes(p.id)){ const losses=Math.max(0,p.losses-1); const games=Math.max(0,p.games-1); return {...p, losses, games, rank: rankForWins(p.wins, ns.settings.promotionThresholds)} } return p }) } ns.matches=ns.matches.filter(m=>m.id!==id); return ns }) }

  return (
    <Card>
      <CardHeader>
        <CardTitle>History Pertandingan</CardTitle>
        <div className="w-72"><Input placeholder="Cari pemain/lapangan..." value={q} onChange={e=>setQ(e.target.value)} /></div>
      </CardHeader>
      <CardContent>
        {items.length===0? <div className="text-slate-600">Belum ada history.</div> : (
          <div className="space-y-4">
            {items.map((m, idx)=>{
              const court=state.courts.find(c=>c.id===m.courtId)
              const courtIndex = court ? (state.courts.findIndex(c=>c.id===court.id) + 1) : null
              const names=(ids:string[])=> ids.map(id=> m.snapshotNames[id]|| state.players.find(p=>p.id===id)?.name || 'Unknown')
              const dt = new Date(m.ts).toLocaleString('id-ID', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })
              const labelA = 'TIM 1'
              const labelB = 'TIM 2'
              const aWin = m.winner === 'A'
              const bWin = m.winner === 'B'
              const boxBase = 'rounded-2xl p-3 border'
              const aBox = aWin ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 bg-slate-50'
              const bBox = bWin ? 'border-amber-500 bg-amber-50' : 'border-slate-100 bg-slate-50'
              const team = (lbl:string, win:boolean, list:string[]) => (
                <div className={`${boxBase} ${win? (lbl==='TIM 1'?'border-emerald-500 bg-emerald-50':'border-amber-500 bg-amber-50') : 'border-slate-100 bg-slate-50'}`}>
                  <div className="mb-1 text-xs font-semibold text-slate-600 flex items-center gap-1">{lbl} {win && <Trophy size={14} className={lbl==='TIM 1'? 'text-emerald-600':'text-amber-600'} />}</div>
                  <div className="text-slate-800 whitespace-pre-line">{list.join('\n')}</div>
                </div>
              )
              const text=`${court?court.name:(courtIndex? String(courtIndex):'Lapangan')}: [${names(m.teamA).join(' & ')}] vs [${names(m.teamB).join(' & ')}]`
              if(q && !text.toLowerCase().includes(q.toLowerCase())) return null
              return (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-600"><Calendar size={16}/> {dt}</div>
                    <button className="text-red-600 hover:text-red-700" onClick={()=>deleteHistory(m.id)} title="Hapus"><Trash2 size={18}/></button>
                  </div>
                  <div className="mb-2 text-emerald-700 text-sm font-semibold">{court?.name ?? courtIndex ?? 'Lapangan'}</div>
                  <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
                    {team(labelA, aWin, names(m.teamA))}
                    <div className="grid place-items-center text-slate-500 font-semibold">VS</div>
                    {team(labelB, bWin, names(m.teamB))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
