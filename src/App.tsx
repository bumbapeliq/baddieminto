import React, { useState } from 'react'
import { Header } from '@/components/layout/Header'
import { PageHeader } from '@/components/layout/PageHeader'
import DashboardPanel from '@/panels/DashboardPanel'
import LeaderboardPanel from '@/panels/LeaderboardPanel'
import PlayersPage from '@/pages/PlayersPage'
import CourtsPage from '@/pages/CourtsPage'
import HistoryPage from '@/pages/HistoryPage'
import SettingsPage from '@/pages/SettingsPage'
import DataPage from '@/pages/DataPage'
import MiscPage from '@/pages/MiscPage'
import type { State, Match } from '@/types'
import { uid, now, pickPlayersForMatch, rankForWins } from '@/lib/core'
import { useLocalState } from '@/hooks/useLocalState'

export default function App(){
  const [state, setState] = useLocalState()
  const [tab, setTab] = useState<'dashboard'|'players'|'courts'|'leaderboard'|'history'|'settings'|'data'|'misc'>('dashboard')

  function startMatchOnCourt(courtId:string){
    const court = state.courts.find(c=>c.id===courtId); if(!court) return alert('Lapangan tidak ditemukan');
    if(court.currentMatchId){ const m = state.matches.find(m=>m.id===court.currentMatchId); if(m&&m.status==='ongoing') return alert('Lapangan ini masih ada pertandingan berjalan.') }
    const sel = pickPlayersForMatch(state); if(!sel) return alert('Tidak cukup pemain atau kombinasi gagal (blacklist).');
    const ids=[...sel.A,...sel.B]; const snapshotNames:Record<string,string>={}; ids.forEach(id=>{ const p=state.players.find(x=>x.id===id); if(p) snapshotNames[id]=p.name })
    const match:Match={ id:uid(), courtId, ts:now(), teamA:sel.A, teamB:sel.B, status:'ongoing', winner:null, snapshotNames }
    setState(s=>({...s, matches:[...s.matches, match], courts:s.courts.map(c=>c.id===courtId?{...c, currentMatchId: match.id}:c)}))
  }

  function finishMatch(matchId:string, winner:'A'|'B'){
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m||m.status!=='ongoing') return s
      const win = winner==='A'? m.teamA : m.teamB; const lose = winner==='A'? m.teamB : m.teamA
      const players = s.players.map(p=>{
        if(win.includes(p.id)){
          const wins=p.wins+1; const games=p.games+1; return {...p, wins, games, lastPlayed: now(), rank: rankForWins(wins, s.settings.promotionThresholds)}
        } else if(lose.includes(p.id)){
          const losses=p.losses+1; const games=p.games+1; return {...p, losses, games, lastPlayed: now(), rank: rankForWins(p.wins, s.settings.promotionThresholds)}
        }
        return p
      })
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'completed', winner}:x)
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c)
      return {...s, players, matches, courts}
    })
  }

  function cancelMatch(matchId:string){
    if(!confirm('Batalkan pertandingan ini?')) return
    setState(s=>{
      const m = s.matches.find(x=>x.id===matchId); if(!m||m.status!=='ongoing') return s
      const matches = s.matches.map(x=> x.id===matchId?{...x, status:'canceled'}:x)
      const courts = s.courts.map(c=> c.id===m.courtId && c.currentMatchId===m.id ? {...c, currentMatchId:null} : c)
      return {...s, matches, courts}
    })
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header title="Badminton Match" active={tab} onSelect={(k)=>setTab(k)} />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6">
        {tab==='dashboard' && (
          <DashboardPanel
            state={state}
            onStartMatch={startMatchOnCourt}
            onFinishMatch={finishMatch}
            onCancelMatch={cancelMatch}
          />
        )}
        {tab==='players' && (<>
          <PageHeader title="Pemain" subtitle="Kelola pemain, rank, dan blacklist pasangan" />
          <PlayersPage state={state} setState={setState} />
        </>)}
        {tab==='courts' && (<>
          <PageHeader title="Lapangan & Pertandingan" subtitle="Atur lapangan dan jalankan pertandingan" />
          <CourtsPage state={state} setState={setState} onStart={startMatchOnCourt} onFinish={finishMatch} onCancel={cancelMatch} />
        </>)}
        {tab==='leaderboard' && (<>
          <PageHeader title="Leaderboard" subtitle="Peringkat ELO dan performa pemain" />
          <LeaderboardPanel state={state} />
        </>)}
        {tab==='history' && (<>
          <PageHeader title="History" subtitle="Daftar pertandingan yang telah selesai" />
          <HistoryPage state={state} setState={setState} />
        </>)}
        {tab==='settings' && (<>
          <PageHeader title="Pengaturan" subtitle="Threshold peringkat dan preferensi" />
          <SettingsPage state={state} setState={setState} />
        </>)}
        {tab==='data' && (<>
          <PageHeader title="Data" subtitle="Backup dan restore data localStorage" />
          <DataPage state={state} setState={setState} />
        </>)}
        {tab==='misc' && (<>
          <PageHeader title="Misc" subtitle="Utilitas tambahan seperti clear data" />
          <MiscPage state={state} setState={setState} />
        </>)}
        <footer className="py-2 text-center text-xs text-slate-500">Data disimpan lokal (localStorage). Gunakan Export/Import JSON untuk backup.</footer>
      </main>
    </div>
  )
}
